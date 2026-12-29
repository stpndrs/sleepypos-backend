import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	Res,
	HttpStatus,
	Query,
	Put,
	UploadedFile,
	BadRequestException,
	UseInterceptors,
	NotFoundException,
} from '@nestjs/common';
import { SalesService } from './sales.service.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { UpdateSaleDto, UpdateSaleStatusDto } from './dto/update-sale.dto.js';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import type { Response } from 'express';
import * as ExcelJS from 'exceljs';
import { ExportField, exportFile, ExportFormat } from '../utils/export-xlsx.js';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';

export interface SalesItem {
	id: string;
	code: string;
	cashierName: string;
	customerName: string | null;
	customerPhone: string | null;
	productCode: string;
	productName: string;
	productCategory: string | null;
	unitPrice: number;
	quantity: number;
	productUnit: string | null;
	subtotal: number;
	discount: number;
	totalPrice: number;
	paymentMethod: string;
	notes: string | null;
	status: string;
	[key: string]: unknown;
}

@Controller('sales')
export class SalesController {
	constructor(private readonly salesService: SalesService) { }

	@Post('upload-proof')
	@UseInterceptors(
		FileInterceptor('paymentProof', {
			storage: diskStorage({
				destination: (req, file, callback) => {
					const uploadPath = './uploads/payments';
					if (!fs.existsSync(uploadPath)) {
						fs.mkdirSync(uploadPath, { recursive: true });
					}
					callback(null, uploadPath);
				},
				filename: (req, file, callback) => {
					const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
					const ext = extname(file.originalname);
					callback(null, `proof-${uniqueSuffix}${ext}`);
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
				fileSize: 2 * 1024 * 1024,
			},
		}),
	)
	uploadPaymentProof(@UploadedFile() file: Express.Multer.File, @Res() res: Response) {
		if (!file) {
			throw new BadRequestException('File bukti pembayaran wajib diunggah!');
		}

		return successResponse(
			res,
			'Image stored successfully',
			{
				filename: file.filename,
				path: `/uploads/payments/${file.filename}`,
			},
			null,
			HttpStatus.CREATED
		);
	}

	@Delete('remove-proof')
	async removePaymentProof(
		@Query('id') id = '',
		@Query('filename') filename = '',
		@Res() res: Response,
	) {
		try {
			const result = await this.salesService.removeProofPayment({ id, filename });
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

	@Get(':id/proof')
	async getPaymentProof(@Param('id') id: string, @Res() res: Response) {
		try {
			const result = await this.salesService.findOne(id);
			const sale = (result as any)?.items ?? result;

			if (!sale || !sale.proofPayment) {
				throw new NotFoundException('Bukti pembayaran tidak ditemukan');
			}

			const fullPath = join(process.cwd(), sale.proofPayment);
			if (!fs.existsSync(fullPath)) {
				throw new NotFoundException('File gambar tidak ditemukan di server');
			}

			return res.sendFile(fullPath);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Post()
	async create(@Body() createSaleDto: CreateSaleDto, @Res() res: Response) {
		// flow status :
		/**
		 * Jika menekan tombol draft (disampingnya place order) maka status menjadi draft. jika place order maka menjadi paid 
		 * Jika masih draft, maka masih bisa mengakses status di cancel 
		 */
		try {
			const sale = await this.salesService.create(createSaleDto);
			return successResponse(
				res,
				'Sale created successfully',
				sale,
				null,
				HttpStatus.CREATED,
			);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Get('transaction-code')
	async findTransactionCode(@Res() res: Response) {
		try {
			const item = await this.salesService.findLastOne()
			return successResponse(res, 'Sales retrieved successfully', item);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Get()
	async findAll(
		@Query('search') search = '',
		@Query('startDate') startDate = '',
		@Query('endDate') endDate = '',
		@Query('status') status = '',
		@Res() res: Response,
	) {
		try {
			const { items, meta } = await this.salesService.findAll(
				search,
				startDate,
				endDate,
				status
			);
			return successResponse(res, 'Sales retrieved successfully', items, meta);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Get('reports')
	async report(
		@Res() res: Response,
		@Query('search') search?: string,
		@Query('startDate') startDate?: Date,
		@Query('endDate') endDate?: Date,
	) {
		try {
			const { items, meta } = await this.salesService.findAll(
				search,
				startDate,
				endDate
			);
			return successResponse(res, 'Sales retrieved successfully', items, meta);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Get('reports/export')
	async export(
		@Res() res: Response,
		@Query('search') search?: string,
		@Query('startDate') startDate?: string,
		@Query('endDate') endDate?: string,
		@Query('format') format?: string,
	) {
		try {
			const validFormats: ExportFormat[] = ["xlsx", "csv", "pdf"];
			const selectedFormat: ExportFormat = validFormats.includes(format as ExportFormat)
				? (format as ExportFormat)
				: "xlsx";
			let parsedStartDate: Date | undefined;
			let parsedEndDate: Date | undefined;

			if (startDate) {
				parsedStartDate = new Date(startDate as string);
				parsedStartDate.setHours(0, 0, 0, 0);
			}

			if (endDate) {
				parsedEndDate = new Date(endDate as string);
				parsedEndDate.setHours(23, 59, 59, 999);
			}

			const { items, meta } = await this.salesService.findAll(
				search as string,
				parsedStartDate as Date,
				parsedEndDate as Date
			);

			const fields: ExportField<SalesItem>[] = [
				{
					header: "ID",
					key: "id",
					width: 40,
				},
				{
					header: "KODE TRANSAKSI",
					key: "code",
					width: 25,
				},
				{
					header: "NAMA KASIR",
					key: "cashierName",
					width: 25,
				},
				{
					header: "NAMA PELANGGAN",
					key: "customerName",
					width: 25,
				},
				{
					header: "NOMOR TELEPON PELANGGAN",
					key: "customerPhone",
					width: 25,
				},
				{
					header: "KODE PRODUK",
					key: "productCode",
					width: 20,
				},
				{
					header: "NAMA PRODUK",
					key: "productName",
					width: 30,
				},
				{
					header: "KATEGORI PRODUK",
					key: "productCategory",
					width: 20,
				},
				{
					header: "HARGA SATUAN",
					key: "unitPrice",
					width: 20,
				},
				{
					header: "QTY",
					key: "quantity",
					width: 15,
				},
				{
					header: "SATUAN",
					key: "productUnit",
					width: 15,
				},
				{
					header: "SUBTOTAL",
					key: "subtotal",
					width: 20,
				},
				{
					header: "DISKON",
					key: "discount",
					width: 20,
				},
				{
					header: "TOTAL HARGA",
					key: "totalPrice",
					width: 20,
				},
				{
					header: "METODE PEMBAYARAN",
					key: "paymentMethod",
					width: 25,
				},
				{
					header: "CATATAN",
					key: "notes",
					width: 30,
				},
				{
					header: "STATUS",
					key: "status",
					width: 20,
				},
			];

			const mappedItems: SalesItem[] = items.flatMap((element) => {
				const baseSale = {
					id: element.id,
					code: element.code,
					cashierName: element.cashier?.name ?? "-",
					customerName: element.customerName ?? "-",
					customerPhone: element.customerPhone ?? "-",
					discount: Number(element.discount ?? 0),
					totalPrice: Number(element.totalPrice ?? 0),
					paymentMethod: element.paymentMethod,
					notes: element.notes ?? "-",
					status: element.status,
				};

				if (!element.saleDetails || element.saleDetails.length === 0) {
					return [
						{
							...baseSale,
							productCode: "-",
							productName: "-",
							productCategory: "-",
							unitPrice: 0,
							quantity: 0,
							productUnit: "-",
							subtotal: 0,
						},
					];
				}

				return element.saleDetails.map((detail) => ({
					...baseSale,
					productCode: detail.product?.code ?? "-",
					productName: detail.product?.name ?? "-",
					productCategory: detail.product?.category ?? "-",
					unitPrice: Number(detail.unitPrice ?? 0),
					quantity: Number(detail.quantity ?? 0),
					productUnit: detail.productUnit ?? detail.product?.unit ?? "-",
					subtotal: Number(detail.subtotal ?? 0),
				}));
			});

			return await exportFile({
				res,
				items: mappedItems,
				fields,
				format: selectedFormat,
				fileName: `laporan_penjualan_${new Date()}`,
				sheetName: "Laporan Penjualan",
			});
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Get(':id')
	async findOne(@Param('id') id: string, @Res() res: Response) {
		try {
			const sale = await this.salesService.findOne(id);
			return successResponse(res, 'Sale retrieved successfully', sale);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Put(':id')
	async update(
		@Param('id') id: string,
		@Body() updateSaleDto: UpdateSaleDto,
		@Res() res: Response,
	) {
		// flow status :
		/**
		 * Jika menekan tombol draft (disampingnya place order) maka status menjadi draft. jika place order maka menjadi paid 
		 * Jika masih draft, maka masih bisa mengakses status di cancel 
		 */
		try {
			const sale = await this.salesService.update(id, updateSaleDto);
			return successResponse(res, 'Sale updated successfully', sale);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Patch(':id/cancel')
	async cancel(
		@Param('id') id: string,
		@Body() updateSaleStatusDto: UpdateSaleStatusDto,
		@Res() res: Response,
	) {
		// flow status :
		/**
		 * Jika menekan tombol draft (disampingnya place order) maka status menjadi draft. jika place order maka menjadi paid 
		 * Jika masih draft, maka masih bisa mengakses status di cancel 
		 */
		try {
			const sale = await this.salesService.update(id, updateSaleStatusDto);
			return successResponse(res, 'Sale updated successfully', sale);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}
}