import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { UsersController } from '../src/users/users.controller.js';
import { UsersService } from '../src/users/users.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { JwtAuthGuard } from '../src/guards/jwt-auth.guard.js';
import { RolesGuard } from '../src/guards/roles.guard.js';

describe('UsersController (e2e)', () => {
  let app: INestApplication;

  const userId = '33333333-3333-3333-3333-333333333333';

  const mockUser = {
    id: userId,
    name: 'Kasir Satu',
    username: 'kasir1',
    email: 'kasir1@mail.com',
    phoneNumber: '08123456789',
    role: 'kasir',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const prismaMock = {
    users: {
      findUnique: jest.fn().mockResolvedValue(mockUser),
      findMany: jest.fn().mockResolvedValue([mockUser]),
      count: jest.fn().mockResolvedValue(1),
      create: jest.fn().mockResolvedValue(mockUser),
      update: jest.fn().mockResolvedValue(mockUser),
      delete: jest.fn().mockResolvedValue(mockUser),
    },
    $transaction: jest.fn().mockResolvedValue([[mockUser], 1]),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('POST /users -> 201 Created', () => {
    return request(app.getHttpServer())
      .post('/users')
      .send({
        name: 'Kasir Satu',
        username: 'kasir1',
        email: 'kasir1@mail.com',
        password: 'secret123',
        phoneNumber: '08123456789',
        role: 'kasir',
        isActive: true,
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.message).toBe('User created successfully');
        expect(res.body.data.items.username).toBe('kasir1');
        expect(res.body.data.items.password).toBeUndefined();
      });
  });

  it('POST /users -> 400 jika body tidak valid', () => {
    return request(app.getHttpServer())
      .post('/users')
      .send({
        name: '',
        username: '',
        email: 'bukan-email',
        password: '123',
        role: 'invalid',
      })
      .expect(400);
  });

  it('POST /users -> 409 jika username/email duplikat', () => {
    prismaMock.users.create.mockRejectedValueOnce({ code: 'P2002' });

    return request(app.getHttpServer())
      .post('/users')
      .send({
        name: 'Kasir Satu',
        username: 'kasir1',
        email: 'kasir1@mail.com',
        password: 'secret123',
        role: 'kasir',
        isActive: true,
      })
      .expect(409);
  });

  it('GET /users -> 200 OK', () => {
    return request(app.getHttpServer())
      .get('/users?page=1&limit=10&search=')
      .expect(200)
      .expect((res) => {
        expect(Array.isArray(res.body.data.items)).toBe(true);
        expect(res.body.data.meta.total).toBe(1);
      });
  });

  it('GET /users/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .get(`/users/${userId}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.id).toBe(userId);
      });
  });

  it('GET /users/:id -> 404 Not Found', () => {
    prismaMock.users.findUnique.mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .get('/users/tidak-ada')
      .expect(404);
  });

  it('PUT /users/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .put(`/users/${userId}`)
      .send({
        name: 'Kasir Satu Update',
        phoneNumber: '0811111111',
      })
      .expect(200)
      .expect((res) => {
        expect(res.body.message).toBe('User updated successfully');
      });
  });

  it('PATCH /users/:id -> 200 OK (toggle status)', () => {
    prismaMock.users.update.mockResolvedValueOnce({ ...mockUser, isActive: false });

    return request(app.getHttpServer())
      .patch(`/users/${userId}`)
      .send({ isActive: false })
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.isActive).toBe(false);
        expect(res.body.message).toBe('User deactivated successfully');
      });
  });

  it('DELETE /users/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .delete(`/users/${userId}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.id).toBe(userId);
      });
  });

  it('DELETE /users/:id -> 409 jika user punya relasi sales', () => {
    prismaMock.users.delete.mockRejectedValueOnce({ code: 'P2003' });

    return request(app.getHttpServer())
      .delete(`/users/${userId}`)
      .expect(409);
  });
});
