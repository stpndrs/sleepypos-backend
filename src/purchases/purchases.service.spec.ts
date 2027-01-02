import { Test, type TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { join } from 'path';
import { Units } from '../../generated/prisma/enums.js';

const existsSync = jest.fn<() => boolean>();
const unlinkSync = jest.fn<() => void>();

jest.unstable_mockModule('fs', () => ({
  existsSync,
  unlinkSync,
  default: { existsSync, unlinkSync },
}));

const { PurchasesService } = await import('./purchases.service.js');
const { PrismaService } = await import('../prisma/prisma.service.js');

describe('PurchasesService', () => {
  let service: InstanceType<typeof PurchasesService>;
  let tx: {
    purchases: { update: jest.Mock; findUniqueOrThrow: jest.Mock };
    purchasingDetails: {
      findMany: jest.Mock;
      deleteMany: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
  };
  let prisma: {
    purchases: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    purchasingDetails: { deleteMany: jest.Mock };
    $transaction: jest.Mock;
  };

  const purchaseId = '11111111-1111-1111-1111-111111111111';
  const detailId = '22222222-2222-2222-2222-222222222222';

  const mockPurchase = {
    id: purchaseId,
    code: 'PR-001',
    buyerName: 'Budi',
    totalPayyed: 50000,
    paymentProof: null,
    date: new Date('2026-12-01'),
    notes: 'catatan',
    createdAt: new Date('2026-12-01'),
    updatedAt: new Date('2026-12-01'),
    purchasingDetails: [
      {
        id: detailId,
        purchasingId: purchaseId,
        description: 'Bahan A',
        price: 10000,
        quantity: 5,
        units: 'pcs' as Units,
        subtotal: 50000,
        productImage: null,
      },
    ],
  };

  const baseCreateDto = {
    code: 'PR-001',
    buyerName: 'Budi',
    totalPayyed: 50000,
    paymentProof: null,
    date: '2026-12-01',
    notes: 'catatan',
    purchasingDetails: [
      {
        description: 'Bahan A',
        price: 10000,
        quantity: 5,
        units: 'pcs' as Units,
        subtotal: 50000,
      },
    ],
  };

  const baseUpdateDto = {
    code: 'PR-001',
    buyerName: 'Budi',
    totalPayyed: 50000,
    paymentProof: null,
    date: '2026-12-01',
    notes: 'catatan',
    purchasingDetails: [
      {
        id: detailId,
        description: 'Bahan A',
        price: 10000,
        quantity: 5,
        units: 'pcs' as Units,
        subtotal: 50000,
      },
    ],
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    tx = {
      purchases: {
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      purchasingDetails: {
        findMany: jest.fn(),
        deleteMany: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
    };

    prisma = {
      purchases: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      purchasingDetails: {
        deleteMany: jest.fn(),
      },
      $transaction: jest.fn((arg: any) => {
        if (typeof arg === 'function') return arg(tx);
        return Promise.resolve([[mockPurchase], 1]);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PurchasesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(PurchasesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('harus membuat purchase dengan detail dan mengubah date ke Date', async () => {
      prisma.purchases.create.mockResolvedValue(mockPurchase);

      const result = await service.create(baseCreateDto);

      expect(prisma.purchases.create).toHaveBeenCalledWith({
        data: {
          code: 'PR-001',
          buyerName: 'Budi',
          totalPayyed: 50000,
          paymentProof: null,
          date: new Date('2026-12-01'),
          notes: 'catatan',
          purchasingDetails: { create: baseCreateDto.purchasingDetails },
        },
        include: { purchasingDetails: true },
      });
      expect(result).toEqual(mockPurchase);
    });

    it('harus menyimpan date null saat date tidak diisi', async () => {
      prisma.purchases.create.mockResolvedValue(mockPurchase);
      const { date: _date, ...dto } = baseCreateDto;

      await service.create(dto);

      expect(prisma.purchases.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ date: null }) }),
      );
    });
  });

  describe('findAll', () => {
    it('harus mengembalikan items dan meta pagination', async () => {
      const result = await service.findAll(2, 5);

      expect(prisma.purchases.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: undefined,
          orderBy: { createdAt: 'desc' },
          skip: 5,
          take: 5,
        }),
      );
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        items: [mockPurchase],
        meta: { page: 2, limit: 5, total: 1, totalPages: 1 },
      });
    });

    it('harus memakai filter search case-insensitive pada code dan buyerName', async () => {
      await service.findAll(1, 10, '  budi  ');

      expect(prisma.purchases.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { code: { contains: 'budi', mode: 'insensitive' } },
              { buyerName: { contains: 'budi', mode: 'insensitive' } },
            ],
          },
        }),
      );
      expect(prisma.purchases.count).toHaveBeenCalledWith({
        where: {
          OR: [
            { code: { contains: 'budi', mode: 'insensitive' } },
            { buyerName: { contains: 'budi', mode: 'insensitive' } },
          ],
        },
      });
    });

    it('harus menggabungkan search dan rentang tanggal pada findMany dan count', async () => {
      const start = new Date('2026-12-01');
      const end = new Date('2026-12-31');
      const expectedWhere = {
        OR: [
          { code: { contains: 'budi', mode: 'insensitive' } },
          { buyerName: { contains: 'budi', mode: 'insensitive' } },
        ],
        date: { gte: start, lte: end },
      };

      await service.findAll(1, 10, 'budi', start, end);

      expect(prisma.purchases.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expectedWhere }),
      );
      expect(prisma.purchases.count).toHaveBeenCalledWith({
        where: expectedWhere,
      });
    });
  });

  describe('findForExport', () => {
    it('harus memfilter purchase berdasarkan daftar id', async () => {
      prisma.purchases.findMany.mockResolvedValue([mockPurchase]);

      const result = await service.findForExport([purchaseId, 'other-id']);

      expect(prisma.purchases.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: [purchaseId, 'other-id'] } },
          orderBy: { date: 'desc' },
        }),
      );
      expect(result).toEqual([mockPurchase]);
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan purchase beserta details', async () => {
      prisma.purchases.findUnique.mockResolvedValue(mockPurchase);

      const result = await service.findOne(purchaseId);

      expect(prisma.purchases.findUnique).toHaveBeenCalledWith({
        where: { id: purchaseId },
        select: expect.objectContaining({
          purchasingDetails: expect.any(Object),
        }),
      });
      expect(result).toEqual(mockPurchase);
    });

    it('harus melempar NotFoundException jika tidak ditemukan', async () => {
      prisma.purchases.findUnique.mockResolvedValue(null);

      await expect(service.findOne('tidak-ada')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findLastOne', () => {
    it('harus mengembalikan PR-001 saat belum ada transaksi', async () => {
      prisma.purchases.findFirst.mockResolvedValue(null);

      await expect(service.findLastOne()).resolves.toEqual({
        lastCode: null,
        nextCode: 'PR-001',
      });
    });

    it('harus menaikkan nomor urut dari transaksi terakhir (PR-005 -> PR-006)', async () => {
      prisma.purchases.findFirst.mockResolvedValue({ code: 'PR-005' });

      await expect(service.findLastOne()).resolves.toEqual({
        lastCode: 'PR-005',
        nextCode: 'PR-006',
      });
    });
  });

  describe('update', () => {
    it('harus melempar NotFoundException jika purchase tidak ditemukan', async () => {
      prisma.purchases.findUnique.mockResolvedValue(null);

      await expect(service.update('tidak-ada', baseUpdateDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('harus melempar BadRequestException jika ada duplikat detail id', async () => {
      prisma.purchases.findUnique.mockResolvedValue(mockPurchase);
      tx.purchasingDetails.findMany.mockResolvedValue([{ id: detailId }]);

      await expect(
        service.update(purchaseId, {
          ...baseUpdateDto,
          purchasingDetails: [
            baseUpdateDto.purchasingDetails[0],
            baseUpdateDto.purchasingDetails[0],
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('harus melempar BadRequestException jika detail id tidak milik purchase', async () => {
      prisma.purchases.findUnique.mockResolvedValue(mockPurchase);
      tx.purchasingDetails.findMany.mockResolvedValue([{ id: detailId }]);

      await expect(
        service.update(purchaseId, {
          ...baseUpdateDto,
          purchasingDetails: [
            { ...baseUpdateDto.purchasingDetails[0], id: '33333333-3333-3333-3333-333333333333' },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('harus update detail yang ada, hapus yang hilang, dan buat detail baru', async () => {
      prisma.purchases.findUnique.mockResolvedValue(mockPurchase);
      tx.purchasingDetails.findMany.mockResolvedValue([{ id: detailId }]);
      tx.purchases.findUniqueOrThrow.mockResolvedValue(mockPurchase);

      const newDetail = {
        description: 'Bahan B',
        price: 2000,
        quantity: 2,
        units: 'pcs' as Units,
        subtotal: 4000,
      };

      const result = await service.update(purchaseId, {
        ...baseUpdateDto,
        purchasingDetails: [
          baseUpdateDto.purchasingDetails[0],
          newDetail,
        ],
      });

      expect(tx.purchases.update).toHaveBeenCalledWith({
        where: { id: purchaseId },
        data: expect.objectContaining({ code: 'PR-001', totalPayyed: 50000 }),
      });
      expect(tx.purchasingDetails.deleteMany).not.toHaveBeenCalled();
      expect(tx.purchasingDetails.update).toHaveBeenCalledTimes(1);
      expect(tx.purchasingDetails.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ ...newDetail, purchasingId: purchaseId }),
      });
      expect(result).toEqual(mockPurchase);
    });

    it('harus menghapus detail lama yang tidak ada di payload', async () => {
      prisma.purchases.findUnique.mockResolvedValue(mockPurchase);
      tx.purchasingDetails.findMany.mockResolvedValue([
        { id: detailId },
        { id: '33333333-3333-3333-3333-333333333333' },
      ]);
      tx.purchases.findUniqueOrThrow.mockResolvedValue(mockPurchase);

      await service.update(purchaseId, baseUpdateDto);

      expect(tx.purchasingDetails.deleteMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['33333333-3333-3333-3333-333333333333'] },
          purchasingId: purchaseId,
        },
      });
    });
  });

  describe('remove', () => {
    it('harus melempar NotFoundException jika purchase tidak ditemukan', async () => {
      prisma.purchases.findUnique.mockResolvedValue(null);

      await expect(service.remove('tidak-ada')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('harus menghapus details lalu purchase', async () => {
      prisma.purchases.findUnique.mockResolvedValue(mockPurchase);
      prisma.purchasingDetails.deleteMany.mockResolvedValue({ count: 1 });
      prisma.purchases.delete.mockResolvedValue(mockPurchase);

      const result = await service.remove(purchaseId);

      expect(prisma.purchasingDetails.deleteMany).toHaveBeenCalledWith({
        where: { purchasingId: purchaseId },
      });
      expect(prisma.purchases.delete).toHaveBeenCalledWith({
        where: { id: purchaseId },
      });
      expect(result).toEqual({ id: purchaseId });
    });
  });

  describe('updateProofPayment', () => {
    it('harus melempar NotFoundException jika purchase tidak ditemukan', async () => {
      prisma.purchases.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProofPayment('tidak-ada', '/uploads/payments/purchases/a.png'),
      ).rejects.toThrow(NotFoundException);
    });

    it('harus menghapus bukti lama lalu mengupdate path baru', async () => {
      prisma.purchases.findUnique.mockResolvedValue({
        ...mockPurchase,
        paymentProof: '/uploads/payments/purchases/old.png',
      });
      prisma.purchases.update.mockResolvedValue({
        ...mockPurchase,
        paymentProof: '/uploads/payments/purchases/new.png',
      });
      existsSync.mockReturnValue(true);

      const result = await service.updateProofPayment(
        purchaseId,
        '/uploads/payments/purchases/new.png',
      );

      expect(existsSync).toHaveBeenCalledTimes(1);
      expect(unlinkSync).toHaveBeenCalledTimes(1);
      expect(prisma.purchases.update).toHaveBeenCalledWith({
        where: { id: purchaseId },
        data: { paymentProof: '/uploads/payments/purchases/new.png' },
      });
      expect(result.paymentProof).toBe('/uploads/payments/purchases/new.png');
    });

    it('harus tidak menghapus file jika belum ada bukti lama', async () => {
      prisma.purchases.findUnique.mockResolvedValue(mockPurchase);
      prisma.purchases.update.mockResolvedValue(mockPurchase);

      await service.updateProofPayment(
        purchaseId,
        '/uploads/payments/purchases/new.png',
      );

      expect(existsSync).not.toHaveBeenCalled();
      expect(unlinkSync).not.toHaveBeenCalled();
    });
  });

  describe('removeProofPayment', () => {
    it('harus melempar BadRequestException jika id dan filename kosong', async () => {
      await expect(service.removeProofPayment({})).rejects.toThrow(
        BadRequestException,
      );
    });

    it('harus melempar NotFoundException jika purchase tidak ditemukan', async () => {
      prisma.purchases.findUnique.mockResolvedValue(null);

      await expect(
        service.removeProofPayment({ id: 'tidak-ada', filename: '' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('harus mengosongkan paymentProof dan menghapus file terkait', async () => {
      prisma.purchases.findUnique.mockResolvedValue({
        ...mockPurchase,
        paymentProof: '/uploads/payments/purchases/proof.png',
      });
      prisma.purchases.update.mockResolvedValue({
        ...mockPurchase,
        paymentProof: null,
      });
      existsSync.mockReturnValue(true);

      const result = await service.removeProofPayment({ id: purchaseId });

      expect(prisma.purchases.update).toHaveBeenCalledWith({
        where: { id: purchaseId },
        data: { paymentProof: null },
      });
      expect(unlinkSync).toHaveBeenCalledTimes(1);
      expect(result.paymentProof).toBeNull();
    });

    it('harus menghapus file dari filename saat id tidak diisi', async () => {
      existsSync.mockReturnValue(true);

      await service.removeProofPayment({
        filename: '../../proof.png',
      });

      expect(unlinkSync).toHaveBeenCalledWith(
        join(process.cwd(), 'uploads', 'payments', 'purchases', 'proof.png'),
      );
      expect(prisma.purchases.update).not.toHaveBeenCalled();
    });
  });

  describe('removeProductImage', () => {
    it('harus melempar BadRequestException jika filename kosong', async () => {
      await expect(service.removeProductImage('')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('harus melempar NotFoundException jika file tidak ada', async () => {
      existsSync.mockReturnValue(false);

      await expect(service.removeProductImage('gambar.png')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('harus menghapus file dengan basename yang disanitasi', async () => {
      existsSync.mockReturnValue(true);

      await expect(
        service.removeProductImage('../../gambar.png'),
      ).resolves.toEqual({ filename: 'gambar.png' });

      expect(unlinkSync).toHaveBeenCalledWith(
        join(process.cwd(), 'uploads', 'products', 'purchases', 'gambar.png'),
      );
    });
  });
});
