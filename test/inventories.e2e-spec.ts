import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { InventoriesController } from '../src/inventories/inventories.controller.js';
import { InventoriesService } from '../src/inventories/inventories.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { JwtAuthGuard } from '../src/guards/jwt-auth.guard.js';
import { RolesGuard } from '../src/guards/roles.guard.js';

describe('InventoriesController (e2e)', () => {
  let app: INestApplication;

  const invId = '44444444-4444-4444-4444-444444444444';
  const productId = '55555555-5555-5555-5555-555555555555';

  const mockInventory = {
    id: invId,
    productId,
    stock: 100,
    currentStock: 90,
    createdAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
    updatedAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
    product: {
      name: 'Kopi',
      code: 'F001',
      unit: 'pcs',
    },
  };

  const mockStock = {
    id: '66666666-6666-6666-6666-666666666666',
    stock: 100,
    datetime: new Date('2026-12-01T08:00:00.000Z'),
    notes: 'stok awal',
    createdAt: new Date('2026-12-01T08:00:00.000Z'),
    updatedAt: new Date('2026-12-01T08:00:00.000Z'),
  };

  const mockSaleDetail = {
    id: '77777777-7777-7777-7777-777777777777',
    quantity: 10,
    createdAt: new Date('2026-12-02T08:00:00.000Z'),
    updatedAt: new Date('2026-12-02T08:00:00.000Z'),
    sales: {
      id: '88888888-8888-8888-8888-888888888888',
      code: 'PY-001',
      notes: null,
      status: 'paid',
      createdAt: new Date('2026-12-02T08:00:00.000Z'),
    },
  };

  const prismaMock = {
    inventories: {
      findUnique: jest.fn().mockResolvedValue(mockInventory),
      findMany: jest.fn().mockResolvedValue([mockInventory]),
      count: jest.fn().mockResolvedValue(1),
    },
    stocks: {
      findMany: jest.fn().mockResolvedValue([mockStock]),
    },
    saleDetails: {
      findMany: jest.fn().mockResolvedValue([mockSaleDetail]),
    },
    $transaction: jest.fn((arg: any) => {
      if (typeof arg === 'function') return arg(arg);
      return Promise.all(arg);
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [InventoriesController],
      providers: [
        InventoriesService,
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

  it('GET /inventories -> 200 OK', () => {
    return request(app.getHttpServer())
      .get('/inventories?page=1&limit=10&search=')
      .expect(200)
      .expect((res) => {
        expect(Array.isArray(res.body.data.items)).toBe(true);
        expect(res.body.data.meta.total).toBe(1);
        expect(res.body.data.items[0].product.code).toBe('F001');
      });
  });

  it('GET /inventories/:id -> 200 OK (dengan history)', () => {
    return request(app.getHttpServer())
      .get(`/inventories/${invId}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.id).toBe(invId);
        expect(Array.isArray(res.body.data.items.history)).toBe(true);
        expect(res.body.data.items.history.length).toBe(2);
        // history diurutkan desc by date: sale (2026-12-02) dulu, lalu production (2026-12-01)
        expect(res.body.data.items.history[0].type).toBe('sale');
        expect(res.body.data.items.history[1].type).toBe('production');
      });
  });

  it('GET /inventories/:id -> 404 Not Found', () => {
    prismaMock.inventories.findUnique.mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .get('/inventories/tidak-ada')
      .expect(404);
  });
});
