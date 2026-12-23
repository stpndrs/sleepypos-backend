import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import { InventoriesService } from './inventories.service.js';
import { Roles } from '../guards/roles.decorator.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';

@Controller('inventories')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('kasir', 'owner')
export class InventoriesController {
  constructor(private readonly inventoriesService: InventoriesService) {}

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
      const { items, meta } = await this.inventoriesService.findAll(
        currentPage,
        perPage,
        search,
      );
      return successResponse(
        res,
        'Inventories retrieved successfully',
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
      const inventory = await this.inventoriesService.findOne(id);
      return successResponse(
        res,
        'Inventory retrieved successfully',
        inventory,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}
