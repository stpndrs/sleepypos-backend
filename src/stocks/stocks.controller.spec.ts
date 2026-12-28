import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';
import { StocksController } from './stocks.controller.js';
import { StocksService } from './stocks.service.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';

type AnyMock = jest.Mock<(...args: any[]) => any>;

describe('StocksController', () => {
  let controller: StocksController;
  let service: {
    create: AnyMock;
    findAll: AnyMock;
    findOne: AnyMock;
    update: AnyMock;
  };

  const stockId = '236a0e8f-47fa-4f71-986e-adde4f66b53a';
  const productId = 'd358643c-bd07-4f53-8b84-340d3d10bee8';

  const createMockResponse = () => {
    const status: AnyMock = jest.fn();
    const json: AnyMock = jest.fn();
    const res = { status, json } as unknown as Response;
    status.mockReturnValue(res);
    json.mockReturnValue(res);
    return { res, status, json };
  };

  const mockStock = {
    id: stockId,
    stock: 10,
    datetime: '2026-12-26T00:00:00.000Z',
    notes: 'Produksi pagi',
    inventory: {
      product: {
        id: productId,
        code: 'F001',
        name: 'Cheesecuit 1',
        unit: 'pcs',
      },
    },
  };

  beforeEach(async () => {
    service = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [StocksController],
      providers: [
        {
          provide: StocksService,
          useValue: service,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StocksController>(StocksController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('harus membuat stok dan mengembalikan status 201', async () => {
      const { res, status, json } = createMockResponse();
      service.create.mockResolvedValue(mockStock);

      const dto = {
        productId,
        stock: 10,
        datetime: '2026-12-26',
        notes: 'Produksi pagi',
      };

      await controller.create(dto, res);

      expect(service.create).toHaveBeenCalledWith(dto);
      expect(status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Stock created successfully',
          data: {
            items: mockStock,
            meta: null,
          },
        }),
      );
    });

    it('harus mengembalikan 404 jika produk tidak ditemukan', async () => {
      const { res, status } = createMockResponse();
      service.create.mockRejectedValue(
        new NotFoundException('Product not found'),
      );

      await controller.create(
        { productId, stock: 10, datetime: '2026-12-26' },
        res,
      );

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });

  describe('findAll', () => {
    it('harus mem-parsing query page, limit, search, startDate, endDate dan mengembalikan 200', async () => {
      const { res, status, json } = createMockResponse();
      const meta = { page: 1, limit: 10, total: 1, totalPages: 1 };
      service.findAll.mockResolvedValue({
        items: [mockStock],
        meta,
      });

      await controller.findAll(
        '1',
        '10',
        'cheese',
        '2026-12-01',
        '2026-12-31',
        res,
      );

      expect(service.findAll).toHaveBeenCalledWith(
        1,
        10,
        'cheese',
        '2026-12-01',
        '2026-12-31',
      );
      expect(status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Stocks retrieved successfully',
          data: {
            items: [mockStock],
            meta,
          },
        }),
      );
    });

    it('harus mengembalikan 400 jika format tanggal tidak valid', async () => {
      const { res, status } = createMockResponse();
      service.findAll.mockRejectedValue(
        new BadRequestException('Invalid startDate format'),
      );

      await controller.findAll('1', '10', '', 'invalid-date', undefined, res);

      expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan 200 dengan detail stok', async () => {
      const { res, status, json } = createMockResponse();
      service.findOne.mockResolvedValue(mockStock);

      await controller.findOne(stockId, res);

      expect(status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Stock retrieved successfully',
          data: {
            items: mockStock,
            meta: null,
          },
        }),
      );
    });

    it('harus mengembalikan 404 jika stok tidak ditemukan', async () => {
      const { res, status } = createMockResponse();
      service.findOne.mockRejectedValue(
        new NotFoundException('Stock not found'),
      );

      await controller.findOne('tidak-ada', res);

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });

  describe('update', () => {
    it('harus mengupdate stok dan mengembalikan 200', async () => {
      const { res, status, json } = createMockResponse();
      const updated = { ...mockStock, stock: 20 };
      service.update.mockResolvedValue(updated);

      const dto = { stock: 20, notes: 'Updated' };
      await controller.update(stockId, dto, res);

      expect(service.update).toHaveBeenCalledWith(stockId, dto);
      expect(status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Stock updated successfully',
          data: {
            items: updated,
            meta: null,
          },
        }),
      );
    });

    it('harus mengembalikan 400 jika update stok ditolak karena sudah terpakai penjualan', async () => {
      const { res, status } = createMockResponse();
      service.update.mockRejectedValue(
        new BadRequestException('Stock cannot be reduced'),
      );

      await controller.update(stockId, { stock: 1 }, res);

      expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    });
  });
});