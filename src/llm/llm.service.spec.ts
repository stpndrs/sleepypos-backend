import { Test, type TestingModule } from '@nestjs/testing';
import {
  BadGatewayException,
  GatewayTimeoutException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { jest, describe, beforeEach, afterEach, it, expect } from '@jest/globals';

const { LlmService } = await import('./llm.service.js');
const { PrismaService } = await import('../prisma/prisma.service.js');

describe('LlmService', () => {
  let service: InstanceType<typeof LlmService>;
  let prisma: {
    products: { findMany: jest.Mock<() => Promise<unknown[]>> };
  };
  let fetchMock: jest.Mock<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >;
  let originalFetch: typeof fetch;
  const originalEnv = {
    LLM_API_URL: process.env.LLM_API_URL,
    LLM_API_KEY: process.env.LLM_API_KEY,
    LLM_MODEL: process.env.LLM_MODEL,
  };

  const createResponse = (body: unknown, ok = true, status = 200) =>
    ({
      ok,
      status,
      json: jest.fn<() => Promise<unknown>>().mockResolvedValue(body),
      text: jest
        .fn<() => Promise<string>>()
        .mockResolvedValue(typeof body === 'string' ? body : JSON.stringify(body)),
    }) as unknown as Response;

  beforeEach(async () => {
    process.env.LLM_API_URL = 'https://api.example.com/openai/v1';
    process.env.LLM_API_KEY = 'test-key';
    process.env.LLM_MODEL = 'test-model';

    originalFetch = globalThis.fetch;
    fetchMock = jest.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    prisma = {
      products: {
        findMany: jest.fn<() => Promise<unknown[]>>().mockResolvedValue([
          {
            name: 'Cheesecuit 1',
            price: 25000,
            stock: 5,
            description: 'Keju lembut',
          },
        ]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LlmService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(LlmService);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateFaqReply', () => {
    it('harus mengirim katalog ke provider dan mengembalikan reply tanpa tag think', async () => {
      fetchMock.mockResolvedValue(
        createResponse({
          choices: [
            {
              message: {
                content: '<think>internal</think>  Cheesecuit 1 tersedia Rp25.000  ',
              },
            },
          ],
        }),
      );

      const result = await service.generateFaqReply('  apakah stok ada?  ');

      expect(result).toBe('Cheesecuit 1 tersedia Rp25.000');
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.example.com/openai/v1/chat/completions',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ Authorization: 'Bearer test-key' }),
          signal: expect.any(AbortSignal),
        }),
      );
      const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
      expect(payload.model).toBe('test-model');
      expect(payload.messages[0].content).toContain('Cheesecuit 1');
      expect(payload.messages[0].content).toContain('Rp25.000');
      expect(payload.messages[1]).toEqual({
        role: 'user',
        content: 'apakah stok ada?',
      });
    });

    it('harus melempar ServiceUnavailableException jika konfigurasi tidak lengkap', async () => {
      delete process.env.LLM_API_KEY;

      await expect(service.generateFaqReply('halo')).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('harus melempar BadGatewayException tanpa membocorkan body saat provider error', async () => {
      fetchMock.mockResolvedValue(
        createResponse('invalid api key secret', false, 401),
      );

      const error = await service.generateFaqReply('halo').catch((e) => e);
      expect(error).toBeInstanceOf(BadGatewayException);
      expect(JSON.stringify(error.getResponse())).not.toContain(
        'invalid api key secret',
      );
    });

    it('harus melempar GatewayTimeoutException saat permintaan timeout', async () => {
      const timeoutError = new Error('The operation was aborted due to timeout');
      timeoutError.name = 'TimeoutError';
      fetchMock.mockRejectedValue(timeoutError);

      await expect(service.generateFaqReply('halo')).rejects.toThrow(
        GatewayTimeoutException,
      );
    });

    it('harus melempar BadGatewayException saat gagal terhubung ke provider', async () => {
      fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

      await expect(service.generateFaqReply('halo')).rejects.toThrow(
        BadGatewayException,
      );
    });

    it('harus melempar BadGatewayException saat JSON provider tidak valid', async () => {
      const invalidJsonResponse = {
        ok: true,
        status: 200,
        json: jest.fn<() => Promise<unknown>>().mockRejectedValue(
          new Error('Unexpected token'),
        ),
      } as unknown as Response;
      fetchMock.mockResolvedValue(invalidJsonResponse);

      await expect(service.generateFaqReply('halo')).rejects.toThrow(
        BadGatewayException,
      );
    });

    it('harus melempar BadGatewayException saat konten balasan kosong', async () => {
      fetchMock.mockResolvedValue(
        createResponse({ choices: [{ message: { content: '<think>a</think>' } }] }),
      );

      await expect(service.generateFaqReply('halo')).rejects.toThrow(
        BadGatewayException,
      );
    });
  });
});
