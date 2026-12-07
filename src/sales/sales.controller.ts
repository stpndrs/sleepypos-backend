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
} from '@nestjs/common';
import { SalesService } from './sales.service.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { UpdateSaleDto } from './dto/update-sale.dto.js';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import type { Response } from 'express';

@Controller('sales')
export class SalesController {
	constructor(private readonly salesService: SalesService) { }

	@Post()
	async create(@Body() createSaleDto: CreateSaleDto, @Res() res: Response) {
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
		@Query('page') page = '1',
		@Query('limit') limit = '10',
		@Query('search') search = '',
		@Res() res: Response,
	) {
		try {
			const currentPage = Math.max(Number(page) || 1, 1);
			const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);
			const { items, meta } = await this.salesService.findAll(
				currentPage,
				perPage,
				search,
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

	@Patch(':id')
	async update(
		@Param('id') id: string,
		@Body() updateSaleDto: UpdateSaleDto,
		@Res() res: Response,
	) {
		try {
			const sale = await this.salesService.update(id, updateSaleDto);
			return successResponse(res, 'Sale updated successfully', sale);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Delete(':id')
	async remove(@Param('id') id: string, @Res() res: Response) {
		try {
			const removed = await this.salesService.remove(id);
			return successResponse(res, 'Sale deleted successfully', removed);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}
}