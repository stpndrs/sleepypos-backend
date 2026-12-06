import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  handleErrorResponse,
  successResponse,
} from '../utils/response.js';
import { CreatePurchaseDto } from './dto/create-purchase.dto.js';
import { UpdatePurchaseDto } from './dto/update-purchase.dto.js';
import { PurchasesService } from './purchases.service.js';

@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Post()
  async create(
    @Body() createPurchaseDto: CreatePurchaseDto,
    @Res() res: Response,
  ) {
    try {
      const purchase = await this.purchasesService.create(createPurchaseDto);
      return successResponse(
        res,
        'Purchase created successfully',
        purchase,
        null,
        HttpStatus.CREATED,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get()
  async findAll(
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('search') search = '',
    @Res() res: Response,
  ) {
    try {
      const currentPage = Math.max(Number(page) || 1, 1);
      const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);
      const { items, meta } = await this.purchasesService.findAll(
        currentPage,
        perPage,
        search,
      );
      return successResponse(
        res,
        'Purchases retrieved successfully',
        items,
        meta,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Res() res: Response) {
    try {
      const purchase = await this.purchasesService.findOne(id);
      return successResponse(res, 'Purchase retrieved successfully', purchase);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updatePurchaseDto: UpdatePurchaseDto,
    @Res() res: Response,
  ) {
    try {
      const purchase = await this.purchasesService.update(
        id,
        updatePurchaseDto,
      );
      return successResponse(res, 'Purchase updated successfully', purchase);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Res() res: Response) {
    try {
      const removed = await this.purchasesService.remove(id);
      return successResponse(res, 'Purchase deleted successfully', removed);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}
