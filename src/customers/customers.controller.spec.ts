import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';
import { CustomersController } from './customers.controller.js';
import { CustomersService } from './customers.service.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';

type AnyMock = jest.Mock<(...args: any[]) => any>;

describe('CustomersController', () => {
  let controller: CustomersController;
  let service: {
    removeCustomerImage: AnyMock;
    create: AnyMock;
    findAll: AnyMock;
    findOne: AnyMock;
    update: AnyMock;
    remove: AnyMock;
  };

  const customerId = '468aec9c-be60-4d5d-a3aa-84100cff05b4';

  const createMockResponse = () => {
    const status: AnyMock = jest.fn();
    const json: AnyMock = jest.fn();
    const res = { status, json } as unknown as Response;
    status.mockReturnValue(res);
    json.mockReturnValue(res);
    return { res, status, json };
  };

  const mockCustomer = {
    id: customerId,
    name: 'Rizky Ramadhan',
    phoneNumber: '081234567890',
    photo: null,
    studyProgram: 'Informatika',
    cohortYear: '2023',
    notes: 'Pelanggan tetap',
  };

  beforeEach(async () => {
    service = {
      removeCustomerImage: jest.fn(),
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CustomersController],
      providers: [
        {
          provide: CustomersService,
          useValue: service,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<CustomersController>(CustomersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadCustomerImage', () => {
    it('harus mengembalikan filename dan path saat file foto valid', () => {
      const fakeFile = { filename: 'customer-123.png' } as Express.Multer.File;

      const result = controller.uploadCustomerImage(fakeFile);

      expect(result).toEqual({
        message: 'Foto pelanggan berhasil diunggah',
        data: {
          filename: 'customer-123.png',
          path: '/uploads/customers/customer-123.png',
        },
      });
    });

    it('harus melempar BadRequestException jika file tidak ada', () => {
      expect(() =>
        controller.uploadCustomerImage(
          undefined as unknown as Express.Multer.File,
        ),
      ).toThrow(BadRequestException);
    });
  });

  describe('removeCustomerImage', () => {
    it('harus memanggil service.removeCustomerImage dan mengembalikan 200', async () => {
      const { res, status, json } = createMockResponse();
      service.removeCustomerImage.mockResolvedValue({
        ...mockCustomer,
        photo: null,
      });

      await controller.removeCustomerImage(customerId, '', res);

      expect(service.removeCustomerImage).toHaveBeenCalledWith({
        id: customerId,
        filename: '',
      });
      expect(status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(json).toHaveBeenCalledWith({
        message: 'Foto pelanggan berhasil dihapus',
        data: { ...mockCustomer, photo: null },
      });
    });

    it('harus mengembalikan 400 jika id dan filename kosong', async () => {
      const { res, status } = createMockResponse();
      service.removeCustomerImage.mockRejectedValue(
        new BadRequestException('Parameter id atau filename wajib diisi'),
      );

      await controller.removeCustomerImage('', '', res);

      expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    });
  });

  describe('create', () => {
    it('harus membuat pelanggan dan mengembalikan status 201', async () => {
      const { res, status, json } = createMockResponse();
      service.create.mockResolvedValue(mockCustomer);

      const dto = {
        name: 'Rizky Ramadhan',
        phoneNumber: '081234567890',
        studyProgram: 'Informatika',
        cohortYear: '2023',
        notes: 'Pelanggan tetap',
      };

      await controller.create(dto, res);

      expect(service.create).toHaveBeenCalledWith(dto);
      expect(status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Customer created successfully',
          data: {
            items: mockCustomer,
            meta: null,
          },
        }),
      );
    });
  });

  describe('findAll', () => {
    it('harus mem-parsing query page, limit, search dan mengembalikan 200', async () => {
      const { res, status, json } = createMockResponse();
      const meta = { page: 1, limit: 10, total: 1, totalPages: 1 };
      service.findAll.mockResolvedValue({
        items: [mockCustomer],
        meta,
      });

      await controller.findAll('1', '10', 'rizky', res);

      expect(service.findAll).toHaveBeenCalledWith(1, 10, 'rizky');
      expect(status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Customers retrieved successfully',
          data: {
            items: [mockCustomer],
            meta,
          },
        }),
      );
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan 200 dengan detail pelanggan', async () => {
      const { res, status, json } = createMockResponse();
      service.findOne.mockResolvedValue(mockCustomer);

      await controller.findOne(customerId, res);

      expect(status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Customer retrieved successfully',
          data: {
            items: mockCustomer,
            meta: null,
          },
        }),
      );
    });

    it('harus mengembalikan 404 jika pelanggan tidak ditemukan', async () => {
      const { res, status } = createMockResponse();
      service.findOne.mockRejectedValue(
        new NotFoundException('Customer not found'),
      );

      await controller.findOne('tidak-ada', res);

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });

  describe('update', () => {
    it('harus mengupdate pelanggan dan mengembalikan 200', async () => {
      const { res, status, json } = createMockResponse();
      const updated = { ...mockCustomer, name: 'Rizky Update' };
      service.update.mockResolvedValue(updated);

      const dto = { name: 'Rizky Update' };
      await controller.update(customerId, dto, res);

      expect(service.update).toHaveBeenCalledWith(customerId, dto);
      expect(status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Customer updated successfully',
          data: {
            items: updated,
            meta: null,
          },
        }),
      );
    });

    it('harus mengembalikan 404 jika pelanggan yang diupdate tidak ditemukan', async () => {
      const { res, status } = createMockResponse();
      service.update.mockRejectedValue(
        new NotFoundException('Customer not found'),
      );

      await controller.update('tidak-ada', { name: 'X' }, res);

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });

  describe('remove', () => {
    it('harus menghapus pelanggan (soft delete) dan mengembalikan 200', async () => {
      const { res, status, json } = createMockResponse();
      const deleted = { ...mockCustomer, deletedAt: new Date() };
      service.remove.mockResolvedValue(deleted);

      await controller.remove(customerId, res);

      expect(service.remove).toHaveBeenCalledWith(customerId);
      expect(status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Customer deleted successfully',
          data: {
            items: deleted,
            meta: null,
          },
        }),
      );
    });

    it('harus mengembalikan 404 jika pelanggan yang dihapus tidak ditemukan', async () => {
      const { res, status } = createMockResponse();
      service.remove.mockRejectedValue(
        new NotFoundException('Customer not found'),
      );

      await controller.remove('tidak-ada', res);

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });
});