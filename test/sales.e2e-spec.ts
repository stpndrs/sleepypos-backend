import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { jest, describe, beforeAll, afterAll, it, expect } from '@jest/globals';
import { SalesController } from '../src/sales/sales.controller.js';
import { SalesService } from '../src/sales/sales.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('SalesController (e2e)', () => {
    let app: INestApplication;

    const saleId = '2e8d51f5-bcc6-4311-be56-7bfaac9c8c3d';
    const productId = 'd358643c-bd07-4f53-8b84-340d3d10bee8';

    const mockSale = {
        id: saleId,
        cashier: { id: 'd358643c-bd07-4f53-8b84-340d3d10bee8', name: 'Kasir 1' },
        code: 'PY-005',
        customerName: null,
        customerPhone: null,
        totalPrice: 10000,
        proofPayment: null,
        paymentMethod: 'qris',
        discount: null,
        notes: null,
        status: 'draft',
        saleDetails: [
            {
                id: 'detail-1',
                productId,
                product: {
                    id: productId,
                    code: 'F001',
                    name: 'Cheesecuit 1',
                    price: 10000,
                    unit: 'pcs',
                    category: 'makanan',
                },
                unitPrice: 10000,
                quantity: 1,
                productUnit: 'pcs',
                subtotal: 10000,
            },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    const txMock = {
        products: {
            findUnique: jest.fn().mockResolvedValue({ id: productId, name: 'Cheesecuit 1' }),
        },
        inventories: {
            findFirst: jest.fn().mockResolvedValue({ id: 'inv-1', currentStock: 10 }),
            update: jest.fn().mockResolvedValue({ id: 'inv-1', currentStock: 9 }),
        },
        sales: {
            create: jest.fn().mockResolvedValue(mockSale),
            update: jest.fn().mockResolvedValue({ ...mockSale, status: 'cancel' }),
            findUniqueOrThrow: jest.fn().mockResolvedValue({ ...mockSale, status: 'cancel' }),
        },
        saleDetails: {
            findMany: jest.fn().mockResolvedValue([]),
            deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
            update: jest.fn().mockResolvedValue({}),
            create: jest.fn().mockResolvedValue({}),
        },
    };

    const prismaMock = {
        sales: {
            findUnique: jest.fn().mockResolvedValue(mockSale),
            findFirst: jest.fn().mockResolvedValue({ code: 'PY-005' }),
            findMany: jest.fn().mockResolvedValue([mockSale]),
            update: jest.fn().mockResolvedValue(mockSale),
            count: jest.fn().mockResolvedValue(1),
        },
        $transaction: jest.fn((arg: any) => {
            if (typeof arg === 'function') return arg(txMock);
            return Promise.resolve([[mockSale], 1]);
        }),
    };

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            controllers: [SalesController],
            providers: [
                SalesService,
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

    it('POST /sales -> 201 Created', () => {
        return request(app.getHttpServer())
            .post('/sales')
            .send({
                code: 'PY-005',
                totalPrice: 10000,
                paymentMethod: 'qris',
                status: 'draft',
                saleDetails: [
                    {
                        productId,
                        quantity: 1,
                        unitPrice: 10000,
                        subtotal: 10000,
                        productUnit: 'pcs',
                    },
                ],
            })
            .expect(201)
            .expect((res) => {
                expect(res.body.success).toBe(true);
                expect(res.body.data.items.code).toBe('PY-005');
            });
    });

    it('GET /sales -> 200 OK', () => {
        return request(app.getHttpServer())
            .get('/sales?search=')
            .expect(200)
            .expect((res) => {
                expect(res.body.success).toBe(true);
                expect(Array.isArray(res.body.data.items)).toBe(true);
                expect(res.body.data.meta.total).toBe(1);
            });
    });

    it('GET /sales/transaction-code -> 200 OK', () => {
        return request(app.getHttpServer())
            .get('/sales/transaction-code')
            .expect(200)
            .expect((res) => {
                expect(res.body.data.items.lastCode).toBe('PY-005');
                expect(res.body.data.items.nextCode).toBe('PY-006');
            });
    });

    it('GET /sales/reports -> 200 OK', () => {
        return request(app.getHttpServer())
            .get('/sales/reports?startDate=2026-12-07&endDate=2026-12-08')
            .expect(200)
            .expect((res) => {
                expect(res.body.success).toBe(true);
                expect(Array.isArray(res.body.data.items)).toBe(true);
            });
    });

    it('GET /sales/:id -> 200 OK', () => {
        return request(app.getHttpServer())
            .get(`/sales/${saleId}`)
            .expect(200)
            .expect((res) => {
                expect(res.body.data.items.id).toBe(saleId);
            });
    });

    it('GET /sales/:id -> 404 Not Found', () => {
        prismaMock.sales.findUnique.mockResolvedValueOnce(null);

        return request(app.getHttpServer())
            .get('/sales/tidak-ada')
            .expect(404);
    });

    it('PATCH /sales/:id/cancel -> 200 OK', () => {
        prismaMock.sales.findUnique.mockResolvedValueOnce({ ...mockSale, status: 'draft' });

        return request(app.getHttpServer())
            .patch(`/sales/${saleId}/cancel`)
            .send({ status: 'cancel' })
            .expect(200);
    });

    it('DELETE /sales/remove-proof -> 400 jika query id & filename kosong', () => {
        return request(app.getHttpServer())
            .delete('/sales/remove-proof')
            .expect(400);
    });
});