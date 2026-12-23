import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { SalesService } from './sales.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  SalePaymentMethod,
  SaleStatus,
  Units,
} from '../../generated/prisma/enums.js';

describe('SalesService', () => {
  let service: SalesService;
  let tx: {
    products: { findUnique: jest.Mock };
    inventories: { findFirst: jest.Mock; update: jest.Mock };
    sales: {
      create: jest.Mock;
      update: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    saleDetails: {
      findMany: jest.Mock;
      deleteMany: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
  };
  let prisma: {
    sales: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const saleId = '2e8d51f5-bcc6-4311-be56-7bfaac9c8c3d';
  const productId = 'd358643c-bd07-4f53-8b84-340d3d10bee8';

  const mockSale = {
    id: saleId,
    cashierId: 'd358643c-bd07-4f53-8b84-340d3d10bee8',
    code: 'PY-005',
    customerName: null,
    customerPhone: null,
    totalPrice: 10000,
    proofPayment: null,
    paymentMethod: 'qris' as SalePaymentMethod,
    discount: null,
    notes: null,
    status: 'draft' as SaleStatus,
    saleDetails: [
      {
        id: 'detail-1',
        productId,
        unitPrice: 10000,
        quantity: 1,
        productUnit: 'pcs' as Units,
        subtotal: 10000,
      },
    ],
  };

  beforeEach(async () => {
    tx = {
      products: {
        findUnique: jest.fn(),
      },
      inventories: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      sales: {
        create: jest.fn(),
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      saleDetails: {
        findMany: jest.fn(),
        deleteMany: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
    };

    prisma = {
      sales: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn((arg: any) => {
        if (typeof arg === 'function') return arg(tx);
        return Promise.all(arg);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SalesService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<SalesService>(SalesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('updateProofPayment', () => {
    it('harus mengupdate proofPayment jika transaksi ditemukan', async () => {
      prisma.sales.findUnique.mockResolvedValue({ ...mockSale, proofPayment: null });
      prisma.sales.update.mockResolvedValue({
        ...mockSale,
        proofPayment: '/uploads/payments/proof-1.png',
      });

      const result = await service.updateProofPayment(
        saleId,
        '/uploads/payments/proof-1.png',
      );

      expect(prisma.sales.update).toHaveBeenCalledWith({
        where: { id: saleId },
        data: { proofPayment: '/uploads/payments/proof-1.png' },
      });
      expect(result.proofPayment).toBe('/uploads/payments/proof-1.png');
    });

    it('harus melempar NotFoundException jika transaksi tidak ditemukan', async () => {
      prisma.sales.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProofPayment('tidak-ada', '/uploads/payments/proof.png'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('removeProofPayment', () => {
    it('harus melempar BadRequestException jika id dan filename kosong', async () => {
      await expect(
        service.removeProofPayment({ id: '', filename: '' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('harus melempar NotFoundException jika sale tidak ditemukan', async () => {
      prisma.sales.findUnique.mockResolvedValue(null);

      await expect(
        service.removeProofPayment({ id: 'tidak-ada', filename: '' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('harus mengosongkan proofPayment di DB saat id valid', async () => {
      prisma.sales.findUnique.mockResolvedValue(mockSale);
      prisma.sales.update.mockResolvedValue({ ...mockSale, proofPayment: null });

      const result = await service.removeProofPayment({ id: saleId, filename: '' });

      expect(prisma.sales.update).toHaveBeenCalledWith({
        where: { id: saleId },
        data: { proofPayment: null },
      });
      expect(result).toEqual({ ...mockSale, proofPayment: null });
    });
  });

  describe('create', () => {
    const baseDto = {
      id: '',
      code: 'PY-005',
      customerName: null,
      customerPhone: null,
      totalPrice: 10000,
      proofPayment: null,
      paymentMethod: 'qris' as SalePaymentMethod,
      discount: null,
      notes: null,
      status: 'draft' as SaleStatus,
      saleDetails: [
        {
          id: '',
          productId,
          quantity: 1,
          unitPrice: 10000,
          subtotal: 10000,
          productUnit: 'pcs' as Units,
        },
      ],
    };

    it('harus membuat sale draft tanpa mengurangi stok', async () => {
      tx.sales.create.mockResolvedValue(mockSale);

      const result = await service.create(baseDto);

      expect(tx.inventories.update).not.toHaveBeenCalled();
      expect(tx.sales.create).toHaveBeenCalledTimes(1);
      expect(result).toEqual(mockSale);
    });

    it('harus mengurangi stok saat status paid dan stok cukup', async () => {
      tx.products.findUnique.mockResolvedValue({ id: productId, name: 'Cheesecuit 1' });
      tx.inventories.findFirst.mockResolvedValue({ id: 'inv-1', currentStock: 5 });
      tx.inventories.update.mockResolvedValue({ id: 'inv-1', currentStock: 4 });
      tx.sales.create.mockResolvedValue({ ...mockSale, status: 'paid' });

      const result = await service.create({
        ...baseDto,
        status: 'paid' as SaleStatus,
      });

      expect(tx.inventories.update).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        data: { currentStock: 4 },
      });
      expect(result.status).toBe('paid');
    });

    it('harus melempar NotFoundException jika inventory produk tidak ditemukan saat paid', async () => {
      tx.products.findUnique.mockResolvedValue({ id: productId, name: 'Cheesecuit 1' });
      tx.inventories.findFirst.mockResolvedValue(null);

      await expect(
        service.create({ ...baseDto, status: 'paid' as SaleStatus }),
      ).rejects.toThrow(NotFoundException);
    });

    it('harus melempar BadRequestException jika stok tidak cukup saat paid', async () => {
      tx.products.findUnique.mockResolvedValue({ id: productId, name: 'Cheesecuit 1' });
      tx.inventories.findFirst.mockResolvedValue({ id: 'inv-1', currentStock: 0 });

      await expect(
        service.create({ ...baseDto, status: 'paid' as SaleStatus }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findAll', () => {
    it('harus mengembalikan items dan meta total', async () => {
      prisma.$transaction.mockResolvedValue([[mockSale], 1]);

      const result = await service.findAll('PY-005', '2026-12-07', '2026-12-08');

      expect(result).toEqual({
        items: [mockSale],
        meta: { total: 1 },
      });
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan detail sale jika ditemukan', async () => {
      prisma.sales.findUnique.mockResolvedValue(mockSale);

      const result = await service.findOne(saleId);
      expect(result).toEqual(mockSale);
    });

    it('harus melempar NotFoundException jika sale tidak ditemukan', async () => {
      prisma.sales.findUnique.mockResolvedValue(null);

      await expect(service.findOne('tidak-ada')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findLastOne', () => {
    it('harus mengembalikan PY-001 jika belum ada transaksi', async () => {
      prisma.sales.findFirst.mockResolvedValue(null);

      const result = await service.findLastOne();
      expect(result).toEqual({ lastCode: null, nextCode: 'PY-001' });
    });

    it('harus menaikkan nomor urut dari transaksi terakhir (PY-005 -> PY-006)', async () => {
      prisma.sales.findFirst.mockResolvedValue({ code: 'PY-005' });

      const result = await service.findLastOne();
      expect(result).toEqual({ lastCode: 'PY-005', nextCode: 'PY-006' });
    });
  });

  describe('update', () => {
    it('harus melempar NotFoundException jika sale tidak ditemukan', async () => {
      prisma.sales.findUnique.mockResolvedValue(null);

      await expect(
        service.update('tidak-ada', { status: 'cancel' as SaleStatus }),
      ).rejects.toThrow(NotFoundException);
    });

    it('harus melempar ForbiddenException jika mencoba cancel sale yang bukan draft', async () => {
      prisma.sales.findUnique.mockResolvedValue({ ...mockSale, status: 'paid' });

      await expect(
        service.update(saleId, { status: 'cancel' as SaleStatus }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('harus melempar ForbiddenException jika update sale yang bukan draft', async () => {
      prisma.sales.findUnique.mockResolvedValue({ ...mockSale, status: 'paid' });

      await expect(
        service.update(saleId, { status: 'paid' as SaleStatus }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('harus berhasil cancel sale yang masih draft', async () => {
      prisma.sales.findUnique.mockResolvedValue({ ...mockSale, status: 'draft' });
      tx.sales.update.mockResolvedValue({ ...mockSale, status: 'cancel' });
      tx.sales.findUniqueOrThrow.mockResolvedValue({ ...mockSale, status: 'cancel' });

      const result = await service.update(saleId, {
        status: 'cancel' as SaleStatus,
      });

      expect(tx.sales.update).toHaveBeenCalledTimes(1);
      expect(result.status).toBe('cancel');
    });
  });
});