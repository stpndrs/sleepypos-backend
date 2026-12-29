import {
	BadRequestException,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from '@nestjs/common';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { UpdateSaleDto } from './dto/update-sale.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SaleStatus } from '../../generated/prisma/enums.js';
import { Prisma } from '../../generated/prisma/browser.js';
import { basename, join } from 'path';
import * as fs from 'fs';

@Injectable()
export class SalesService {
	constructor(private readonly prisma: PrismaService) { }

	// Tambahkan method ini di dalam class SalesService
	async updateProofPayment(id: string, filePath: string) {
		const existingSale = await this.prisma.sales.findUnique({
			where: { id },
		});

		if (!existingSale) {
			throw new NotFoundException(`Transaksi dengan ID ${id} tidak ditemukan`);
		}

		// Hapus file lama jika transaksi sudah memiliki proofPayment sebelumnya
		if (existingSale.proofPayment) {
			const oldFilePath = join(process.cwd(), existingSale.proofPayment);
			if (fs.existsSync(oldFilePath)) {
				fs.unlinkSync(oldFilePath);
			}
		}

		return await this.prisma.sales.update({
			where: { id },
			data: {
				proofPayment: filePath,
			},
		});
	}

	async removeProofPayment(params: { id?: string; filename?: string }) {
		const { id, filename } = params;

		if (!id && !filename) {
			throw new BadRequestException('Parameter id atau filename wajib diisi');
		}

		let targetFilePath: string | null = null;
		let updatedSale = null;

		if (id) {
			const sale = await this.prisma.sales.findUnique({
				where: { id },
			});

			if (!sale) {
				throw new NotFoundException(`Transaksi dengan ID ${id} tidak ditemukan`);
			}

			if (sale.proofPayment) {
				const relativePath = sale.proofPayment.replace(/^\/+/, '');
				targetFilePath = join(process.cwd(), relativePath);
			}

			updatedSale = await this.prisma.sales.update({
				where: { id },
				data: {
					proofPayment: null,
				},
			});
		}

		if (!targetFilePath && filename) {
			const safeFilename = basename(filename);
			targetFilePath = join(process.cwd(), 'uploads', 'payments', safeFilename);
		}

		if (targetFilePath && fs.existsSync(targetFilePath)) {
			fs.unlinkSync(targetFilePath);
		}

		return updatedSale;
	}

	async create(dto: CreateSaleDto) {
		return await this.prisma.$transaction(async (tx) => {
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
					if (item.quantity > inventory.currentStock) {
						throw new BadRequestException(`The ${product?.name} stock is less then ${item.quantity}`)
					}
					// jika cukup maka update inventory dan kurangi stok
					await tx.inventories.update({
						where: { id: inventory.id },
						data: {
							currentStock: inventory.currentStock - item.quantity
						}
					})
				}
			}

			return tx.sales.create({
				data: {
					cashierId: 'd358643c-bd07-4f53-8b84-340d3d10bee8', // Ganti dengan ID kasir dari auth/DTO jika sudah tersedia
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

	async findAll(search?: string, startDate?: Date | string,
		endDate?: Date | string, status?: string) {
		const keyword = search?.trim();
		const saleStatus = status?.trim();
		const whereOr: Prisma.SalesWhereInput[] = [];

		if (keyword) {
			whereOr.push({ code: { contains: keyword, mode: 'insensitive' } });
			whereOr.push({ customerName: { contains: keyword, mode: 'insensitive' } });
		}

		if (saleStatus) {
			whereOr.push({ status: { equals: saleStatus as SaleStatus } })
		}

		const where: Prisma.SalesWhereInput = {
			...(whereOr.length > 0 && { OR: whereOr }),
			...((startDate || endDate) && {
				createdAt: {
					...(startDate && { gte: new Date(startDate).toISOString() }),
					...(endDate && { lte: new Date(endDate).toISOString() }),
				},
			}),
		};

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
					saleDetails: {
						select: {
							id: true,
							product: {
								select: {
									id: true,
									code: true,
									name: true,
									price: true,
									unit: true,
									category: true
								}
							},
							unitPrice: true,
							quantity: true,
							productUnit: true,
							subtotal: true,
						}
					},
				},
			}),
			this.prisma.sales.count({ where }),
		]);

		return {
			items,
			meta: { total },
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
				saleDetails: {
					select: {
						id: true,
						product: {
							select: {
								id: true,
								code: true,
								name: true,
								price: true,
								unit: true,
								category: true
							}
						},
						unitPrice: true,
						quantity: true,
						productUnit: true,
						subtotal: true,
					}
				},
				createdAt: true,
				updatedAt: true,
			},
		});

		if (!sale) {
			throw new NotFoundException(`Sale with id ${id} not found`);
		}

		return sale;
	}

	async findLastOne() {
		const lastSale = await this.prisma.sales.findFirst({
			orderBy: {
				createdAt: 'desc',
			},
			select: {
				code: true,
			},
		});

		const prefix = 'PY-';
		let nextNumber = 1;

		if (lastSale && lastSale.code) {
			const numericPart = lastSale.code.replace(/\D/g, '');
			if (numericPart) {
				nextNumber = parseInt(numericPart, 10) + 1;
			}
		}

		const formattedNumber = String(nextNumber).padStart(3, '0');
		const nextCode = `${prefix}${formattedNumber}`;

		return {
			lastCode: lastSale?.code || null,
			nextCode,
		};
	}

	async update(id: string, dto: UpdateSaleDto) {
		const sale = await this.prisma.sales.findUnique({ where: { id } });
		if (!sale) throw new NotFoundException(`Sale with id ${id} not found`)
		if (sale.status != 'draft' && dto.status === 'cancel') throw new ForbiddenException('This sale can not be canceled, because the status is not on draft')
		else if (sale.status != 'draft') throw new ForbiddenException(`Sale with id ${id} is not on draft`)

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
					const product = await tx.products.findUnique({
						where: { id: detail.productId },
					});
					if (!product) {
						throw new NotFoundException(`Product with id ${detail.productId} not found`);
					}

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

					// pengecekan pengurangan stok
					if (dto?.status?.match(SaleStatus.paid)) {
						const inventory = await tx.inventories.findFirst({
							where: { productId: detail.productId },
							orderBy: { createdAt: "desc" }
						})

						if (!inventory) {
							throw new NotFoundException(`Inventory with id ${detail.productId} not found`);
						}

						// validasi stok cukup
						if (detail.quantity > inventory.currentStock) {
							throw new BadRequestException(`The ${product?.name} stock is less then ${detail.quantity}`)
						}
						// jika cukup maka update inventory dan kurangi stok
						await tx.inventories.update({
							where: { id: inventory.id },
							data: {
								currentStock: inventory.currentStock - detail.quantity
							}
						})
					}
				}
			}

			return tx.sales.findUniqueOrThrow({
				where: { id },
				include: { saleDetails: true },
			});
		});
	}
}