import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { LlmController } from '../src/llm/llm.controller.js';
import { LlmService } from '../src/llm/llm.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('LlmController (e2e)', () => {
  let app: INestApplication;
  let fetchMock: jest.Mock<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >;
  let originalFetch: typeof fetch;
  const originalEnv = {
    LLM_API_URL: process.env.LLM_API_URL,
    LLM_API_KEY: process.env.LLM_API_KEY,
    LLM_MODEL: process.env.LLM_MODEL,
  };

  const prismaMock = {
    products: {
      findMany: jest.fn<() => Promise<unknown[]>>().mockResolvedValue([
        { name: 'Cheesecuit 1', price: 25000, stock: 5, description: 'Keju' },
      ]),
    },
  };

  const providerReply = (content: string) =>
    ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) }) as unknown as Response;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [LlmController],
      providers: [
        LlmService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  beforeEach(() => {
    process.env.LLM_API_URL = 'https://api.example.com/openai/v1';
    process.env.LLM_API_KEY = 'test-key';
    process.env.LLM_MODEL = 'test-model';
    originalFetch = globalThis.fetch;
    fetchMock = jest.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  it('POST /llm/faq -> 200 OK', () => {
    fetchMock.mockResolvedValue(providerReply('Cheesecuit 1 seharga Rp25.000'));

    return request(app.getHttpServer())
      .post('/llm/faq')
      .send({ message: 'Berapa harga cheesecuit?' })
      .expect(200)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.message).toBe('FAQ reply generated');
        expect(res.body.data.items.reply).toBe('Cheesecuit 1 seharga Rp25.000');
      });
  });

  it('POST /llm/faq -> 400 jika pesan kosong atau terlalu panjang', async () => {
    await request(app.getHttpServer()).post('/llm/faq').send({}).expect(400);
    await request(app.getHttpServer())
      .post('/llm/faq')
      .send({ message: '   ' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/llm/faq')
      .send({ message: 'a'.repeat(1001) })
      .expect(400);
  });

  it('POST /llm/faq -> 503 jika konfigurasi LLM belum lengkap', async () => {
    delete process.env.LLM_API_KEY;

    await request(app.getHttpServer())
      .post('/llm/faq')
      .send({ message: 'halo' })
      .expect(503)
      .expect((res) => {
        expect(res.body.message).not.toContain('LLM_API_KEY');
      });
  });

  it('POST /llm/faq -> 502 tanpa membocorkan error provider', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'invalid api key secret',
    } as unknown as Response);

    await request(app.getHttpServer())
      .post('/llm/faq')
      .send({ message: 'halo' })
      .expect(502)
      .expect((res) => {
        expect(res.body.message).not.toContain('invalid api key secret');
      });
  });

  it('POST /llm/faq -> 504 jika provider timeout', async () => {
    const timeoutError = new Error('timeout');
    timeoutError.name = 'TimeoutError';
    fetchMock.mockRejectedValue(timeoutError);

    await request(app.getHttpServer())
      .post('/llm/faq')
      .send({ message: 'halo' })
      .expect(504);
  });
});
