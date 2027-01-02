import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { Roles } from '../guards/roles.decorator.js';
import { RolesGuard } from '../guards/roles.guard.js';
import { ExportField, exportFile, ExportFormat } from '../utils/export-xlsx.js';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import { CreatePurchaseDto } from './dto/create-purchase.dto.js';
import { UpdatePurchaseDto } from './dto/update-purchase.dto.js';
import { PurchasesService } from './purchases.service.js';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import * as fs from 'fs';

export interface PurchaseExportItem {
  id: string;
  code: string;
  buyerName: string;
  date: string;
  totalPayyed: number;
  paymentProof: string;
  notes: string;
  detailId: string;
  description: string;
  price: number;
  quantity: number;
  units: string;
  subtotal: number;
  productImage: string;
}

function formatDate(value: Date | null): string {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${day}/${month}/${date.getFullYear()}`;
}

@Controller('purchases')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Post('upload-proof')
  @Roles('owner')
  @UseInterceptors(
    FileInterceptor('paymentProof', {
      storage: diskStorage({
        destination: (req, file, callback) => {
          const uploadPath = './uploads/payments/purchases';
          if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
          }
          callback(null, uploadPath);
        },
        filename: (req, file, callback) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          callback(null, `proof-${uniqueSuffix}${ext}`);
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
        fileSize: 2 * 1024 * 1024,
      },
    }),
  )
  uploadPaymentProof(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File bukti pembayaran wajib diunggah!');
    }

    return {
      message: 'Bukti pembayaran berhasil diunggah',
      data: {
        filename: file.filename,
        path: `/uploads/payments/purchases/${file.filename}`,
      },
    };
  }

  @Delete('remove-product-image')
  @Roles('owner')
  async removeProductImage(
    @Query('filename') filename: string,
    @Res() res: Response,
  ) {
    try {
      const result = await this.purchasesService.removeProductImage(filename);
      return successResponse(res, 'Gambar produk berhasil dihapus', result);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Roles('owner')
  @Delete('remove-proof')
  async removePaymentProof(
    @Query('id') id?: string,
    @Query('filename') filename?: string,
    @Res() res?: Response,
  ) {
    try {
      const result = await this.purchasesService.removeProofPayment({
        id,
        filename,
      });
      return successResponse(res!, 'Bukti pembayaran berhasil dihapus', result);
    } catch (error) {
      return handleErrorResponse(res!, error);
    }
  }

  @Post('upload-product-image')
  @Roles('owner')
  @UseInterceptors(
    FileInterceptor('productImage', {
      storage: diskStorage({
        destination: (req, file, callback) => {
          const uploadPath = './uploads/products/purchases';
          if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
          }
          callback(null, uploadPath);
        },
        filename: (req, file, callback) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          callback(null, `product-${uniqueSuffix}${ext}`);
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
        fileSize: 2 * 1024 * 1024,
      },
    }),
  )
  uploadProductImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File gambar produk wajib diunggah!');
    }

    return {
      message: 'Gambar produk berhasil diunggah',
      data: {
        filename: file.filename,
        path: `/uploads/products/purchases/${file.filename}`,
      },
    };
  }

  @Post()
  @Roles('owner')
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

  @Get('transaction-code')
  @Roles('owner')
  async findTransactionCode(@Res() res: Response) {
    try {
      const item = await this.purchasesService.findLastOne();
      return successResponse(
        res,
        'Purchase transaction code retrieved successfully',
        item,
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
    @Query('startDate') startDate = '',
    @Query('endDate') endDate = '',
    @Res() res: Response,
  ) {
    try {
      const currentPage = Math.max(Number(page) || 1, 1);
      const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);

      let parsedStartDate: Date | undefined;
      let parsedEndDate: Date | undefined;

      if (startDate) {
        parsedStartDate = new Date(startDate);
        parsedStartDate.setHours(0, 0, 0, 0);
      }

      if (endDate) {
        parsedEndDate = new Date(endDate);
        parsedEndDate.setHours(23, 59, 59, 999);
      }

      if (
        (parsedStartDate && Number.isNaN(parsedStartDate.getTime())) ||
        (parsedEndDate && Number.isNaN(parsedEndDate.getTime()))
      ) {
        throw new BadRequestException('Invalid startDate or endDate');
      }

      const { items, meta } = await this.purchasesService.findAll(
        currentPage,
        perPage,
        search,
        parsedStartDate,
        parsedEndDate,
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

  @Get('export')
  @Roles('kasir', 'owner')
  async export(
    @Res() res: Response,
    @Query('ids') ids?: string | string[],
    @Query('format') format?: string,
  ) {
    try {
      const validFormats: ExportFormat[] = ['xlsx', 'csv', 'pdf'];
      const selectedFormat: ExportFormat = validFormats.includes(
        format as ExportFormat,
      )
        ? (format as ExportFormat)
        : 'xlsx';

      const idsList = (Array.isArray(ids) ? ids : [ids])
        .flatMap((value) => value?.split(',') ?? [])
        .map((value) => value.trim())
        .filter(Boolean);

      if (idsList.length === 0) {
        throw new BadRequestException('At least one purchase id is required');
      }

      const items = await this.purchasesService.findForExport(idsList);

      const fields: ExportField<PurchaseExportItem>[] = [
        { header: 'ID', key: 'id', width: 40 },
        { header: 'KODE PEMBELIAN', key: 'code', width: 25 },
        { header: 'PEMBELI', key: 'buyerName', width: 25 },
        { header: 'TANGGAL', key: 'date', width: 15 },
        { header: 'TOTAL BAYAR', key: 'totalPayyed', width: 20 },
        { header: 'BUKTI BAYAR', key: 'paymentProof', width: 25 },
        { header: 'CATATAN', key: 'notes', width: 30 },
        { header: 'ID DETAIL', key: 'detailId', width: 40 },
        { header: 'DESKRIPSI', key: 'description', width: 30 },
        { header: 'HARGA SATUAN', key: 'price', width: 20 },
        { header: 'QTY', key: 'quantity', width: 15 },
        { header: 'SATUAN', key: 'units', width: 15 },
        { header: 'SUBTOTAL', key: 'subtotal', width: 20 },
        { header: 'GAMBAR PRODUK', key: 'productImage', width: 30 },
      ];

      const mappedItems: PurchaseExportItem[] = items.flatMap((purchase) => {
        const baseSale = {
          id: purchase.id,
          code: purchase.code,
          buyerName: purchase.buyerName ?? '-',
          date: formatDate(purchase.date),
          totalPayyed: Number(purchase.totalPayyed ?? 0),
          paymentProof: purchase.paymentProof ?? '-',
          notes: purchase.notes ?? '-',
        };

        if (
          !purchase.purchasingDetails ||
          purchase.purchasingDetails.length === 0
        ) {
          return [
            {
              ...baseSale,
              detailId: '-',
              description: '-',
              price: 0,
              quantity: 0,
              units: '-',
              subtotal: 0,
              productImage: '-',
            },
          ];
        }

        return purchase.purchasingDetails.map((detail) => ({
          ...baseSale,
          detailId: detail.id,
          description: detail.description ?? '-',
          price: Number(detail.price ?? 0),
          quantity: Number(detail.quantity ?? 0),
          units: detail.units ?? '-',
          subtotal: Number(detail.subtotal ?? 0),
          productImage: detail.productImage ?? '-',
        }));
      });

      return await exportFile({
        res,
        items: mappedItems,
        fields,
        format: selectedFormat,
        fileName: `laporan_pembelian_${new Date().toISOString().slice(0, 10)}`,
        sheetName: 'Laporan Pembelian',
        title: 'LAPORAN PEMBELIAN',
      });
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get(':id')
  @Roles('kasir', 'owner')
  async findOne(@Param('id') id: string, @Res() res: Response) {
    try {
      const purchase = await this.purchasesService.findOne(id);
      return successResponse(res, 'Purchase retrieved successfully', purchase);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Put(':id')
  @Roles('owner')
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
  @Roles('owner')
  async remove(@Param('id') id: string, @Res() res: Response) {
    try {
      const removed = await this.purchasesService.remove(id);
      return successResponse(res, 'Purchase deleted successfully', removed);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}
