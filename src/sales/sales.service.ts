import {
	BadRequestException,
	Injectable,
	NotFoundException,
} from '@nestjs/common';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { UpdateSaleDto } from './dto/update-sale.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SaleStatus } from '../../generated/prisma/enums.js';
import { SaleDetails } from './entities/sale.entity.js';

@Injectable()
export class SalesService {
	constructor(private readonly prisma: PrismaService) { }

	async create(dto: CreateSaleDto) {

		const result = await this.prisma.$transaction(async (tx) => {
			// jika status paid, maka stok dikurangi
			if (dto.status.match(SaleStatus.paid)) {
				for (const item of dto.saleDetails) {
					const product = await tx.products.findUnique({
						where: { id: item.productId },
					});
					const inventory = await tx.inventories.findFirst({
						where: { productId: item.productId },
						orderBy: { createdAt: "desc" }
					})

					if (!inventory) {
						throw new NotFoundException(`Inventory with id ${item.productId} not found`);
					}

					// validasi stok cukup
					if (item.quantity <= inventory.currentStock) {
						// jika cukup maka update inventory dan kurangi stok
						await tx.inventories.update({
							where: { id: inventory.id },
							data: {
								currentStock: inventory.currentStock - item.quantity
							}
						})
					}
				}
			}

			tx.sales.create({
				data: {
					cashierId: 'aaa', // Ganti dengan ID kasir dari auth/DTO jika sudah tersedia
					code: dto.code,
					customerName: dto.customerName ?? null,
					customerPhone: dto.customerPhone ?? null,
					totalPrice: dto.totalPrice,
					paymentMethod: dto.paymentMethod,
					proofPayment: dto.proofPayment ?? null,
					discount: dto.discount ?? null,
					notes: dto.notes ?? null,
					status: dto.status,
					saleDetails: {
						create: dto.saleDetails.map((detail) => ({
							productId: detail.productId,
							unitPrice: detail.unitPrice,
							quantity: detail.quantity,
							productUnit: detail.productUnit,
							subtotal: detail.subtotal,
						})),
					},
				},
				include: { saleDetails: true },
			})

		})



	}

	async findAll(page = 1, limit = 10, search?: string) {
		const keyword = search?.trim();
		const where = keyword
			? {
				OR: [
					{ code: { contains: keyword, mode: 'insensitive' as const } },
					{
						customerName: {
							contains: keyword,
							mode: 'insensitive' as const,
						},
					},
				],
			}
			: undefined;

		const [items, total] = await this.prisma.$transaction([
			this.prisma.sales.findMany({
				where,
				select: {
					id: true,
					cashier: {
						select: {
							id: true,
							name: true,
						},
					},
					code: true,
					customerName: true,
					customerPhone: true,
					totalPrice: true,
					proofPayment: true,
					paymentMethod: true,
					discount: true,
					notes: true,
					status: true,
					createdAt: true,
					updatedAt: true,
				},
				orderBy: { createdAt: 'desc' },
				skip: (page - 1) * limit,
				take: limit,
			}),
			this.prisma.sales.count({ where }),
		]);

		return {
			items,
			meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
		};
	}

	async findOne(id: string) {
		const sale = await this.prisma.sales.findUnique({
			where: { id },
			select: {
				id: true,
				cashier: {
					select: {
						id: true,
						name: true,
					},
				},
				code: true,
				customerName: true,
				customerPhone: true,
				totalPrice: true,
				proofPayment: true,
				paymentMethod: true,
				discount: true,
				notes: true,
				status: true,
				saleDetails: true,
				createdAt: true,
				updatedAt: true,
			},
		});

		if (!sale) {
			throw new NotFoundException(`Sale with id ${id} not found`);
		}

		return sale;
	}

	async update(id: string, dto: UpdateSaleDto) {
		await this.findOne(id);

		return this.prisma.$transaction(async (tx) => {
			await tx.sales.update({
				where: { id },
				data: {
					code: dto.code,
					customerName: dto.customerName ?? null,
					customerPhone: dto.customerPhone ?? null,
					totalPrice: dto.totalPrice,
					paymentMethod: dto.paymentMethod,
					proofPayment: dto.proofPayment ?? null,
					discount: dto.discount ?? null,
					notes: dto.notes ?? null,
					status: dto.status,
				},
			});

			if (dto.saleDetails) {
				const existing = await tx.saleDetails.findMany({
					where: { saleId: id },
					select: { id: true },
				});
				const existingIds = new Set(existing.map((detail) => detail.id));

				const incomingIds = dto.saleDetails
					.map((detail) => detail.id)
					.filter((detailId): detailId is string => !!detailId);

				const duplicateIds = incomingIds.filter(
					(detailId, index) => incomingIds.indexOf(detailId) !== index,
				);
				if (duplicateIds.length) {
					throw new BadRequestException(
						`Duplicate sale detail id(s): ${[...new Set(duplicateIds)].join(', ')}`,
					);
				}

				const unknownIds = incomingIds.filter(
					(detailId) => !existingIds.has(detailId),
				);
				if (unknownIds.length) {
					throw new BadRequestException(
						`Unknown sale detail id(s): ${unknownIds.join(', ')}`,
					);
				}

				const keepIds = new Set(incomingIds);
				const toDelete = [...existingIds].filter(
					(detailId) => !keepIds.has(detailId),
				);
				if (toDelete.length) {
					await tx.saleDetails.deleteMany({
						where: { id: { in: toDelete }, saleId: id },
					});
				}

				for (const detail of dto.saleDetails) {
					const data = {
						productId: detail.productId,
						unitPrice: detail.unitPrice,
						quantity: detail.quantity,
						productUnit: detail.productUnit,
						subtotal: detail.subtotal,
					};

					if (detail.id) {
						await tx.saleDetails.update({
							where: { id: detail.id },
							data,
						});
					} else {
						await tx.saleDetails.create({
							data: { ...data, saleId: id },
						});
					}
				}
			}

			return tx.sales.findUniqueOrThrow({
				where: { id },
				include: { saleDetails: true },
			});
		});
	}

	async remove(id: string): Promise<{ id: string }> {
		await this.findOne(id);

		await this.prisma.$transaction([
			this.prisma.saleDetails.deleteMany({ where: { saleId: id } }),
			this.prisma.sales.delete({ where: { id } }),
		]);

		return { id };
	}
}