import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { ProductsModule } from '../src/products/products.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ProductsController } from '../src/products/products.controller.js';
import { ProductsService } from '../src/products/products.service.js';

describe('ProductsController (e2e)', () => {
    let app: INestApplication;

    const mockProduct = {
        id: 'prod-1',
        code: 'F001',
        name: 'Cheesecuit 1',
        price: 25000,
        unit: 'pcs',
        category: 'makanan',
        images: null,
        notes: 'Enak',
        isActive: true,
        inventories: [],
    };

    const prismaMock = {
        products: {
            findFirst: jest.fn().mockResolvedValue(null),
            findUnique: jest.fn().mockResolvedValue(mockProduct),
            findMany: jest.fn().mockResolvedValue([mockProduct]),
            count: jest.fn().mockResolvedValue(1),
            create: jest.fn().mockResolvedValue(mockProduct),
            update: jest.fn().mockResolvedValue(mockProduct),
        },
        $transaction: jest.fn().mockResolvedValue([[mockProduct], 1]),
    };

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            controllers: [ProductsController],
            providers: [
                ProductsService,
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

    it('POST /products -> 201 Created', () => {
        return request(app.getHttpServer())
            .post('/products')
            .send({
                name: 'Cheesecuit 1',
                price: 25000,
                unit: 'pcs',
                category: 'makanan',
                images: null,
                notes: 'Enak',
            })
            .expect(201)
            .expect((res) => {
                expect(res.body.message).toBe('Product created successfully');
                expect(res.body.data.items.code).toBe('F001');
            });
    });

    it('POST /products -> 400 Bad Request jika field wajib kosong', () => {
        return request(app.getHttpServer())
            .post('/products')
            .send({
                name: '',
            })
            .expect(400);
    });

    it('GET /products -> 200 OK', () => {
        return request(app.getHttpServer())
            .get('/products?page=1&limit=10')
            .expect(200)
            .expect((res) => {
                expect(Array.isArray(res.body.data.items)).toBe(true);
                expect(res.body.data.meta.total).toBe(1);
            });
    });

    it('GET /products/:id -> 200 OK', () => {
        return request(app.getHttpServer())
            .get('/products/prod-1')
            .expect(200)
            .expect((res) => {
                expect(res.body.data.items.id).toBe('prod-1');
            });
    });

    it('GET /products/:id -> 404 Not Found', () => {
        prismaMock.products.findUnique.mockResolvedValueOnce(null);

        return request(app.getHttpServer())
            .get('/products/tidak-ada')
            .expect(404);
    });

    it('PUT /products/:id -> 200 OK', () => {
        return request(app.getHttpServer())
            .put('/products/prod-1')
            .send({
                name: 'Cheesecuit Matcha',
                price: 28000,
                unit: 'pcs',
                category: 'makanan',
                images: null,
                notes: 'Updated',
            })
            .expect(200);
    });

    it('PATCH /products/:id/status -> 200 OK', () => {
        return request(app.getHttpServer())
            .patch('/products/prod-1/status')
            .send({ isActive: false })
            .expect(200);
    });

    it('DELETE /products/remove-image -> 400 jika query id & filename kosong', () => {
        return request(app.getHttpServer())
            .delete('/products/remove-image')
            .expect(400);
    });
});