import { Test, type TestingModule } from '@nestjs/testing';
import { ForbiddenException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';

const { AuthController } = await import('./auth.controller.js');
const { AuthService } = await import('./auth.service.js');

describe('AuthController', () => {
  let controller: InstanceType<typeof AuthController>;
  let service: { login: jest.Mock };

  const createMockResponse = () => {
    const res: Partial<Response> = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res as Response;
  };

  const dto = { username: 'kasir1', password: 'secret123' };

  beforeEach(async () => {
    service = { login: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    }).compile();

    controller = module.get(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('login', () => {
    it('harus mengembalikan 200 dengan accessToken dan user', async () => {
      const res = createMockResponse();
      const result = {
        accessToken: 'fake-access-token',
        user: { name: 'Kasir Satu', role: 'kasir' },
      };
      service.login.mockResolvedValue(result);

      await controller.login(dto, res);

      expect(service.login).toHaveBeenCalledWith(dto);
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Login successful',
        data: { items: result, meta: null },
      });
    });

    it('harus mengembalikan 401 jika kredensial invalid', async () => {
      const res = createMockResponse();
      service.login.mockRejectedValue(
        new UnauthorizedException('Invalid username or password'),
      );

      await controller.login(dto, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false }),
      );
    });

    it('harus mengembalikan 403 jika akun dinonaktifkan', async () => {
      const res = createMockResponse();
      service.login.mockRejectedValue(
        new ForbiddenException('Your account has been deactivated'),
      );

      await controller.login(dto, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    });
  });
});
