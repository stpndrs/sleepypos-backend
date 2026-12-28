import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { StocksController } from '../src/stocks/stocks.controller.js';
import { StocksService } from '../src/stocks/stocks.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { JwtAuthGuard } from '../src/guards/jwt-auth.guard.js';
import { RolesGuard } from '../src/guards/roles.guard.js';

describe('StocksController (e2e)', () => {
  let app: INestApplication;

  const stockId = '236a0e8f-47fa-4f71-986e-adde4f66b53a';
  const productId = 'd358643c-bd07-4f53-8b84-340d3d10bee8';
  const inventoryId = '44444444-4444-4444-4444-444444444444';

  const mockProduct = {
    id: productId,
    code: 'F001',
    name: 'Cheesecuit 1',
    unit: 'pcs',
  };

  const mockInventory = {
    id: inventoryId,
    productId,
    stock: 20,
    currentStock: 15,
  };

  const mockStock = {
    id: stockId,
    inventoryId,
    stock: 10,
    datetime: new Date('2026-12-26T00:00:00.000Z').toISOString(),
    notes: 'Produksi pagi',
    inventory: {
      ...mockInventory,
      product: mockProduct,
    },
  };

  const txMock = {
    products: {
      findUnique: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockProduct),
    },
    inventories: {
      findFirst: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockInventory),
      create: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockInventory),
      update: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockInventory),
    },
    stocks: {
      findUnique: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockStock),
      create: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockStock),
      update: jest.fn<(...args: any[]) => any>().mockResolvedValue({ ...mockStock, stock: 15 }),
    },
  };

  const prismaMock = {
    stocks: {
      findMany: jest.fn<(...args: any[]) => any>().mockResolvedValue([mockStock]),
      findUnique: jest.fn<(...args: any[]) => any>().mockResolvedValue(mockStock),
      count: jest.fn<(...args: any[]) => any>().mockResolvedValue(1),
    },
    $transaction: jest.fn<(...args: any[]) => any>((arg: any) => {
      if (typeof arg === 'function') return arg(txMock);
      return Promise.resolve([[mockStock], 1]);
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [StocksController],
      providers: [
        StocksService,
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

  it('POST /stocks -> 201 Created', () => {
    return request(app.getHttpServer())
      .post('/stocks')
      .send({
        productId,
        stock: 10,
        datetime: '2026-12-26',
        notes: 'Produksi pagi',
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.message).toBe('Stock created successfully');
        expect(res.body.data.items.stock).toBe(10);
      });
  });

  it('POST /stocks -> 400 Bad Request jika field wajib tidak valid', () => {
    return request(app.getHttpServer())
      .post('/stocks')
      .send({
        productId: 'bukan-uuid',
        stock: 0,
        datetime: '',
      })
      .expect(400);
  });

  it('POST /stocks -> 404 Not Found jika produk tidak ditemukan', () => {
    txMock.products.findUnique.mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .post('/stocks')
      .send({
        productId,
        stock: 10,
        datetime: '2026-12-26',
      })
      .expect(404);
  });

  it('GET /stocks -> 200 OK', () => {
    return request(app.getHttpServer())
      .get('/stocks?page=1&limit=10&search=&startDate=2026-12-01&endDate=2026-12-31')
      .expect(200)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(Array.isArray(res.body.data.items)).toBe(true);
        expect(res.body.data.meta.total).toBe(1);
      });
  });

  it('GET /stocks -> 400 Bad Request jika startDate tidak valid', () => {
    return request(app.getHttpServer())
      .get('/stocks?startDate=tanggal-salah')
      .expect(400);
  });

  it('GET /stocks/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .get(`/stocks/${stockId}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.items.id).toBe(stockId);
      });
  });

  it('GET /stocks/:id -> 404 Not Found', () => {
    prismaMock.stocks.findUnique.mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .get('/stocks/tidak-ada')
      .expect(404);
  });

  it('PUT /stocks/:id -> 200 OK', () => {
    return request(app.getHttpServer())
      .put(`/stocks/${stockId}`)
      .send({
        productId,
        stock: 15,
        datetime: '2026-12-27',
        notes: 'Updated',
      })
      .expect(200)
      .expect((res) => {
        expect(res.body.message).toBe('Stock updated successfully');
        expect(res.body.data.items.stock).toBe(15);
      });
  });

  it('PUT /stocks/:id -> 404 Not Found jika stok tidak ditemukan', () => {
    txMock.stocks.findUnique.mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .put('/stocks/tidak-ada')
      .send({ stock: 15 })
      .expect(404);
  });
});