import { Controller, Get, Post, Body, Patch, Param, Delete, Res, HttpStatus, Query, Put } from '@nestjs/common';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto, UpdateProductStatusDto } from './dto/update-product.dto.js';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import type { Response } from 'express';
import { ProductCategories } from '../../generated/prisma/enums.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) { }

  @Post()
  async create(
    @Body() createProductDto: CreateProductDto,
    @Res() res: Response
  ) {
    try {
      const product = await this.productsService.create(createProductDto);
      return successResponse(
        res,
        'Product created successfully',
        product,
        null,
        HttpStatus.CREATED
      )
    } catch (error) {
      return handleErrorResponse(res, error)
    }
  }

  @Get()
  async findAll(
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('search') search = '',
    @Query('category') category: ProductCategories,
    @Query('status') status = '',
    @Res() res: Response,
  ) {
    try {
      const currentPage = Math.max(Number(page) || 1, 1);
      const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);
      const parsedStatus =
        status === 'true' ? true : status === 'false' ? false : undefined;
      const { items, meta } = await this.productsService.findAll(
        currentPage,
        perPage,
        search,
        category,
        parsedStatus
      );
      return successResponse(
        res,
        'Product retrieved successfully',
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
      const purchase = await this.productsService.findOne(id);
      return successResponse(res, 'Product retrieved successfully', purchase);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
    @Res() res: Response,
  ) {
    try {
      const purchase = await this.productsService.update(
        id,
        updateProductDto,
      );
      return successResponse(res, 'Product updated successfully', purchase);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Patch(':id/status')
  async updateStatus(@Param('id') id: string,
    @Body() updateProductStatusDto: UpdateProductStatusDto, @Res() res: Response) {
    try {
      const product = await this.productsService.updateStatus(
        id,
        updateProductStatusDto
      );
      return successResponse(res, 'Product updated successfully', product);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}
