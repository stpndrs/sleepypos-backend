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
} from '@nestjs/common';
import { SalesService } from './sales.service.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { UpdateSaleDto, UpdateSaleStatusDto } from './dto/update-sale.dto.js';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import type { Response } from 'express';

@Controller('sales')
export class SalesController {
	constructor(private readonly salesService: SalesService) { }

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

	@Get()
	async findAll(
		@Query('search') search = '',
		@Res() res: Response,
	) {
		try {
			const { items, meta } = await this.salesService.findAll(
				search
			);
			return successResponse(res, 'Sales retrieved successfully', items, meta);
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