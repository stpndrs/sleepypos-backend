import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { CustomersService } from './customers.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

type AnyMock = jest.Mock<(...args: any[]) => any>;

describe('CustomersService', () => {
  let service: CustomersService;
  let prisma: {
    customers: {
      findFirst: AnyMock;
      findMany: AnyMock;
      create: AnyMock;
      update: AnyMock;
      count: AnyMock;
    };
    $transaction: AnyMock;
  };

  const customerId = '468aec9c-be60-4d5d-a3aa-84100cff05b4';

  const mockCustomer = {
    id: customerId,
    name: 'Rizky Ramadhan',
    phoneNumber: '081234567890',
    photo: '/uploads/customers/customer-123.jpg',
    studyProgram: 'Informatika',
    cohortYear: '2023',
    notes: 'Pelanggan tetap',
    createdAt: new Date('2026-12-22T00:00:00.000Z'),
    updatedAt: new Date('2026-12-22T00:00:00.000Z'),
    deletedAt: null,
  };

  beforeEach(async () => {
    prisma = {
      customers: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('removeCustomerImage', () => {
    it('harus melempar BadRequestException jika id dan filename kosong', async () => {
      await expect(
        service.removeCustomerImage({ id: '', filename: '' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('harus melempar NotFoundException jika pelanggan dengan id tidak ditemukan', async () => {
      prisma.customers.findFirst.mockResolvedValue(null);

      await expect(
        service.removeCustomerImage({ id: 'tidak-ada', filename: '' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('harus mengosongkan kolom photo di DB saat id valid', async () => {
      prisma.customers.findFirst.mockResolvedValue(mockCustomer);
      prisma.customers.update.mockResolvedValue({
        ...mockCustomer,
        photo: null,
      });

      const result = await service.removeCustomerImage({
        id: customerId,
        filename: '',
      });

      expect(prisma.customers.update).toHaveBeenCalledWith({
        where: { id: customerId },
        data: { photo: null },
      });
      expect(result).toEqual({ ...mockCustomer, photo: null });
    });

    it('harus mengembalikan null saat hanya mengirim filename', async () => {
      const result = await service.removeCustomerImage({
        id: '',
        filename: 'tidak-ada-file.jpg',
      });

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('harus membuat data pelanggan baru', async () => {
      prisma.customers.create.mockResolvedValue(mockCustomer);

      const dto = {
        name: 'Rizky Ramadhan',
        phoneNumber: '081234567890',
        photo: '/uploads/customers/customer-123.jpg',
        studyProgram: 'Informatika',
        cohortYear: '2023',
        notes: 'Pelanggan tetap',
      };

      const result = await service.create(dto);

      expect(prisma.customers.create).toHaveBeenCalledWith({
        data: dto,
      });
      expect(result).toEqual(mockCustomer);
    });

    it('harus mengisi field opsional dengan null jika tidak dikirim', async () => {
      prisma.customers.create.mockResolvedValue({
        ...mockCustomer,
        photo: null,
        studyProgram: null,
        cohortYear: null,
        notes: null,
      });

      await service.create({
        name: 'Rizky Ramadhan',
        phoneNumber: '081234567890',
      });

      expect(prisma.customers.create).toHaveBeenCalledWith({
        data: {
          name: 'Rizky Ramadhan',
          phoneNumber: '081234567890',
          photo: null,
          studyProgram: null,
          cohortYear: null,
          notes: null,
        },
      });
    });
  });

  describe('findAll', () => {
    it('harus mengembalikan items dan meta pagination dengan filter search', async () => {
      prisma.$transaction.mockResolvedValue([[mockCustomer], 1]);

      const result = await service.findAll(1, 10, 'rizky');

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        items: [mockCustomer],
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
    it('harus mengembalikan detail pelanggan jika ditemukan', async () => {
      prisma.customers.findFirst.mockResolvedValue(mockCustomer);

      const result = await service.findOne(customerId);
      expect(result).toEqual(mockCustomer);
    });

    it('harus melempar NotFoundException jika pelanggan tidak ditemukan', async () => {
      prisma.customers.findFirst.mockResolvedValue(null);

      await expect(service.findOne('tidak-ada')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('harus mengupdate data pelanggan yang ada', async () => {
      const updateDto = {
        name: 'Rizky Update',
        phoneNumber: '089999999999',
        studyProgram: 'Sistem Informasi',
        cohortYear: '2024',
        notes: 'VIP',
      };

      prisma.customers.findFirst.mockResolvedValue(mockCustomer);
      prisma.customers.update.mockResolvedValue({
        ...mockCustomer,
        ...updateDto,
      });

      const result = await service.update(customerId, updateDto);

      expect(prisma.customers.update).toHaveBeenCalledWith({
        where: { id: customerId },
        data: {
          name: updateDto.name,
          phoneNumber: updateDto.phoneNumber,
          photo: undefined,
          studyProgram: updateDto.studyProgram,
          cohortYear: updateDto.cohortYear,
          notes: updateDto.notes,
        },
      });
      expect(result.name).toBe('Rizky Update');
    });

    it('harus melempar NotFoundException saat mengupdate pelanggan yang tidak ada', async () => {
      prisma.customers.findFirst.mockResolvedValue(null);

      await expect(
        service.update('tidak-ada', { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('harus melakukan soft delete dengan mengisi deletedAt', async () => {
      const deletedDate = new Date();
      prisma.customers.findFirst.mockResolvedValue(mockCustomer);
      prisma.customers.update.mockResolvedValue({
        ...mockCustomer,
        deletedAt: deletedDate,
      });

      const result = await service.remove(customerId);

      expect(prisma.customers.update).toHaveBeenCalledWith({
        where: { id: customerId },
        data: {
          deletedAt: expect.any(Date),
        },
      });
      expect(result.deletedAt).toEqual(deletedDate);
    });

    it('harus melempar NotFoundException jika pelanggan yang dihapus tidak ditemukan', async () => {
      prisma.customers.findFirst.mockResolvedValue(null);

      await expect(service.remove('tidak-ada')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});