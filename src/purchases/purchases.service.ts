import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePurchaseDto } from './dto/create-purchase.dto.js';
import { UpdatePurchaseDto } from './dto/update-purchase.dto.js';
import { PurchaseEntity } from './entities/purchase.entity.js';
import { basename, join } from 'path';
import * as fs from 'fs';

@Injectable()
export class PurchasesService {
  constructor(private readonly prisma: PrismaService) {}

  async updateProofPayment(id: string, filePath: string) {
    const existingPurchase = await this.prisma.purchases.findUnique({
      where: { id },
    });

    if (!existingPurchase) {
      throw new NotFoundException(`Pembelian dengan ID ${id} tidak ditemukan`);
    }

    if (existingPurchase.paymentProof) {
      const oldFilePath = join(
        process.cwd(),
        existingPurchase.paymentProof.replace(/^\/+/, ''),
      );
      if (fs.existsSync(oldFilePath)) {
        fs.unlinkSync(oldFilePath);
      }
    }

    return await this.prisma.purchases.update({
      where: { id },
      data: {
        paymentProof: filePath,
      },
    });
  }

  async removeProofPayment(params: { id?: string; filename?: string }) {
    const { id, filename } = params;

    if (!id && !filename) {
      throw new BadRequestException('Parameter id atau filename wajib diisi');
    }

    let targetFilePath: string | null = null;
    let updatedPurchase = null;

    if (id) {
      const purchase = await this.prisma.purchases.findUnique({
        where: { id },
      });

      if (!purchase) {
        throw new NotFoundException(`Pembelian dengan ID ${id} tidak ditemukan`);
      }

      if (purchase.paymentProof) {
        const relativePath = purchase.paymentProof.replace(/^\/+/, '');
        targetFilePath = join(process.cwd(), relativePath);
      }

      updatedPurchase = await this.prisma.purchases.update({
        where: { id },
        data: {
          paymentProof: null,
        },
      });
    }

    if (!targetFilePath && filename) {
      const safeFilename = basename(filename);
      targetFilePath = join(
        process.cwd(),
        'uploads',
        'payments',
        'purchases',
        safeFilename,
      );
    }

    if (targetFilePath && fs.existsSync(targetFilePath)) {
      fs.unlinkSync(targetFilePath);
    }

    return updatedPurchase;
  }

  async removeProductImage(filename: string) {
    if (!filename) {
      throw new BadRequestException('Parameter filename wajib diisi');
    }

    const safeFilename = basename(filename);
    const filePath = join(
      process.cwd(),
      'uploads',
      'products',
      'purchases',
      safeFilename,
    );

    if (!fs.existsSync(filePath)) {
      throw new NotFoundException(`Gambar ${safeFilename} tidak ditemukan`);
    }

    fs.unlinkSync(filePath);

    return { filename: safeFilename };
  }

  async create(dto: CreatePurchaseDto): Promise<PurchaseEntity> {
    return this.prisma.purchases.create({
      data: {
        code: dto.code,
        buyerName: dto.buyerName,
        totalPayyed: dto.totalPayyed,
        paymentProof: dto.paymentProof,
        date: dto.date ? new Date(dto.date) : null,
        notes: dto.notes,
        purchasingDetails: { create: dto.purchasingDetails },
      },
      include: { purchasingDetails: true },
    });
  }

