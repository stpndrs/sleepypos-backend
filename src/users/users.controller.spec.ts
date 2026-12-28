import { Test, type TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';

const { UsersController } = await import('./users.controller.js');
const { UsersService } = await import('./users.service.js');
const { JwtAuthGuard } = await import('../guards/jwt-auth.guard.js');
const { RolesGuard } = await import('../guards/roles.guard.js');

describe('UsersController', () => {
  let controller: InstanceType<typeof UsersController>;
  let service: {
    create: jest.Mock;
    findAll: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };

  const userId = '33333333-3333-3333-3333-333333333333';

  const mockUser = {
    id: userId,
    name: 'Kasir Satu',
    username: 'kasir1',
    email: 'kasir1@mail.com',
    role: 'kasir',
    isActive: true,
  };

  const createMockResponse = () => {
    const res: Partial<Response> = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res as Response;
  };

  const createDto = {
    name: 'Kasir Satu',
    username: 'kasir1',
    email: 'kasir1@mail.com',
    password: 'secret123',
    role: 'kasir' as const,
    isActive: true,
  };

  beforeEach(async () => {
    service = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('harus membuat user dan mengembalikan 201', async () => {
      const res = createMockResponse();
      service.create.mockResolvedValue(mockUser);

      await controller.create(createDto, res);

      expect(service.create).toHaveBeenCalledWith(createDto);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'User created successfully',
        data: { items: mockUser, meta: null },
      });
    });

    it('harus mengembalikan 409 saat username/email duplikat', async () => {
      const res = createMockResponse();
      service.create.mockRejectedValue(new ConflictException('Already exists'));

      await controller.create(createDto, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    });
  });

  describe('findAll', () => {
    it('harus meneruskan page, limit, search dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.findAll.mockResolvedValue({
        items: [mockUser],
        meta: { page: 2, limit: 20, total: 1, totalPages: 1 },
      });

      await controller.findAll('2', '20', 'kasir', res);

      expect(service.findAll).toHaveBeenCalledWith(2, 20, 'kasir');
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Users retrieved successfully' }),
      );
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
    it('harus mengembalikan 200 saat ditemukan', async () => {
      const res = createMockResponse();
      service.findOne.mockResolvedValue(mockUser);

      await controller.findOne(userId, res);

      expect(service.findOne).toHaveBeenCalledWith(userId);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });

    it('harus mengembalikan 404 saat tidak ditemukan', async () => {
      const res = createMockResponse();
      service.findOne.mockRejectedValue(new NotFoundException('User not found'));

      await controller.findOne('tidak-ada', res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });

  describe('update', () => {
    it('harus mengupdate user dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.update.mockResolvedValue({ ...mockUser, name: 'Kasir Dua' });

      await controller.update(userId, { name: 'Kasir Dua' }, res);

      expect(service.update).toHaveBeenCalledWith(userId, { name: 'Kasir Dua' });
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'User updated successfully' }),
      );
    });
  });

  describe('updateStatus', () => {
    it('harus mengembalikan pesan activated saat isActive true', async () => {
      const res = createMockResponse();
      service.update.mockResolvedValue({ ...mockUser, isActive: true });

      await controller.updateStatus(userId, { isActive: true }, res);

      expect(service.update).toHaveBeenCalledWith(userId, { isActive: true });
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'User activated successfully' }),
      );
    });

    it('harus mengembalikan pesan deactivated saat isActive false', async () => {
      const res = createMockResponse();
      service.update.mockResolvedValue({ ...mockUser, isActive: false });

      await controller.updateStatus(userId, { isActive: false }, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'User deactivated successfully' }),
      );
    });
  });

  describe('remove', () => {
    it('harus menghapus user dan mengembalikan 200', async () => {
      const res = createMockResponse();
      service.remove.mockResolvedValue(mockUser);

      await controller.remove(userId, res);

      expect(service.remove).toHaveBeenCalledWith(userId);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
    });

    it('harus mengembalikan 409 jika user punya relasi sales', async () => {
      const res = createMockResponse();
      service.remove.mockRejectedValue(
        new ConflictException('User cannot be deleted because they have related sales'),
      );

      await controller.remove(userId, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    });
  });
});
