import { Body, Controller, HttpStatus, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import { AskFaqDto } from './dto/ask-faq.dto.js';
import { LlmService } from './llm.service.js';

@Controller('llm')
export class LlmController {
  constructor(private readonly llmService: LlmService) {}

  @Post('faq')
  async askFaq(@Body() dto: AskFaqDto, @Res() res: Response) {
    try {
      const reply = await this.llmService.generateFaqReply(dto.message);
      return successResponse(
        res,
        'FAQ reply generated',
        { reply },
        null,
        HttpStatus.OK,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}
