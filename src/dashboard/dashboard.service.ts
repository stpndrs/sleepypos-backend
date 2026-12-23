import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { SaleStatus } from '../../generated/prisma/enums.js';
import { Prisma } from '../../generated/prisma/browser.js';

export interface MonthlyChartItem {
	month: string;    
	label: string;      
	totalAmount: number; 
	totalCount: number;  
}

const MONTH_LABELS = [
	'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
	'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

@Injectable()
export class DashboardService {
	constructor(private readonly prisma: PrismaService) {}

	private resolveDateRange(startDate?: string, endDate?: string) {
		const now = new Date();
		const currentYear = now.getFullYear();

		const start = startDate
			? new Date(startDate)
			: new Date(currentYear, 0, 1);
		const end = endDate
			? new Date(endDate)
			: new Date(currentYear, 11, 31);

		if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
			throw new BadRequestException('Invalid startDate or endDate format');
		}

		start.setHours(0, 0, 0, 0);
		end.setHours(23, 59, 59, 999);

		if (start > end) {
			throw new BadRequestException('startDate cannot be greater than endDate');
		}

		return { start, end };
	}

	private initMonthlyBuckets(start: Date, end: Date): Map<string, MonthlyChartItem> {
		const buckets = new Map<string, MonthlyChartItem>();
		const isMultiYear = start.getFullYear() !== end.getFullYear();

		const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
		const lastMonth = new Date(end.getFullYear(), end.getMonth(), 1);

		while (cursor <= lastMonth) {
			const year = cursor.getFullYear();
			const monthIndex = cursor.getMonth();
			const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
			const label = isMultiYear
				? `${MONTH_LABELS[monthIndex]} ${year}`
				: MONTH_LABELS[monthIndex];

			buckets.set(key, {
				month: key,
				label,
				totalAmount: 0,
				totalCount: 0,
			});

			cursor.setMonth(cursor.getMonth() + 1);
		}

		return buckets;
	}

	private getMonthKey(date: Date): string {
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		return `${year}-${month}`;
	}

	async getCharts(startDate?: string, endDate?: string) {
		const { start, end } = this.resolveDateRange(startDate, endDate);

		const [paidSales, purchases] = await this.prisma.$transaction([
			this.prisma.sales.findMany({
				where: {
					status: SaleStatus.paid,
					createdAt: {
						gte: start,
						lte: end,
					},
				},
				select: {
					totalPrice: true,
					createdAt: true,
				},
			}),
			this.prisma.purchases.findMany({
				where: {
					OR: [
						{
							date: {
								gte: start,
								lte: end,
							},
						},
						{
							date: null,
							createdAt: {
								gte: start,
								lte: end,
							},
						},
					],
				},
				select: {
					totalPayyed: true,
					date: true,
					createdAt: true,
				},
			}),
		]);

		const salesBuckets = this.initMonthlyBuckets(start, end);
		for (const sale of paidSales) {
			const key = this.getMonthKey(sale.createdAt);
			const bucket = salesBuckets.get(key);
			if (bucket) {
				bucket.totalAmount += sale.totalPrice;
				bucket.totalCount += 1;
			}
		}

		const purchaseBuckets = this.initMonthlyBuckets(start, end);
		for (const purchase of purchases) {
			const effectiveDate = purchase.date ?? purchase.createdAt;
			const key = this.getMonthKey(effectiveDate);
			const bucket = purchaseBuckets.get(key);
			if (bucket) {
				bucket.totalAmount += purchase.totalPayyed;
				bucket.totalCount += 1;
			}
		}

		return {
			salesChart: Array.from(salesBuckets.values()),
			purchasesChart: Array.from(purchaseBuckets.values()),
		};
	}

	async getRecentTransactions(search?: string, limit = 10) {
		const keyword = search?.trim();
		const whereOr: Prisma.SalesWhereInput[] = [];

		if (keyword) {
			whereOr.push({ code: { contains: keyword, mode: 'insensitive' } });
			whereOr.push({ customerName: { contains: keyword, mode: 'insensitive' } });
		}

		const where: Prisma.SalesWhereInput = {
			...(whereOr.length > 0 && { OR: whereOr }),
		};

		const [items, total] = await this.prisma.$transaction([
			this.prisma.sales.findMany({
				where,
				take: limit,
				orderBy: { createdAt: 'desc' },
				select: {
					id: true,
					code: true,
					customerName: true,
					customerPhone: true,
					totalPrice: true,
					paymentMethod: true,
					discount: true,
					notes: true,
					status: true,
					createdAt: true,
					cashier: {
						select: {
							id: true,
							name: true,
						},
					},
					saleDetails: {
						select: {
							id: true,
							quantity: true,
							unitPrice: true,
							subtotal: true,
							productUnit: true,
							product: {
								select: {
									id: true,
									code: true,
									name: true,
									category: true,
								},
							},
						},
					},
				},
			}),
			this.prisma.sales.count({ where }),
		]);

		return {
			items,
			meta: { total, limit },
		};
	}

	async getOverview(startDate?: string, endDate?: string, search?: string, limit = 10) {
		const [charts, recentTransactions] = await Promise.all([
			this.getCharts(startDate, endDate),
			this.getRecentTransactions(search, limit),
		]);

		return {
			...charts,
			recentTransactions: recentTransactions.items,
			meta: recentTransactions.meta,
		};
	}
}