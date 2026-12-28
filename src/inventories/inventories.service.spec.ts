import { Test, type TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { Units } from '../../generated/prisma/enums.js';

const { InventoriesService } = await import('./inventories.service.js');
const { PrismaService } = await import('../prisma/prisma.service.js');

describe('InventoriesService', () => {
  let service: InstanceType<typeof InventoriesService>;
  let prisma: {
    inventories: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
    };
    stocks: { findMany: jest.Mock };
    saleDetails: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  const inventoryId = '44444444-4444-4444-4444-444444444444';
  const productId = '55555555-5555-5555-555555555555';

  const mockInventory = {
    id: inventoryId,
    productId,
    stock: 100,
    currentStock: 90,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    product: {
      name: 'Kopi',
      code: 'F001',
      unit: 'pcs' as Units,
    },
  };

  const mockStock = {
    id: '66666666-6666-6666-6666-666666666666',
    stock: 100,
    datetime: new Date('2026-12-01T08:00:00.000Z'),
    notes: 'stok awal',
    createdAt: new Date('2026-12-01T08:00:00.000Z'),
    updatedAt: new Date('2026-12-01T08:00:00.000Z'),
  };

  const mockSaleDetail = {
    id: '77777777-7777-7777-7777-777777777777',
    quantity: 10,
    createdAt: new Date('2026-12-02T08:00:00.000Z'),
    updatedAt: new Date('2026-12-02T08:00:00.000Z'),
    sales: {
      id: '88888888-8888-8888-8888-888888888888',
      code: 'PY-001',
      notes: null,
      status: 'paid',
      createdAt: new Date('2026-12-02T08:00:00.000Z'),
    },
  };

  beforeEach(async () => {
    prisma = {
      inventories: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([mockInventory]),
        count: jest.fn().mockResolvedValue(1),
      },
      stocks: { findMany: jest.fn().mockResolvedValue([mockStock]) },
      saleDetails: { findMany: jest.fn().mockResolvedValue([mockSaleDetail]) },
      $transaction: jest.fn((queries: unknown[]) => Promise.all(queries)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoriesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(InventoriesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('harus mengembalikan items beserta meta pagination', async () => {
      const result = await service.findAll(2, 5);

      expect(prisma.inventories.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: undefined,
          orderBy: { createdAt: 'desc' },
          skip: 5,
          take: 5,
        }),
      );
      expect(result).toEqual({
        items: [mockInventory],
        meta: { page: 2, limit: 5, total: 1, totalPages: 1 },
      });
    });

    it('harus mencari berdasarkan nama atau kode produk secara insensitive', async () => {
      await service.findAll(1, 10, '  kopi  ');

      const where = {
        product: {
          OR: [
            { name: { contains: 'kopi', mode: 'insensitive' } },
            { code: { contains: 'kopi', mode: 'insensitive' } },
          ],
        },
      };
      expect(prisma.inventories.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(prisma.inventories.count).toHaveBeenCalledWith({ where });
    });
  });

  describe('findOne', () => {
    it('harus melempar NotFoundException jika inventory tidak ditemukan', async () => {
      prisma.inventories.findUnique.mockResolvedValue(null);

      await expect(service.findOne('tidak-ada')).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('harus menggabungkan riwayat produksi dan penjualan terurut descending', async () => {
      prisma.inventories.findUnique.mockResolvedValue(mockInventory);

      const result = await service.findOne(inventoryId);

      expect(prisma.inventories.findUnique).toHaveBeenCalledWith({
        where: { id: inventoryId },
        select: expect.objectContaining({ product: expect.any(Object) }),
      });
      expect(prisma.stocks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { inventoryId } }),
      );
      expect(prisma.saleDetails.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { productId, sales: { status: 'paid' } },
        }),
      );
      expect(result.history).toEqual([
        {
          id: mockSaleDetail.id,
          type: 'sale',
          qty: 10,
          units: 'pcs',
          date: mockSaleDetail.createdAt,
          createdAt: mockSaleDetail.createdAt,
          updatedAt: mockSaleDetail.updatedAt,
        },
        {
          id: mockStock.id,
          type: 'production',
          qty: 100,
          units: 'pcs',
          date: mockStock.datetime,
          notes: 'stok awal',
          createdAt: mockStock.createdAt,
          updatedAt: mockStock.updatedAt,
        },
      ]);
    });

    it('harus mengembalikan history kosong saat tidak ada stok maupun penjualan', async () => {
      prisma.inventories.findUnique.mockResolvedValue(mockInventory);
      prisma.stocks.findMany.mockResolvedValue([]);
      prisma.saleDetails.findMany.mockResolvedValue([]);

      const result = await service.findOne(inventoryId);

      expect(result.history).toEqual([]);
    });
  });
});
