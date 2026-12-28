import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { AuthController } from '../src/auth/auth.controller.js';
import { AuthService } from '../src/auth/auth.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

jest.mock('../src/utils/bcrypt.js', () => ({
  verifyPassword: jest.fn(),
}));
jest.mock('../src/utils/jwt.js', () => ({
  signToken: jest.fn().mockResolvedValue('fake-access-token'),
}));

import { verifyPassword } from '../src/utils/bcrypt.js';

describe('AuthController (e2e)', () => {
  let app: INestApplication;

  const userId = '99999999-9999-9999-9999-999999999999';

  const mockUser = {
    id: userId,
    name: 'Kasir Satu',
    username: 'kasir1',
    email: 'kasir1@mail.com',
    password: 'somerandomsalt:somerandomhash',
    role: 'kasir',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const prismaMock = {
    users: {
      findUnique: jest.fn().mockResolvedValue(mockUser),
    },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('POST /auth/login -> 200 OK (berhasil login)', () => {
    jest.mocked(verifyPassword).mockResolvedValueOnce(true);

    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'kasir1', password: 'secret123' })
      .expect(200)
      .expect((res) => {
        expect(res.body.message).toBe('Login successful');
        expect(res.body.data.items.accessToken).toBe('fake-access-token');
        expect(res.body.data.items.user.username).toBe('kasir1');
        expect(res.body.data.items.user.role).toBe('kasir');
      });
  });

  it('POST /auth/login -> 400 jika username/password kosong', () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: '', password: '' })
      .expect(400);
  });

  it('POST /auth/login -> 401 jika username tidak terdaftar', () => {
    prismaMock.users.findUnique.mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'tidak-ada', password: 'secret123' })
      .expect(401);
  });

  it('POST /auth/login -> 401 jika password salah', () => {
    jest.mocked(verifyPassword).mockResolvedValueOnce(false);

    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'kasir1', password: 'salah' })
      .expect(401);
  });

  it('POST /auth/login -> 403 jika akun tidak aktif', () => {
    jest.mocked(verifyPassword).mockResolvedValueOnce(true);
    prismaMock.users.findUnique.mockResolvedValueOnce({ ...mockUser, isActive: false });

    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'kasir1', password: 'secret123' })
      .expect(403);
  });
});
