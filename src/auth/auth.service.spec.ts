import { Test, type TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { userRoles } from '../../generated/prisma/enums.js';

const verifyPassword = jest.fn<(password: string, stored: string) => Promise<boolean>>();
const signToken = jest.fn<(payload: unknown) => Promise<string>>();

jest.unstable_mockModule('../utils/bcrypt.js', () => ({ verifyPassword }));
jest.unstable_mockModule('../utils/jwt.js', () => ({ signToken }));

const { AuthService } = await import('./auth.service.js');
const { PrismaService } = await import('../prisma/prisma.service.js');

describe('AuthService', () => {
  let service: InstanceType<typeof AuthService>;
  let prisma: { users: { findUnique: jest.Mock } };

  const userId = '99999999-9999-9999-9999-999999999999';

  const mockUser = {
    id: userId,
    name: 'Kasir Satu',
    username: 'kasir1',
    email: 'kasir1@mail.com',
    password: 'salt:hash',
    role: 'kasir' as userRoles,
    isActive: true,
    createdAt: new Date('2026-12-01'),
    updatedAt: new Date('2026-12-01'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    prisma = { users: { findUnique: jest.fn() } };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('harus mengembalikan accessToken dan ringkasan user saat kredensial valid', async () => {
      prisma.users.findUnique.mockResolvedValue(mockUser);
      verifyPassword.mockResolvedValue(true);
      signToken.mockResolvedValue('fake-access-token');

      const result = await service.login({
        username: 'kasir1',
        password: 'secret123',
      });

      expect(prisma.users.findUnique).toHaveBeenCalledWith({
        where: { username: 'kasir1' },
        select: expect.objectContaining({ id: true, password: true }),
      });
      expect(verifyPassword).toHaveBeenCalledWith('secret123', 'salt:hash');
      expect(signToken).toHaveBeenCalledWith({
        sub: userId,
        name: 'Kasir Satu',
        username: 'kasir1',
        email: 'kasir1@mail.com',
        role: 'kasir',
      });
      expect(result).toEqual({
        accessToken: 'fake-access-token',
        user: { name: 'Kasir Satu', role: 'kasir' },
      });
    });

    it('harus melempar UnauthorizedException jika user tidak ditemukan', async () => {
      prisma.users.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ username: 'tidak-ada', password: 'secret123' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(verifyPassword).not.toHaveBeenCalled();
      expect(signToken).not.toHaveBeenCalled();
    });

    it('harus melempar UnauthorizedException jika password salah', async () => {
      prisma.users.findUnique.mockResolvedValue(mockUser);
      verifyPassword.mockResolvedValue(false);

      await expect(
        service.login({ username: 'kasir1', password: 'salah' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(signToken).not.toHaveBeenCalled();
    });

    it('harus melempar ForbiddenException jika akun nonaktif meski password benar', async () => {
      prisma.users.findUnique.mockResolvedValue({ ...mockUser, isActive: false });
      verifyPassword.mockResolvedValue(true);

      await expect(
        service.login({ username: 'kasir1', password: 'secret123' }),
      ).rejects.toThrow(ForbiddenException);
      expect(signToken).not.toHaveBeenCalled();
    });
  });
});
