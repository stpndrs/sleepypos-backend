import { Test, type TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { userRoles } from '../../generated/prisma/enums.js';

const hashPassword = jest.fn<(password: string) => Promise<string>>();

jest.unstable_mockModule('../utils/bcrypt.js', () => ({ hashPassword }));

const { UsersService } = await import('./users.service.js');
const { PrismaService } = await import('../prisma/prisma.service.js');

describe('UsersService', () => {
  let service: InstanceType<typeof UsersService>;
  let prisma: {
    users: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const userId = '33333333-3333-3333-3333-333333333333';

  const mockUser = {
    id: userId,
    name: 'Kasir Satu',
    username: 'kasir1',
    email: 'kasir1@mail.com',
    phoneNumber: '08123456789',
    role: 'kasir' as userRoles,
    isActive: true,
    createdAt: new Date('2026-12-01'),
    updatedAt: new Date('2026-12-01'),
  };

  const createDto = {
    name: 'Kasir Satu',
    username: 'kasir1',
    email: 'kasir1@mail.com',
    password: 'secret123',
    phoneNumber: '08123456789',
    role: 'kasir' as userRoles,
    isActive: true,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    hashPassword.mockResolvedValue('hashed-password');

    prisma = {
      users: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([mockUser]),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn((queries: unknown[]) => Promise.all(queries)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('harus hash password dan tidak mengembalikan kolom password', async () => {
      prisma.users.create.mockResolvedValue(mockUser);

      const result = await service.create(createDto);

      expect(hashPassword).toHaveBeenCalledWith('secret123');
      expect(prisma.users.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ...createDto,
          password: 'hashed-password',
        }),
        select: expect.not.objectContaining({ password: true }),
      });
      expect(result).toEqual(mockUser);
    });

    it('harus melempar ConflictException pada error P2002', async () => {
      prisma.users.create.mockRejectedValue({ code: 'P2002' });

      await expect(service.create(createDto)).rejects.toThrow(ConflictException);
    });

    it('harus meneruskan error selain P2002', async () => {
      const error = new Error('db down');
      prisma.users.create.mockRejectedValue(error);

      await expect(service.create(createDto)).rejects.toThrow(error);
    });
  });

  describe('findAll', () => {
    it('harus mengembalikan items dan meta pagination tanpa search', async () => {
      const result = await service.findAll(2, 5);

      expect(prisma.users.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          orderBy: { createdAt: 'desc' },
          skip: 5,
          take: 5,
        }),
      );
      expect(result).toEqual({
        items: [mockUser],
        meta: { page: 2, limit: 5, total: 1, totalPages: 1 },
      });
    });

    it('harus mencari name, username, dan email secara insensitive', async () => {
      await service.findAll(1, 10, '  kasir  ');

      const where = {
        OR: [
          { name: { contains: 'kasir', mode: 'insensitive' } },
          { username: { contains: 'kasir', mode: 'insensitive' } },
          { email: { contains: 'kasir', mode: 'insensitive' } },
        ],
      };
      expect(prisma.users.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(prisma.users.count).toHaveBeenCalledWith({ where });
    });
  });

  describe('findOne', () => {
    it('harus mengembalikan user jika ditemukan', async () => {
      prisma.users.findUnique.mockResolvedValue(mockUser);

      await expect(service.findOne(userId)).resolves.toEqual(mockUser);
    });

    it('harus melempar NotFoundException jika tidak ditemukan', async () => {
      prisma.users.findUnique.mockResolvedValue(null);

      await expect(service.findOne('tidak-ada')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('harus melempar NotFoundException jika user tidak ditemukan', async () => {
      prisma.users.findUnique.mockResolvedValue(null);

      await expect(service.update('tidak-ada', { name: 'Baru' })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.users.update).not.toHaveBeenCalled();
    });

    it('harus hanya mengirim field yang diisi dan hash password saat diubah', async () => {
      prisma.users.findUnique.mockResolvedValue(mockUser);
      prisma.users.update.mockResolvedValue({ ...mockUser, name: 'Kasir Dua' });

      const result = await service.update(userId, {
        name: 'Kasir Dua',
        password: 'newpassword',
      });

      expect(hashPassword).toHaveBeenCalledWith('newpassword');
      expect(prisma.users.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { name: 'Kasir Dua', password: 'hashed-password' },
        select: expect.any(Object),
      });
      expect(result.name).toBe('Kasir Dua');
    });

    it('harus tidak memanggil hashPassword saat password tidak diisi', async () => {
      prisma.users.findUnique.mockResolvedValue(mockUser);
      prisma.users.update.mockResolvedValue(mockUser);

      await service.update(userId, { isActive: false });

      expect(hashPassword).not.toHaveBeenCalled();
      expect(prisma.users.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { isActive: false },
        select: expect.any(Object),
      });
    });

    it('harus melempar ConflictException pada error P2002', async () => {
      prisma.users.findUnique.mockResolvedValue(mockUser);
      prisma.users.update.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.update(userId, { username: 'duplikat' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove', () => {
    it('harus melempar NotFoundException jika user tidak ditemukan', async () => {
      prisma.users.findUnique.mockResolvedValue(null);

      await expect(service.remove('tidak-ada')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('harus menghapus user jika ditemukan', async () => {
      prisma.users.findUnique.mockResolvedValue(mockUser);
      prisma.users.delete.mockResolvedValue(mockUser);

      await expect(service.remove(userId)).resolves.toEqual(mockUser);
      expect(prisma.users.delete).toHaveBeenCalledWith({
        where: { id: userId },
        select: expect.any(Object),
      });
    });

    it('harus melempar ConflictException pada error P2003 (relasi sales)', async () => {
      prisma.users.findUnique.mockResolvedValue(mockUser);
      prisma.users.delete.mockRejectedValue({ code: 'P2003' });

      await expect(service.remove(userId)).rejects.toThrow(ConflictException);
    });
  });
});
