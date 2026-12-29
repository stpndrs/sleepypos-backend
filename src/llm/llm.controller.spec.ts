import { Test, type TestingModule } from '@nestjs/testing';
import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import type { Response } from 'express';

const { LlmController } = await import('./llm.controller.js');
const { LlmService } = await import('./llm.service.js');

describe('LlmController', () => {
  let controller: InstanceType<typeof LlmController>;
  let service: {
    generateFaqReply: jest.Mock<(message: string) => Promise<string>>;
  };

  const createMockResponse = () => {
    const res: Partial<Response> = {};
    res.status = jest.fn<(code: number) => Response>().mockReturnValue(res as Response);
    res.json = jest.fn<(body: unknown) => Response>().mockReturnValue(res as Response);
    return res as Response;
  };

  beforeEach(async () => {
    service = { generateFaqReply: jest.fn<(message: string) => Promise<string>>() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [LlmController],
      providers: [{ provide: LlmService, useValue: service }],
    }).compile();

    controller = module.get(LlmController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('askFaq', () => {
    it('harus mengembalikan 200 dengan reply dari service', async () => {
      const res = createMockResponse();
      service.generateFaqReply.mockResolvedValue('Cheesecuit 1 tersedia');

      await controller.askFaq({ message: 'apakah stok ada?' }, res);

      expect(service.generateFaqReply).toHaveBeenCalledWith('apakah stok ada?');
      expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'FAQ reply generated',
        data: { items: { reply: 'Cheesecuit 1 tersedia' }, meta: null },
      });
    });

    it('harus mengembalikan 503 saat layanan belum dikonfigurasi', async () => {
      const res = createMockResponse();
      service.generateFaqReply.mockRejectedValue(
        new ServiceUnavailableException('Layanan asisten belum dikonfigurasi'),
      );

      await controller.askFaq({ message: 'halo' }, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false }),
      );
    });

    it('harus mengembalikan 502 saat provider gagal', async () => {
      const res = createMockResponse();
      service.generateFaqReply.mockRejectedValue(
        new BadGatewayException('Layanan asisten sedang tidak tersedia'),
      );

      await controller.askFaq({ message: 'halo' }, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_GATEWAY);
    });

    it('harus mengembalikan 504 saat provider timeout', async () => {
      const res = createMockResponse();
      service.generateFaqReply.mockRejectedValue(
        new GatewayTimeoutException('Layanan asisten terlalu lama merespons'),
      );

      await controller.askFaq({ message: 'halo' }, res);

      expect(res.status).toHaveBeenCalledWith(HttpStatus.GATEWAY_TIMEOUT);
    });
  });
});
