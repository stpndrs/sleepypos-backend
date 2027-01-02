import { Test, type TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';
import { Units } from '../../generated/prisma/enums.js';

const exportFile = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);

jest.unstable_mockModule('../utils/export-xlsx.js', () => ({
  exportFile,
}));

const { PurchasesController } = await import('./purchases.controller.js');
const { PurchasesService } = await import('./purchases.service.js');
const { JwtAuthGuard } = await import('../guards/jwt-auth.guard.js');
const { RolesGuard } = await import('../guards/roles.guard.js');

describe('PurchasesController', () => {
  let controller: InstanceType<typeof PurchasesController>;
  let service: {
    create: jest.Mock;
    findAll: jest.Mock;
    findOne: jest.Mock;
    findLastOne: jest.Mock;
    findForExport: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
    updateProofPayment: jest.Mock;
    removeProofPayment: jest.Mock;
    removeProductImage: jest.Mock;
  };

  const purchaseId = '11111111-1111-1111-1111-111111111111';

  const mockPurchase = {
    id: purchaseId,
    code: 'PR-001',
    buyerName: 'Budi',
    totalPayyed: 50000,
    paymentProof: null,
    date: new Date('2026-12-01'),
    notes: 'catatan',
    purchasingDetails: [],
  };

  const createMockResponse = () => {
    const res: Partial<Response> = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res as Response;
  };

  const dto = {
    code: 'PR-001',
    buyerName: 'Budi',
    totalPayyed: 50000,
    date: '2026-12-01',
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

  beforeEach(async () => {
    jest.clearAllMocks();

    service = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      findLastOne: jest.fn(),
      findForExport: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      updateProofPayment: jest.fn(),
      removeProofPayment: jest.fn(),
      removeProductImage: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PurchasesController],
      providers: [{ provide: PurchasesService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(PurchasesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadPaymentProof', () => {
    it('harus mengembalikan filename dan path saat file ada', () => {
      const file = { filename: 'proof-123.png' } as Express.Multer.File;

      expect(controller.uploadPaymentProof(file)).toEqual({
        message: 'Bukti pembayaran berhasil diunggah',
        data: {
          filename: 'proof-123.png',
          path: '/uploads/payments/purchases/proof-123.png',
        },
      });
    });

    it('harus melempar BadRequestException jika file tidak ada', () => {
      expect(() =>
        controller.uploadPaymentProof(undefined as unknown as Express.Multer.File),
      ).toThrow(BadRequestException);
    });
  });

  describe('uploadProductImage', () => {
    it('harus mengembalikan filename dan path saat file ada', () => {
      const file = { filename: 'product-123.png' } as Express.Multer.File;

      expect(controller.uploadProductImage(file)).toEqual({
        message: 'Gambar produk berhasil diunggah',
        data: {
          filename: 'product-123.png',
          path: '/uploads/products/purchases/product-123.png',
        },
      });
    });

    it('harus melempar BadRequestException jika file tidak ada', () => {
      expect(() =>
        controller.uploadProductImage(undefined as unknown as Express.Multer.File),
      ).toThrow(BadRequestException);
    });
  });

  describe('create', () => {
    it('harus membuat purchase dan mengembalikan 201', async () => {
      const res = createMockResponse();
      service.create.mockResolvedValue(mockPurchase);

      await controller.create(dto, res);

      expect(service.create).toHaveBeenCalledWith(dto);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Purchase created successfully',
        data: { items: mockPurchase, meta: null },
      });
    });

    it('harus mengembalikan 404 saat service melempar NotFoundException', async () => {
      const res = createMockResponse();
      service.create.mockRejectedValue(new NotFoundException('Not found'));

      await controller.create(dto, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false }),
      );
    });
  });

  describe('findAll', () => {
    it('harus meneruskan page, limit, dan search ke service', async () => {
      const res = createMockResponse();
      service.findAll.mockResolvedValue({
        items: [mockPurchase],
        meta: { page: 2, limit: 20, total: 1, totalPages: 1 },
      });

      await controller.findAll('2', '20', 'Budi', '', '', res);

      expect(service.findAll).toHaveBeenCalledWith(
        2,
        20,
        'Budi',
        undefined,
        undefined,
      );
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Purchases retrieved successfully',
          data: expect.objectContaining({ items: [mockPurchase] }),
        }),
      );
    });

    it('harus membatasi page minimal 1 dan limit 1..100', async () => {
      const res = createMockResponse();
      service.findAll.mockResolvedValue({ items: [], meta: {} });

      await controller.findAll('0', '999', '', '', '', res);
      expect(service.findAll).toHaveBeenCalledWith(1, 100, '', undefined, undefined);

      await controller.findAll('abc', 'abc', '', '', '', res);
      expect(service.findAll).toHaveBeenCalledWith(1, 10, '', undefined, undefined);
    });

    it('harus meneruskan startDate dan endDate ke service', async () => {
      const res = createMockResponse();
      service.findAll.mockResolvedValue({ items: [], meta: {} });
      const start = new Date('2026-12-01');
      start.setHours(0, 0, 0, 0);
      const end = new Date('2026-12-31');
      end.setHours(23, 59, 59, 999);

      await controller.findAll('1', '10', '', '2026-12-01', '2026-12-31', res);

      expect(service.findAll).toHaveBeenCalledWith(1, 10, '', start, end);
    });

    it('harus mengembalikan 400 jika startDate atau endDate tidak valid', async () => {
      const res = createMockResponse();

      await controller.findAll('1', '10', '', 'bukan-tanggal', '', res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(service.findAll).not.toHaveBeenCalled();
    });
  });

  describe('findTransactionCode', () => {
    it('harus mengembalikan kode transaksi terakhir dan berikutnya', async () => {
      const res = createMockResponse();
      const codes = { lastCode: 'PR-005', nextCode: 'PR-006' };
      service.findLastOne.mockResolvedValue(codes);

      await controller.findTransactionCode(res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: { items: codes, meta: null },
        }),
      );
    });
  });

  describe('export', () => {
    it('harus meneruskan list ids dan memanggil exportFile', async () => {
      const res = createMockResponse();
      service.findForExport.mockResolvedValue([mockPurchase]);

      await controller.export(res, 'id-1, id-2', 'csv');

      expect(service.findForExport).toHaveBeenCalledWith(['id-1', 'id-2']);
      expect(exportFile).toHaveBeenCalledWith(
        expect.objectContaining({ format: 'csv', items: expect.any(Array) }),
      );
    });

    it('harus menerima ids yang dikirim berulang', async () => {
      const res = createMockResponse();
      service.findForExport.mockResolvedValue([]);

      await controller.export(res, ['id-1', 'id-2,id-3']);

      expect(service.findForExport).toHaveBeenCalledWith([
        'id-1',
        'id-2',
        'id-3',
      ]);
    });

    it('harus memakai format xlsx saat format tidak dikenal', async () => {
      const res = createMockResponse();
      service.findForExport.mockResolvedValue([]);

      await controller.export(res, purchaseId, 'docx');

      expect(exportFile).toHaveBeenCalledWith(
        expect.objectContaining({ format: 'xlsx' }),
      );
    });

    it('harus mengembalikan 400 jika ids kosong', async () => {
      const res = createMockResponse();

      await controller.export(res, ' , ', 'csv');

      expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(service.findForExport).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan 200 saat ditemukan', async () => {
      const res = createMockResponse();
      service.findOne.mockResolvedValue(mockPurchase);

      await controller.findOne(purchaseId, res);

      expect(service.findOne).toHaveBeenCalledWith(purchaseId);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });

    it('harus mengembalikan 404 saat tidak ditemukan', async () => {
      const res = createMockResponse();
      service.findOne.mockRejectedValue(new NotFoundException('Purchase not found'));

      await controller.findOne('tidak-ada', res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });

  describe('update', () => {
    it('harus mengupdate purchase dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.update.mockResolvedValue(mockPurchase);

      await controller.update(purchaseId, dto, res);

      expect(service.update).toHaveBeenCalledWith(purchaseId, dto);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Purchase updated successfully' }),
      );
    });
  });

  describe('remove', () => {
    it('harus menghapus purchase dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.remove.mockResolvedValue({ id: purchaseId });

      await controller.remove(purchaseId, res);

      expect(service.remove).toHaveBeenCalledWith(purchaseId);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });
  });

  describe('removePaymentProof', () => {
    it('harus memanggil service dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.removeProofPayment.mockResolvedValue(mockPurchase);

      await controller.removePaymentProof(purchaseId, '', res);

      expect(service.removeProofPayment).toHaveBeenCalledWith({
        id: purchaseId,
        filename: '',
      });
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });

    it('harus mengembalikan 400 saat parameter kosong', async () => {
      const res = createMockResponse();
      service.removeProofPayment.mockRejectedValue(
        new BadRequestException('Parameter wajib diisi'),
      );

      await controller.removePaymentProof(undefined, undefined, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    });
  });

  describe('removeProductImage', () => {
    it('harus memanggil service dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.removeProductImage.mockResolvedValue({ filename: 'a.png' });

      await controller.removeProductImage('a.png', res);

      expect(service.removeProductImage).toHaveBeenCalledWith('a.png');
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });

    it('harus mengembalikan 404 saat file tidak ditemukan', async () => {
      const res = createMockResponse();
      service.removeProductImage.mockRejectedValue(
        new NotFoundException('Gambar tidak ditemukan'),
      );

      await controller.removeProductImage('a.png', res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });
});
