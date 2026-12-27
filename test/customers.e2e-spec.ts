import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { CustomersController } from '../src/customers/customers.controller.js';
import { CustomersService } from '../src/customers/customers.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { JwtAuthGuard } from '../src/guards/jwt-auth.guard.js';
import { RolesGuard } from '../src/guards/roles.guard.js';

describe('CustomersController (e2e)', () => {
  let app: INestApplication;

  const customerId = '468aec9c-be60-4d5d-a3aa-84100cff05b4';

  const mockCustomer = {
    id: customerId,
    name: 'Rizky Ramadhan',
    phoneNumber: '081234567890',
    photo: null,
    studyProgram: 'Informatika',
    cohortYear: '2023',
    notes: 'Pelanggan tetap',
    deletedAt: null,
  };

  const prismaMock = {
    customers: {
      findFirst: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockCustomer),
      findMany: jest.fn<(...args: any[]) => any>().mockResolvedValue([mockCustomer]),
      count: jest.fn<(...args: any[]) => any>().mockResolvedValue(1),
      create: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockCustomer),
      update: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockCustomer),
    },
    $transaction: jest
      .fn<(...args: any[]) => any>()
      .mockResolvedValue([[mockCustomer], 1]),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [CustomersController],
      providers: [
        CustomersService,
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

  it('POST /customers -> 201 Created', () => {
    return request(app.getHttpServer())
      .post('/customers')
      .send({
        name: 'Rizky Ramadhan',
        phoneNumber: '081234567890',
        studyProgram: 'Informatika',
        cohortYear: '2023',
        notes: 'Pelanggan tetap',
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.message).toBe('Customer created successfully');
        expect(res.body.data.items.name).toBe('Rizky Ramadhan');
      });
  });

  it('POST /customers -> 400 Bad Request jika field wajib kosong', () => {
    return request(app.getHttpServer())
      .post('/customers')
      .send({
        name: '',
        phoneNumber: '',
      })
      .expect(400);
  });

  it('GET /customers -> 200 OK', () => {
    return request(app.getHttpServer())
      .get('/customers?page=1&limit=10&search=')
      .expect(200)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(Array.isArray(res.body.data.items)).toBe(true);
        expect(res.body.data.meta.total).toBe(1);
      });
  });

  it('GET /customers/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .get(`/customers/${customerId}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.id).toBe(customerId);
      });
  });

  it('GET /customers/:id -> 404 Not Found', () => {
    prismaMock.customers.findFirst.mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .get('/customers/tidak-ada')
      .expect(404);
  });

  it('PUT /customers/:id -> 200 OK', () => {
    prismaMock.customers.update.mockResolvedValueOnce({
      ...mockCustomer,
      name: 'Rizky Update',
    });

    return request(app.getHttpServer())
      .put(`/customers/${customerId}`)
      .send({
        name: 'Rizky Update',
        phoneNumber: '081234567890',
      })
      .expect(200)
      .expect((res) => {
        expect(res.body.message).toBe('Customer updated successfully');
        expect(res.body.data.items.name).toBe('Rizky Update');
      });
  });

  it('DELETE /customers/:id -> 200 OK (soft delete)', () => {
    prismaMock.customers.update.mockResolvedValueOnce({
      ...mockCustomer,
      deletedAt: new Date().toISOString(),
    });

    return request(app.getHttpServer())
      .delete(`/customers/${customerId}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.message).toBe('Customer deleted successfully');
        expect(res.body.data.items.deletedAt).not.toBeNull();
      });
  });

  it('POST /customers/upload-image -> 400 jika file tidak ada', () => {
    return request(app.getHttpServer())
      .post('/customers/upload-image')
      .expect(400);
  });

  it('DELETE /customers/remove-image -> 400 jika query id & filename kosong', () => {
    return request(app.getHttpServer())
      .delete('/customers/remove-image')
      .expect(400);
  });
});