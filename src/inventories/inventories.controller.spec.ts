import { Test, type TestingModule } from '@nestjs/testing';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';

const { InventoriesController } = await import('./inventories.controller.js');
const { InventoriesService } = await import('./inventories.service.js');
const { JwtAuthGuard } = await import('../guards/jwt-auth.guard.js');
const { RolesGuard } = await import('../guards/roles.guard.js');

describe('InventoriesController', () => {
  let controller: InstanceType<typeof InventoriesController>;
  let service: { findAll: jest.Mock; findOne: jest.Mock };

  const inventoryId = '44444444-4444-4444-4444-444444444444';

  const mockInventory = {
    id: inventoryId,
    productId: '55555555-5555-5555-555555555555',
    stock: 100,
    currentStock: 90,
    product: { name: 'Kopi', code: 'F001', unit: 'pcs' },
    history: [],
  };

  const createMockResponse = () => {
    const res: Partial<Response> = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res as Response;
  };

  beforeEach(async () => {
    service = {
      findAll: jest.fn(),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoriesController],
      providers: [{ provide: InventoriesService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(InventoriesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('harus meneruskan page, limit, search dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.findAll.mockResolvedValue({
        items: [mockInventory],
        meta: { page: 2, limit: 20, total: 1, totalPages: 1 },
      });

      await controller.findAll('2', '20', 'Kopi', res);

      expect(service.findAll).toHaveBeenCalledWith(2, 20, 'Kopi');
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Inventories retrieved successfully',
        data: expect.objectContaining({ items: [mockInventory] }),
      });
    });

    it('harus membatasi page minimal 1 dan limit 1..100', async () => {
      const res = createMockResponse();
      service.findAll.mockResolvedValue({ items: [], meta: {} });

      await controller.findAll('0', '999', '', res);
      expect(service.findAll).toHaveBeenCalledWith(1, 100, '');

      await controller.findAll('abc', 'abc', '', res);
      expect(service.findAll).toHaveBeenCalledWith(1, 10, '');
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan 200 beserta history', async () => {
      const res = createMockResponse();
      service.findOne.mockResolvedValue(mockInventory);

      await controller.findOne(inventoryId, res);

      expect(service.findOne).toHaveBeenCalledWith(inventoryId);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ data: { items: mockInventory, meta: null } }),
      );
    });

    it('harus mengembalikan 404 saat tidak ditemukan', async () => {
      const res = createMockResponse();
      service.findOne.mockRejectedValue(new NotFoundException('Inventory not found'));

      await controller.findOne('tidak-ada', res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false }),
      );
    });
  });
});
