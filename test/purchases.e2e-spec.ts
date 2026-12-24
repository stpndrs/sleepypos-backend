import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { PurchasesController } from '../src/purchases/purchases.controller.js';
import { PurchasesService } from '../src/purchases/purchases.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { JwtAuthGuard } from '../src/guards/jwt-auth.guard.js';
import { RolesGuard } from '../src/guards/roles.guard.js';

describe('PurchasesController (e2e)', () => {
  let app: INestApplication;

  const purchaseId = '11111111-1111-1111-1111-111111111111';
  const detailId = '22222222-2222-2222-2222-222222222222';

  const mockPurchase = {
    id: purchaseId,
    code: 'PR-001',
    buyerName: 'Budi',
    totalPayyed: 50000,
    paymentProof: null,
    date: new Date('2026-12-01').toISOString(),
    notes: 'catatan',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    purchasingDetails: [
      {
        id: detailId,
        purchasingId: purchaseId,
        description: 'Bahan A',
        price: 10000,
        quantity: 5,
        units: 'pcs',
        subtotal: 50000,
        productImage: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  };

  const txMock = {
    purchases: {
      update: jest.fn().mockResolvedValue(mockPurchase),
      findUniqueOrThrow: jest.fn().mockResolvedValue(mockPurchase),
    },
    purchasingDetails: {
      findMany: jest.fn().mockResolvedValue([{ id: detailId }]),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      update: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockResolvedValue({}),
    },
  };

  const prismaMock = {
    purchases: {
      findUnique: jest.fn().mockResolvedValue(mockPurchase),
      findFirst: jest.fn().mockResolvedValue({ code: 'PR-005' }),
      findMany: jest.fn().mockResolvedValue([mockPurchase]),
      count: jest.fn().mockResolvedValue(1),
      create: jest.fn().mockResolvedValue(mockPurchase),
      update: jest.fn().mockResolvedValue(mockPurchase),
      delete: jest.fn().mockResolvedValue(mockPurchase),
    },
    purchasingDetails: {
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn((arg: any) => {
      if (typeof arg === 'function') return arg(txMock);
      return Promise.resolve([[mockPurchase], 1]);
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [PurchasesController],
      providers: [
        PurchasesService,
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

  it('POST /purchases -> 201 Created', () => {
    return request(app.getHttpServer())
      .post('/purchases')
      .send({
        code: 'PR-001',
        buyerName: 'Budi',
        totalPayyed: 50000,
        date: '2026-12-01',
        notes: 'catatan',
        purchasingDetails: [
          {
            description: 'Bahan A',
            price: 10000,
            quantity: 5,
            units: 'pcs',
            subtotal: 50000,
          },
        ],
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.message).toBe('Purchase created successfully');
        expect(res.body.data.items.code).toBe('PR-001');
      });
  });

  it('POST /purchases -> 400 jika body tidak valid', () => {
    return request(app.getHttpServer())
      .post('/purchases')
      .send({
        code: '',
        purchasingDetails: [],
      })
      .expect(400);
  });

  it('GET /purchases -> 200 OK', () => {
    return request(app.getHttpServer())
      .get('/purchases?page=1&limit=10&search=')
      .expect(200)
      .expect((res) => {
        expect(Array.isArray(res.body.data.items)).toBe(true);
        expect(res.body.data.meta.total).toBe(1);
      });
  });

  it('GET /purchases/transaction-code -> 200 OK', () => {
    return request(app.getHttpServer())
      .get('/purchases/transaction-code')
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.lastCode).toBe('PR-005');
        expect(res.body.data.items.nextCode).toBe('PR-006');
      });
  });

  it('GET /purchases/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .get(`/purchases/${purchaseId}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.id).toBe(purchaseId);
      });
  });

  it('GET /purchases/:id -> 404 Not Found', () => {
    prismaMock.purchases.findUnique.mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .get('/purchases/tidak-ada')
      .expect(404);
  });

  it('PUT /purchases/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .put(`/purchases/${purchaseId}`)
      .send({
        code: 'PR-001',
        buyerName: 'Budi',
        totalPayyed: 50000,
        date: '2026-12-01',
        notes: 'catatan',
        purchasingDetails: [
          {
            id: detailId,
            description: 'Bahan A',
            price: 10000,
            quantity: 5,
            units: 'pcs',
            subtotal: 50000,
          },
        ],
      })
      .expect(200)
      .expect((res) => {
        expect(res.body.message).toBe('Purchase updated successfully');
      });
  });

  it('DELETE /purchases/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .delete(`/purchases/${purchaseId}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.id).toBe(purchaseId);
      });
  });

  it('DELETE /purchases/remove-proof -> 400 jika query id & filename kosong', () => {
    return request(app.getHttpServer())
      .delete('/purchases/remove-proof')
      .expect(400);
  });

  it('DELETE /purchases/remove-product-image -> 400 jika filename kosong', () => {
    return request(app.getHttpServer())
      .delete('/purchases/remove-product-image')
      .expect(400);
  });

  it('POST /purchases/upload-proof -> 400 jika file tidak ada', () => {
    return request(app.getHttpServer())
      .post('/purchases/upload-proof')
      .expect(400);
  });

  it('POST /purchases/upload-product-image -> 400 jika file tidak ada', () => {
    return request(app.getHttpServer())
      .post('/purchases/upload-product-image')
      .expect(400);
  });
});
