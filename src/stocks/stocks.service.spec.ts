import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { StocksService } from './stocks.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

type AnyMock = jest.Mock<(...args: any[]) => any>;

describe('StocksService', () => {
  let service: StocksService;
  let tx: {
    products: { findUnique: AnyMock };
    inventories: {
      findFirst: AnyMock;
      create: AnyMock;
      update: AnyMock;
    };
    stocks: {
      findUnique: AnyMock;
      create: AnyMock;
      update: AnyMock;
    };
  };
  let prisma: {
    stocks: {
      findMany: AnyMock;
      findUnique: AnyMock;
      count: AnyMock;
    };
    $transaction: AnyMock;
  };

  const stockId = '236a0e8f-47fa-4f71-986e-adde4f66b53a';
  const productId = 'd358643c-bd07-4f53-8b84-340d3d10bee8';
  const otherProductId = '700f3f1c-a6cb-4950-9139-e8bcdc1d8757';
  const inventoryId = '44444444-4444-4444-4444-444444444444';
  const otherInventoryId = '55555555-5555-5555-5555-555555555555';

  const mockProduct = {
    id: productId,
    code: 'F001',
    name: 'Cheesecuit 1',
    unit: 'pcs',
  };

  const mockInventory = {
    id: inventoryId,
    productId,
    stock: 20,
    currentStock: 15,
  };

  const mockStock = {
    id: stockId,
    inventoryId,
    stock: 10,
    datetime: new Date('2026-12-26T00:00:00.000Z'),
    notes: 'Produksi pagi',
    inventory: {
      product: mockProduct,
    },
  };

  beforeEach(async () => {
    tx = {
      products: {
        findUnique: jest.fn(),
      },
      inventories: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      stocks: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    prisma = {
      stocks: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn((arg: any) => {
        if (typeof arg === 'function') return arg(tx);
        return Promise.all(arg);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StocksService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<StocksService>(StocksService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createDto = {
      productId,
      stock: 10,
      datetime: '2026-12-26',
      notes: 'Produksi pagi',
    };

    it('harus melempar NotFoundException jika produk tidak ditemukan', async () => {
      tx.products.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('harus membuat inventory baru jika produk belum punya inventory lalu membuat stock', async () => {
      tx.products.findUnique.mockResolvedValue(mockProduct);
      tx.inventories.findFirst.mockResolvedValue(null);
      tx.inventories.create.mockResolvedValue({
        id: inventoryId,
        productId,
        stock: 10,
        currentStock: 10,
      });
      tx.stocks.create.mockResolvedValue(mockStock);

      const result = await service.create(createDto);

      expect(tx.inventories.create).toHaveBeenCalledWith({
        data: {
          productId,
          stock: 10,
          currentStock: 10,
        },
      });
      expect(tx.stocks.create).toHaveBeenCalledWith({
        data: {
          inventoryId,
          stock: 10,
          datetime: new Date('2026-12-26'),
          notes: 'Produksi pagi',
        },
      });
      expect(result).toEqual(mockStock);
    });

    it('harus menambah stock dan currentStock pada inventory yang sudah ada', async () => {
      tx.products.findUnique.mockResolvedValue(mockProduct);
      tx.inventories.findFirst.mockResolvedValue(mockInventory);
      tx.inventories.update.mockResolvedValue({
        ...mockInventory,
        stock: 30,
        currentStock: 25,
      });
      tx.stocks.create.mockResolvedValue(mockStock);

      const result = await service.create({
        productId,
        stock: 10,
        datetime: '2026-12-26',
      });

      expect(tx.inventories.update).toHaveBeenCalledWith({
        where: { id: inventoryId },
        data: {
          stock: { increment: 10 },
          currentStock: { increment: 10 },
        },
      });
      expect(tx.stocks.create).toHaveBeenCalledWith({
        data: {
          inventoryId,
          stock: 10,
          datetime: new Date('2026-12-26'),
          notes: null,
        },
      });
      expect(result).toEqual(mockStock);
    });
  });

  describe('findAll', () => {
    it('harus mengembalikan items dan meta pagination dengan filter', async () => {
      prisma.$transaction.mockResolvedValue([[mockStock], 1]);

      const result = await service.findAll(
        1,
        10,
        'cheese',
        '2026-12-01',
        '2026-12-31',
      );

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        items: [mockStock],
        meta: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      });
    });

    it('harus berjalan tanpa filter opsional', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      const result = await service.findAll();

      expect(result).toEqual({
        items: [],
        meta: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        },
      });
    });

    it('harus melempar BadRequestException jika format startDate tidak valid', async () => {
      await expect(
        service.findAll(1, 10, '', 'tanggal-salah'),
      ).rejects.toThrow(BadRequestException);
    });

    it('harus melempar BadRequestException jika format endDate tidak valid', async () => {
      await expect(
        service.findAll(1, 10, '', '2026-12-01', 'tanggal-salah'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan detail stock jika ditemukan', async () => {
      prisma.stocks.findUnique.mockResolvedValue(mockStock);

      const result = await service.findOne(stockId);
      expect(result).toEqual(mockStock);
    });

    it('harus melempar NotFoundException jika stock tidak ditemukan', async () => {
      prisma.stocks.findUnique.mockResolvedValue(null);

      await expect(service.findOne('tidak-ada')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    const existingStock = {
      id: stockId,
      inventoryId,
      stock: 10,
      datetime: new Date('2026-12-26T00:00:00.000Z'),
      notes: 'Produksi pagi',
      inventory: mockInventory,
    };

    it('harus melempar NotFoundException jika stock tidak ditemukan', async () => {
      tx.stocks.findUnique.mockResolvedValue(null);

      await expect(service.update('tidak-ada', { stock: 15 })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('harus memperbarui qty stock dan menyesuaikan inventory pada produk yang sama', async () => {
      tx.stocks.findUnique.mockResolvedValue(existingStock);
      tx.inventories.update.mockResolvedValue({
        ...mockInventory,
        stock: 25,
        currentStock: 20,
      });
      tx.stocks.update.mockResolvedValue({ ...existingStock, stock: 15 });

      const result = await service.update(stockId, {
        stock: 15,
        datetime: '2026-12-27',
        notes: 'Diubah',
      });

      expect(tx.inventories.update).toHaveBeenCalledWith({
        where: { id: inventoryId },
        data: {
          stock: 25,
          currentStock: 20,
        },
      });
      expect(result.stock).toBe(15);
    });

    it('harus melempar BadRequestException jika pengurangan qty membuat currentStock negatif', async () => {
      tx.stocks.findUnique.mockResolvedValue({
        ...existingStock,
        stock: 10,
        inventory: { ...mockInventory, currentStock: 2 },
      });

      await expect(service.update(stockId, { stock: 5 })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('harus melempar NotFoundException saat ganti produk tapi produk baru tidak ditemukan', async () => {
      tx.stocks.findUnique.mockResolvedValue(existingStock);
      tx.products.findUnique.mockResolvedValue(null);

      await expect(
        service.update(stockId, { productId: otherProductId }),
      ).rejects.toThrow(NotFoundException);
    });

    it('harus melempar BadRequestException saat ganti produk tapi stok lama sudah terpakai penjualan', async () => {
      tx.stocks.findUnique.mockResolvedValue({
        ...existingStock,
        stock: 10,
        inventory: { ...mockInventory, currentStock: 5 },
      });
      tx.products.findUnique.mockResolvedValue({ id: otherProductId });

      await expect(
        service.update(stockId, { productId: otherProductId }),
      ).rejects.toThrow(BadRequestException);
    });

    it('harus memindahkan stok ke inventory produk baru yang sudah ada', async () => {
      tx.stocks.findUnique.mockResolvedValue(existingStock);
      tx.products.findUnique.mockResolvedValue({ id: otherProductId });
      tx.inventories.update.mockResolvedValue({ id: otherInventoryId });
      tx.inventories.findFirst.mockResolvedValue({
        id: otherInventoryId,
        productId: otherProductId,
        stock: 5,
        currentStock: 5,
      });
      tx.stocks.update.mockResolvedValue({
        ...existingStock,
        inventoryId: otherInventoryId,
        stock: 12,
      });

      const result = await service.update(stockId, {
        productId: otherProductId,
        stock: 12,
      });

      expect(tx.inventories.update).toHaveBeenCalledWith({
        where: { id: inventoryId },
        data: {
          stock: { decrement: 10 },
          currentStock: { decrement: 10 },
        },
      });
      expect(tx.inventories.update).toHaveBeenCalledWith({
        where: { id: otherInventoryId },
        data: {
          stock: { increment: 12 },
          currentStock: { increment: 12 },
        },
      });
      expect(result.inventoryId).toBe(otherInventoryId);
    });

    it('harus membuat inventory baru jika produk tujuan belum punya inventory', async () => {
      tx.stocks.findUnique.mockResolvedValue(existingStock);
      tx.products.findUnique.mockResolvedValue({ id: otherProductId });
      tx.inventories.update.mockResolvedValue(mockInventory);
      tx.inventories.findFirst.mockResolvedValue(null);
      tx.inventories.create.mockResolvedValue({
        id: otherInventoryId,
        productId: otherProductId,
        stock: 10,
        currentStock: 10,
      });
      tx.stocks.update.mockResolvedValue({
        ...existingStock,
        inventoryId: otherInventoryId,
      });

      const result = await service.update(stockId, {
        productId: otherProductId,
      });

      expect(tx.inventories.create).toHaveBeenCalledWith({
        data: {
          productId: otherProductId,
          stock: 10,
          currentStock: 10,
        },
      });
      expect(result.inventoryId).toBe(otherInventoryId);
    });
  });
});