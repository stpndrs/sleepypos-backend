import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Res,
  HttpStatus,
  Query,
  Put,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Delete,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto, UpdateProductStatusDto } from './dto/update-product.dto.js';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import type { Response } from 'express';
import { ProductCategories } from '../../generated/prisma/enums.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) { }

  @Post('upload-image')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: diskStorage({
        destination: (req, file, callback) => {
          const uploadPath = './uploads/products';
          if (!existsSync(uploadPath)) {
            mkdirSync(uploadPath, { recursive: true });
          }
          callback(null, uploadPath);
        },
        filename: (req, file, callback) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          callback(null, `product-${uniqueSuffix}${ext}`);
        },
      }),
      fileFilter: (req, file, callback) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return callback(
            new BadRequestException('Hanya file gambar (JPG, JPEG, PNG, WEBP) yang diperbolehkan!'),
            false,
          );
        }
        callback(null, true);
      },
      limits: {
        fileSize: 2 * 1024 * 1024, // Maks 2MB
      },
    }),
  )
  uploadProductImage(@UploadedFile() file: Express.Multer.File, @Res() res: Response,) {
    try {
      if (!file) {
        throw new BadRequestException('File gambar produk wajib diunggah!');
      }

      return successResponse(
        res,
        'Image stored successfully',
        {
          filename: file.filename,
          path: `/uploads/products/${file.filename}`,
        },
        null,
        HttpStatus.CREATED
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Delete('remove-image')
  async removeProductImage(
    @Query('id') id = '',
    @Query('filename') filename = '',
    @Res() res: Response,
  ) {
    try {
      const result = await this.productsService.removeProductImage({ id, filename });

      return successResponse(
        res,
        'Image deleted successfully',
        result,
        null,
        HttpStatus.CREATED
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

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
      const product = await this.productsService.findOne(id);
      return successResponse(res, 'Product retrieved successfully', product);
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
      const product = await this.productsService.update(
        id,
        updateProductDto,
      );
      return successResponse(res, 'Product updated successfully', product);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() updateProductStatusDto: UpdateProductStatusDto,
    @Res() res: Response
  ) {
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