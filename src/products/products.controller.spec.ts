import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { ProductCategories, Units } from '../../generated/prisma/enums.js';

describe('ProductsController', () => {
  let controller: ProductsController;
  let service: {
    create: jest.Mock;
    findAll: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
    updateStatus: jest.Mock;
    removeProductImage: jest.Mock;
  };

  const productId = 'd358643c-bd07-4f53-8b84-340d3d10bee8';

  const createMockResponse = () => {
    const res: Partial<Response> = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res as Response;
  };

  const mockProduct = {
    id: productId,
    code: 'F001',
    name: 'Cheesecuit 1',
    price: 100000,
    unit: 'pcs' as Units,
    category: 'makanan' as ProductCategories,
    images: null,
    notes: null,
    isActive: true,
  };

  beforeEach(async () => {
    service = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      updateStatus: jest.fn(),
      removeProductImage: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [
        {
          provide: ProductsService,
          useValue: service,
        },
      ],
    }).compile();

    controller = module.get<ProductsController>(ProductsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadProductImage', () => {
    it('harus mengembalikan 201 dengan struktur data.items sesuai OpenAPI', () => {
      const res = createMockResponse();
      const fakeFile = { filename: 'product-123.png' } as Express.Multer.File;

      controller.uploadProductImage(fakeFile, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Image stored successfully',
          data: {
            items: {
              filename: 'product-123.png',
              path: '/uploads/products/product-123.png',
            },
            meta: null,
          },
        }),
      );
    });

    it('harus mengembalikan 400 jika file tidak ada', () => {
      const res = createMockResponse();

      controller.uploadProductImage(undefined as unknown as Express.Multer.File, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    });
  });

  describe('removeProductImage', () => {
    it('harus memanggil service.removeProductImage dengan query id', async () => {
      const res = createMockResponse();
      service.removeProductImage.mockResolvedValue({ ...mockProduct, images: null });

      await controller.removeProductImage('258c76a5-1a40-4035-93e2-d1fa378d0c3e', '', res);

      expect(service.removeProductImage).toHaveBeenCalledWith({
        id: '258c76a5-1a40-4035-93e2-d1fa378d0c3e',
        filename: '',
      });
      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
    });
  });

  describe('create', () => {
    it('harus membuat produk sesuai payload OpenAPI dan mengembalikan 201', async () => {
      const res = createMockResponse();
      service.create.mockResolvedValue(mockProduct);

      const dto = {
        id: '',
        code: '',
        name: 'Cheesecuit 1',
        price: 100000,
        unit: 'pcs' as Units,
        category: 'makanan' as ProductCategories,
        images: null,
        notes: null,
        isActive: true,
      };

      await controller.create(dto, res);

      expect(service.create).toHaveBeenCalledWith(dto);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Product created successfully',
          data: {
            items: mockProduct,
            meta: null,
          },
        }),
      );
    });
  });

  describe('findAll', () => {
    it('harus mem-parsing query page, limit, search, category, status sesuai OpenAPI', async () => {
      const res = createMockResponse();
      const meta = { page: 1, limit: 10, total: 1, totalPages: 1 };
      service.findAll.mockResolvedValue({
        items: [mockProduct],
        meta,
      });

      await controller.findAll(
        '1',
        '10',
        '',
        'minuman' as ProductCategories,
        'true',
        res,
      );

      expect(service.findAll).toHaveBeenCalledWith(1, 10, '', 'minuman', true);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Product retrieved successfully',
          data: {
            items: [mockProduct],
            meta,
          },
        }),
      );
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan 200 dengan struktur data.items dan meta null', async () => {
      const res = createMockResponse();
      service.findOne.mockResolvedValue(mockProduct);

      await controller.findOne(productId, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Product retrieved successfully',
          data: {
            items: mockProduct,
            meta: null,
          },
        }),
      );
    });

    it('harus mengembalikan 404 jika produk tidak ditemukan', async () => {
      const res = createMockResponse();
      service.findOne.mockRejectedValue(new NotFoundException('Product not found'));

      await controller.findOne('tidak-ada', res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });

  describe('update', () => {
    it('harus mengupdate produk dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.update.mockResolvedValue(mockProduct);

      const dto = {
        name: 'Cheesecuit 1 Updated',
        price: 100000,
        unit: 'pcs' as Units,
        category: 'makanan' as ProductCategories,
        images: null,
        notes: null,
      };

      await controller.update(productId, dto, res);

      expect(service.update).toHaveBeenCalledWith(productId, dto);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });
  });

  describe('updateStatus', () => {
    it('harus mengubah status produk dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.updateStatus.mockResolvedValue({ ...mockProduct, isActive: true });

      await controller.updateStatus(productId, { isActive: true }, res);

      expect(service.updateStatus).toHaveBeenCalledWith(productId, { isActive: true });
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });
  });
});