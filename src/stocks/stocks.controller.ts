import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import { CreateStockDto } from './dto/create-stock.dto.js';
import { UpdateStockDto } from './dto/update-stock.dto.js';
import { StocksService } from './stocks.service.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { Roles } from '../guards/roles.decorator.js';
import { RolesGuard } from '../guards/roles.guard.js';

@Controller('stocks')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StocksController {
  constructor(private readonly stocksService: StocksService) {}

  @Post()
  @Roles('kasir')
  async create(@Body() createStockDto: CreateStockDto, @Res() res: Response) {
    try {
      const stock = await this.stocksService.create(createStockDto);
      return successResponse(
        res,
        'Stock created successfully',
        stock,
        null,
        HttpStatus.CREATED,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get()
  @Roles('kasir', 'owner')
  async findAll(
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('search') search = '',
    @Query('startDate') startDate: string | undefined,
    @Query('endDate') endDate: string | undefined,
    @Res() res: Response,
  ) {
    try {
      const currentPage = Math.max(Number(page) || 1, 1);
      const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);
      const { items, meta } = await this.stocksService.findAll(
        currentPage,
        perPage,
        search,
        startDate,
        endDate,
      );
      return successResponse(
        res,
        'Stocks retrieved successfully',
        items,
        meta,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get(':id')
  @Roles('kasir', 'owner')
  async findOne(@Param('id') id: string, @Res() res: Response) {
    try {
      const stock = await this.stocksService.findOne(id);
      return successResponse(res, 'Stock retrieved successfully', stock);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Put(':id')
  @Roles('kasir')
  async update(
    @Param('id') id: string,
    @Body() updateStockDto: UpdateStockDto,
    @Res() res: Response,
  ) {
    try {
      const stock = await this.stocksService.update(id, updateStockDto);
      return successResponse(res, 'Stock updated successfully', stock);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}