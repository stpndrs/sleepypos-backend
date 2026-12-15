import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { DashboardService } from './dashboard.service.js';
import { handleErrorResponse, successResponse } from '../utils/response.js';

@Controller('dashboard')
export class DashboardController {
	constructor(private readonly dashboardService: DashboardService) {}
	@Get()
	async getOverview(
		@Res() res: Response,
		@Query('startDate') startDate?: string,
		@Query('endDate') endDate?: string,
		@Query('search') search?: string,
		@Query('limit') limit?: string,
	) {
		try {
			const parsedLimit = limit ? Math.max(1, Number(limit) || 10) : 10;
			const data = await this.dashboardService.getOverview(
				startDate,
				endDate,
				search,
				parsedLimit,
			);
			return successResponse(
				res,
				'Dashboard data retrieved successfully',
				data,
			);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Get('charts')
	async getCharts(
		@Res() res: Response,
		@Query('startDate') startDate?: string,
		@Query('endDate') endDate?: string,
	) {
		try {
			const data = await this.dashboardService.getCharts(startDate, endDate);
			return successResponse(
				res,
				'Dashboard charts retrieved successfully',
				data,
			);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}

	@Get('recent-transactions')
	async getRecentTransactions(
		@Res() res: Response,
		@Query('search') search?: string,
		@Query('limit') limit?: string,
	) {
		try {
			const parsedLimit = limit ? Math.max(1, Number(limit) || 10) : 10;
			const { items, meta } = await this.dashboardService.getRecentTransactions(
				search,
				parsedLimit,
			);
			return successResponse(
				res,
				'Recent transactions retrieved successfully',
				items,
				meta,
			);
		} catch (error) {
			return handleErrorResponse(res, error);
		}
	}
}