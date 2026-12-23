import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';
import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';
import {
  SalePaymentMethod,
  SaleStatus,
  Units,
} from '../../generated/prisma/enums.js';

describe('SalesController', () => {
  let controller: SalesController;
  let service: {
    create: jest.Mock;
    findAll: jest.Mock;
    findOne: jest.Mock;
    findLastOne: jest.Mock;
    update: jest.Mock;
    removeProofPayment: jest.Mock;
  };

  const saleId = '2e8d51f5-bcc6-4311-be56-7bfaac9c8c3d';
  const productId = 'd358643c-bd07-4f53-8b84-340d3d10bee8';

  const createMockResponse = () => {
    const res: Partial<Response> = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    res.sendFile = jest.fn().mockReturnValue(res);
    return res as Response;
  };

  const mockSale = {
    id: saleId,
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
    service = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      findLastOne: jest.fn(),
      update: jest.fn(),
      removeProofPayment: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SalesController],
      providers: [
        {
          provide: SalesService,
          useValue: service,
        },
      ],
    }).compile();

    controller = module.get<SalesController>(SalesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadPaymentProof', () => {
    it('harus mengembalikan 201 dengan struktur data.items saat file ada', () => {
      const res = createMockResponse();
      const fakeFile = { filename: 'proof-123.png' } as Express.Multer.File;

      controller.uploadPaymentProof(fakeFile, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Image stored successfully',
          data: {
            items: {
              filename: 'proof-123.png',
              path: '/uploads/payments/proof-123.png',
            },
            meta: null,
          },
        }),
      );
    });

    it('harus melempar BadRequestException jika file tidak ada', () => {
      const res = createMockResponse();

      expect(() =>
        controller.uploadPaymentProof(
          undefined as unknown as Express.Multer.File,
          res,
        ),
      ).toThrow(BadRequestException);
    });
  });

  describe('removePaymentProof', () => {
    it('harus memanggil service.removeProofPayment dan mengembalikan 201', async () => {
      const res = createMockResponse();
      service.removeProofPayment.mockResolvedValue({ ...mockSale, proofPayment: null });

      await controller.removePaymentProof('258c76a5-1a40-4035-93e2-d1fa378d0c3e', '', res);

      expect(service.removeProofPayment).toHaveBeenCalledWith({
        id: '258c76a5-1a40-4035-93e2-d1fa378d0c3e',
        filename: '',
      });
      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
    });
  });

  describe('create', () => {
    it('harus membuat sale dan mengembalikan status 201', async () => {
      const res = createMockResponse();
      service.create.mockResolvedValue(mockSale);

      const dto = {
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

      await controller.create(dto, res);

      expect(service.create).toHaveBeenCalledWith(dto);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Sale created successfully',
          data: {
            items: mockSale,
            meta: null,
          },
        }),
      );
    });
  });

  describe('findTransactionCode', () => {
    it('harus mengembalikan kode transaksi terakhir dan berikutnya', async () => {
      const res = createMockResponse();
      const data = { lastCode: 'PY-005', nextCode: 'PY-006' };
      service.findLastOne.mockResolvedValue(data);

      await controller.findTransactionCode(res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: { items: data, meta: null },
        }),
      );
    });
  });

  describe('findAll', () => {
    it('harus mengembalikan daftar sales dan meta', async () => {
      const res = createMockResponse();
      service.findAll.mockResolvedValue({
        items: [mockSale],
        meta: { total: 1 },
      });

      await controller.findAll('PY-005', '2026-12-07', '2026-12-08', res);

      expect(service.findAll).toHaveBeenCalledWith('PY-005', '2026-12-07', '2026-12-08');
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });
  });

  describe('report', () => {
    it('harus memanggil findAll dengan parameter filter', async () => {
      const res = createMockResponse();
      service.findAll.mockResolvedValue({
        items: [mockSale],
        meta: { total: 1 },
      });

      await controller.report(res, 'PY-005');

      expect(service.findAll).toHaveBeenCalledWith('PY-005', undefined, undefined);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan 200 jika ditemukan', async () => {
      const res = createMockResponse();
      service.findOne.mockResolvedValue(mockSale);

      await controller.findOne(saleId, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: { items: mockSale, meta: null },
        }),
      );
    });

    it('harus mengembalikan 404 jika tidak ditemukan', async () => {
      const res = createMockResponse();
      service.findOne.mockRejectedValue(new NotFoundException('Sale not found'));

      await controller.findOne('tidak-ada', res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });

  describe('update', () => {
    it('harus mengupdate sale dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.update.mockResolvedValue({ ...mockSale, status: 'paid' });

      await controller.update(saleId, { status: 'paid' as SaleStatus }, res);

      expect(service.update).toHaveBeenCalledWith(saleId, { status: 'paid' });
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });
  });

  describe('cancel', () => {
    it('harus membatalkan sale dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.update.mockResolvedValue({ ...mockSale, status: 'cancel' });

      await controller.cancel(saleId, { status: 'cancel' as SaleStatus }, res);

      expect(service.update).toHaveBeenCalledWith(saleId, { status: 'cancel' });
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });
  });
});