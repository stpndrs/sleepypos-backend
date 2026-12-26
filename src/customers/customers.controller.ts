import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { existsSync, mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import { CustomersService } from './customers.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { Roles } from '../guards/roles.decorator.js';
import { RolesGuard } from '../guards/roles.guard.js';

@Controller('customers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post('upload-image')
  @Roles('kasir')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: diskStorage({
        destination: (req, file, callback) => {
          const uploadPath = './uploads/customers';
          if (!existsSync(uploadPath)) {
            mkdirSync(uploadPath, { recursive: true });
          }
          callback(null, uploadPath);
        },
        filename: (req, file, callback) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          callback(null, `customer-${uniqueSuffix}${ext}`);
        },
      }),
      fileFilter: (req, file, callback) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return callback(
            new BadRequestException(
              'Hanya file gambar (JPG, JPEG, PNG, WEBP) yang diperbolehkan!',
            ),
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
  uploadCustomerImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File foto pelanggan wajib diunggah!');
    }

    return {
      message: 'Foto pelanggan berhasil diunggah',
      data: {
        filename: file.filename,
        path: `/uploads/customers/${file.filename}`,
      },
    };
  }

  @Delete('remove-image')
  @Roles('kasir')
  async removeCustomerImage(
    @Query('id') id = '',
    @Query('filename') filename = '',
    @Res() res: Response,
  ) {
    try {
      const result = await this.customersService.removeCustomerImage({
        id,
        filename,
      });

      return res.status(HttpStatus.OK).json({
        message: 'Foto pelanggan berhasil dihapus',
        data: result,
      });
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Post()
  @Roles('kasir')
  async create(
    @Body() createCustomerDto: CreateCustomerDto,
    @Res() res: Response,
  ) {
    try {
      const customer = await this.customersService.create(createCustomerDto);
      return successResponse(
        res,
        'Customer created successfully',
        customer,
        null,
        HttpStatus.CREATED,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get()
  @Roles('kasir','owner')
  async findAll(
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('search') search = '',
    @Res() res: Response,
  ) {
    try {
      const currentPage = Math.max(Number(page) || 1, 1);
      const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);
      const { items, meta } = await this.customersService.findAll(
        currentPage,
        perPage,
        search,
      );
      return successResponse(
        res,
        'Customers retrieved successfully',
        items,
        meta,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get(':id')
  @Roles('kasir','owner')
  async findOne(@Param('id') id: string, @Res() res: Response) {
    try {
      const customer = await this.customersService.findOne(id);
      return successResponse(
        res,
        'Customer retrieved successfully',
        customer,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Put(':id')
  @Roles('kasir')
  async update(
    @Param('id') id: string,
    @Body() updateCustomerDto: UpdateCustomerDto,
    @Res() res: Response,
  ) {
    try {
      const customer = await this.customersService.update(
        id,
        updateCustomerDto,
      );
      return successResponse(res, 'Customer updated successfully', customer);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Delete(':id')
  @Roles('kasir')
  async remove(@Param('id') id: string, @Res() res: Response) {
    try {
      const customer = await this.customersService.remove(id);
      return successResponse(res, 'Customer deleted successfully', customer);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}