  async findAll(
    page = 1,
    limit = 10,
    search?: string,
  ): Promise<{
    items: PurchaseEntity[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const keyword = search?.trim();
    const where = keyword
      ? {
          OR: [
            { code: { contains: keyword, mode: 'insensitive' as const } },
            { buyerName: { contains: keyword, mode: 'insensitive' as const } },
          ],
        }
      : undefined;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.purchases.findMany({
        where,
        select: {
          id: true,
          code: true,
          buyerName: true,
          totalPayyed: true,
          paymentProof: true,
          date: true,
          notes: true,
          createdAt: true,
          updatedAt: true,
          // purchasingDetails: {
          //   select: {
          //     id: true,
          //     purchasingId: true,
          //     price: true,
          //     quantity: true,
          //     units: true,
          //     subtotal: true,
          //     productImage: true,
          //     createdAt: true,
          //     updatedAt: true,
          //   },
          // },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.purchases.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findForExport(
    search?: string,
    startDate?: Date | string,
    endDate?: Date | string,
  ) {
    const keyword = search?.trim();

    return this.prisma.purchases.findMany({
      where: {
        ...(keyword
          ? {
              OR: [
                {
                  code: {
                    contains: keyword,
                    mode: 'insensitive' as const,
                  },
                },
                {
                  buyerName: {
                    contains: keyword,
                    mode: 'insensitive' as const,
                  },
                },
              ],
            }
          : {}),
        ...((startDate || endDate) && {
          date: {
            ...(startDate && { gte: new Date(startDate).toISOString() }),
            ...(endDate && { lte: new Date(endDate).toISOString() }),
          },
        }),
      },
      select: {
        id: true,
        code: true,
        buyerName: true,
        totalPayyed: true,
        paymentProof: true,
        date: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        purchasingDetails: {
          select: {
            id: true,
            description: true,
            price: true,
            quantity: true,
            units: true,
            subtotal: true,
            productImage: true,
          },
        },
      },
      orderBy: { date: 'desc' },
    });
  }

  async findOne(id: string): Promise<PurchaseEntity> {
    const purchase = await this.prisma.purchases.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        buyerName: true,
        totalPayyed: true,
        paymentProof: true,
        date: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        purchasingDetails: {
          select: {
            id: true,
            purchasingId: true,
            description: true,
            price: true,
            quantity: true,
            units: true,
            subtotal: true,
            productImage: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!purchase) {
      throw new NotFoundException(`Purchase with id ${id} not found`);
    }

    return purchase;
  }

  async findLastOne() {
		const lastPurchase = await this.prisma.purchases.findFirst({
			orderBy: {
				createdAt: 'desc',
			},
			select: {
				code: true,
			},
		});

		const prefix = 'PR-';
		let nextNumber = 1;

		if (lastPurchase && lastPurchase.code) {
			const numericPart = lastPurchase.code.replace(/\D/g, '');
			if (numericPart) {
				nextNumber = parseInt(numericPart, 10) + 1;
			}
		}

		const formattedNumber = String(nextNumber).padStart(3, '0');
		const nextCode = `${prefix}${formattedNumber}`;

		return {
			lastCode: lastPurchase?.code || null,
			nextCode,
		};
	}

  async update(id: string, dto: UpdatePurchaseDto): Promise<PurchaseEntity> {
    await this.findOne(id);

    return this.prisma.$transaction(async (tx) => {
      await tx.purchases.update({
        where: { id },
        data: {
          code: dto.code,
          buyerName: dto.buyerName ?? null,
          totalPayyed: dto.totalPayyed,
          paymentProof: dto.paymentProof ?? null,
          notes: dto.notes ?? null,
          date: dto.date ? new Date(dto.date) : null,
        },
      });

      const existing = await tx.purchasingDetails.findMany({
        where: { purchasingId: id },
        select: { id: true },
      });
      const existingIds = new Set(existing.map((detail) => detail.id));

      const incomingIds = dto.purchasingDetails
        .map((detail) => detail.id)
        .filter((detailId): detailId is string => !!detailId);

      const duplicateIds = incomingIds.filter(
        (detailId, index) => incomingIds.indexOf(detailId) !== index,
      );
      if (duplicateIds.length) {
        throw new BadRequestException(
          `Duplicate purchasing detail id(s): ${[...new Set(duplicateIds)].join(', ')}`,
        );
      }

      const unknownIds = incomingIds.filter(
        (detailId) => !existingIds.has(detailId),
      );
      if (unknownIds.length) {
        throw new BadRequestException(
          `Unknown purchasing detail id(s): ${unknownIds.join(', ')}`,
        );
      }

      const keepIds = new Set(incomingIds);
      const toDelete = [...existingIds].filter(
        (detailId) => !keepIds.has(detailId),
      );
      if (toDelete.length) {
        await tx.purchasingDetails.deleteMany({
          where: { id: { in: toDelete }, purchasingId: id },
        });
      }

      for (const detail of dto.purchasingDetails) {
        const data = {
          description: detail.description,
          price: detail.price,
          quantity: detail.quantity,
          units: detail.units,
          subtotal: detail.subtotal,
          productImage: detail.productImage ?? null,
        };

        if (detail.id) {
          await tx.purchasingDetails.update({
            where: { id: detail.id },
            data,
          });
        } else {
          await tx.purchasingDetails.create({
            data: { ...data, purchasingId: id },
          });
        }
      }

      return tx.purchases.findUniqueOrThrow({
        where: { id },
        include: { purchasingDetails: true },
      });
    });
  }

  async remove(id: string): Promise<{ id: string }> {
    await this.findOne(id);

    await this.prisma.$transaction([
      this.prisma.purchasingDetails.deleteMany({ where: { purchasingId: id } }),
      this.prisma.purchases.delete({ where: { id } }),
    ]);

    return { id };
  }
}
