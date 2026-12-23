import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { ProductsService } from './products.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProductCategories, Units } from '../../generated/prisma/enums.js';

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: {
    products: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const productId = 'd358643c-bd07-4f53-8b84-340d3d10bee8';

  const mockProduct = {
    id: productId,
    code: 'F001',
    name: 'Cheesecuit 1',
    price: 100000,
    unit: 'pcs' as Units,
    category: 'makanan' as ProductCategories,
    images: '/uploads/products/test.png',
    notes: 'Best seller',
    isActive: true,
    inventories: [{ stock: 10, currentStock: 10 }],
  };

  beforeEach(async () => {
    prisma = {
      products: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateCode', () => {
    it('harus mengembalikan F001 jika belum ada produk makanan', async () => {
      prisma.products.findFirst.mockResolvedValue(null);

      const code = await service.generateCode('makanan' as ProductCategories);
      expect(code).toBe('F001');
      expect(prisma.products.findFirst).toHaveBeenCalledWith({
        where: { code: { startsWith: 'F' } },
        orderBy: { code: 'desc' },
        select: { code: true },
      });
    });

    it('harus menaikkan nomor urut dari kode terakhir (D009 -> D010)', async () => {
      prisma.products.findFirst.mockResolvedValue({ code: 'D009' });

      const code = await service.generateCode('minuman' as ProductCategories);
      expect(code).toBe('D010');
    });

    it('harus memakai prefix P untuk kategori paket', async () => {
      prisma.products.findFirst.mockResolvedValue({ code: 'P001' });

      const code = await service.generateCode('paket' as ProductCategories);
      expect(code).toBe('P002');
    });
  });

  describe('removeProductImage', () => {
    it('harus melempar BadRequestException jika id dan filename kosong', async () => {
      await expect(
        service.removeProductImage({ id: '', filename: '' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('harus melempar NotFoundException jika produk dengan id tidak ditemukan', async () => {
      prisma.products.findUnique.mockResolvedValue(null);

      await expect(
        service.removeProductImage({ id: 'tidak-ada', filename: '' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('harus mengosongkan kolom images di DB saat id valid', async () => {
      prisma.products.findUnique.mockResolvedValue(mockProduct);
      prisma.products.update.mockResolvedValue({ ...mockProduct, images: null });

      const result = await service.removeProductImage({
        id: mockProduct.id,
        filename: '',
      });

      expect(prisma.products.update).toHaveBeenCalledWith({
        where: { id: mockProduct.id },
        data: { images: null },
      });
      expect(result).toEqual({ ...mockProduct, images: null });
    });
  });

  describe('create', () => {
    it('harus membuat produk baru dengan kode otomatis dan isActive true', async () => {
      prisma.products.findFirst.mockResolvedValue(null);
      prisma.products.create.mockResolvedValue(mockProduct);

      const dto = {
        id: '',
        code: '',
        name: 'Cheesecuit 1',
        price: 100000,
        unit: 'pcs' as Units,
        category: 'makanan' as ProductCategories,
        images: '/uploads/products/test.png',
        notes: 'Best seller',
        isActive: true,
      };

      const result = await service.create(dto);

      expect(prisma.products.create).toHaveBeenCalledWith({
        data: {
          code: 'F001',
          name: dto.name,
          price: dto.price,
          unit: dto.unit,
          category: dto.category,
          images: dto.images,
          notes: dto.notes,
          isActive: true,
        },
      });
      expect(result).toEqual(mockProduct);
    });
  });

  describe('findAll', () => {
    it('harus mengembalikan items dan meta pagination', async () => {
      prisma.$transaction.mockResolvedValue([[mockProduct], 1]);

      const result = await service.findAll(1, 10, 'cheese', 'makanan' as ProductCategories, true);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        items: [mockProduct],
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
  });

  describe('findOne', () => {
    it('harus mengembalikan detail produk jika ditemukan', async () => {
      prisma.products.findUnique.mockResolvedValue(mockProduct);

      const result = await service.findOne(productId);
      expect(result).toEqual(mockProduct);
    });

    it('harus melempar NotFoundException jika produk tidak ditemukan', async () => {
      prisma.products.findUnique.mockResolvedValue(null);

      await expect(service.findOne('prod-999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('harus mengupdate produk yang ada', async () => {
      const updateDto = {
        name: 'Cheesecuit 1 Updated',
        price: 100000,
        unit: 'pcs' as Units,
        category: 'makanan' as ProductCategories,
        images: null,
        notes: 'Baru',
      };

      prisma.products.findUnique.mockResolvedValue(mockProduct);
      prisma.products.update.mockResolvedValue({ ...mockProduct, ...updateDto });

      const result = await service.update(productId, updateDto);

      expect(prisma.products.update).toHaveBeenCalledWith({
        where: { id: productId },
        data: updateDto,
      });
      expect(result.name).toBe('Cheesecuit 1 Updated');
    });

    it('harus melempar NotFoundException saat mengupdate produk yang tidak ada', async () => {
      prisma.products.findUnique.mockResolvedValue(null);

      await expect(
        service.update('prod-999', {
          name: 'X',
          price: 1000,
          unit: 'pcs' as Units,
          category: 'makanan' as ProductCategories,
          images: null,
          notes: null,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateStatus', () => {
    it('harus mengubah isActive produk', async () => {
      prisma.products.findUnique.mockResolvedValue(mockProduct);
      prisma.products.update.mockResolvedValue({ ...mockProduct, isActive: false });

      const result = await service.updateStatus(productId, { isActive: false });

      expect(prisma.products.update).toHaveBeenCalledWith({
        where: { id: productId },
        data: { isActive: false },
      });
      expect(result.isActive).toBe(false);
    });

    it('harus melempar NotFoundException jika produk tidak ditemukan', async () => {
      prisma.products.findUnique.mockResolvedValue(null);

      await expect(
        service.updateStatus('prod-999', { isActive: false }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});