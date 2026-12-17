import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStockDto } from './dto/create-stock.dto.js';
import { UpdateStockDto } from './dto/update-stock.dto.js';
import { StockEntity } from './entities/stock.entity.js';

const stockSelect = {
  id: true,
  inventoryId: true,
  stock: true,
  datetime: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  inventory: {
    select: {
      id: true,
      productId: true,
      stock: true,
      currentStock: true,
      product: {
        select: {
          id: true,
          code: true,
          name: true,
          unit: true,
        },
      },
    },
  },
} satisfies Prisma.StocksSelect;

@Injectable()
export class StocksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateStockDto): Promise<StockEntity> {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.products.findUnique({
        where: { id: dto.productId },
      });

      if (!product) {
        throw new NotFoundException(
          `Product with id ${dto.productId} not found`,
        );
      }

      let inventory = await tx.inventories.findFirst({
        where: { productId: dto.productId },
        orderBy: { createdAt: 'desc' },
      });

      if (!inventory) {
        inventory = await tx.inventories.create({
          data: {
            productId: dto.productId,
            stock: dto.stock,
            currentStock: dto.stock,
          },
        });
      } else {
        inventory = await tx.inventories.update({
          where: { id: inventory.id },
          data: {
            stock: { increment: dto.stock },
            currentStock: { increment: dto.stock },
          },
        });
      }

      return tx.stocks.create({
        data: {
          inventoryId: inventory.id,
          stock: dto.stock,
          datetime: new Date(dto.datetime),
          notes: dto.notes ?? null,
        },
        select: stockSelect,
      });
    });
  }

  async findAll(
    page = 1,
    limit = 10,
    search?: string,
    startDate?: string,
    endDate?: string,
  ): Promise<{
    items: StockEntity[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const keyword = search?.trim();
    let parsedStart: Date | undefined;
    let parsedEnd: Date | undefined;

    if (startDate) {
      parsedStart = new Date(startDate);
      if (Number.isNaN(parsedStart.getTime())) {
        throw new BadRequestException('Invalid startDate format');
      }
      parsedStart.setHours(0, 0, 0, 0);
    }

    if (endDate) {
      parsedEnd = new Date(endDate);
      if (Number.isNaN(parsedEnd.getTime())) {
        throw new BadRequestException('Invalid endDate format');
      }
      parsedEnd.setHours(23, 59, 59, 999);
    }

    const where: Prisma.StocksWhereInput = {
      ...(keyword && {
        inventory: {
          product: {
            OR: [
              { name: { contains: keyword, mode: 'insensitive' } },
              { code: { contains: keyword, mode: 'insensitive' } },
            ],
          },
        },
      }),
      ...((parsedStart || parsedEnd) && {
        datetime: {
          ...(parsedStart && { gte: parsedStart }),
          ...(parsedEnd && { lte: parsedEnd }),
        },
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.stocks.findMany({
        where,
        select: stockSelect,
        orderBy: [{ datetime: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.stocks.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string): Promise<StockEntity> {
    const stock = await this.prisma.stocks.findUnique({
      where: { id },
      select: stockSelect,
    });

    if (!stock) {
      throw new NotFoundException(`Stock with id ${id} not found`);
    }

    return stock;
  }

  async update(id: string, dto: UpdateStockDto): Promise<StockEntity> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.stocks.findUnique({
        where: { id },
        include: { inventory: true },
      });

      if (!existing) {
        throw new NotFoundException(`Stock with id ${id} not found`);
      }

      const nextStock = dto.stock ?? existing.stock;
      const nextProductId = dto.productId;
      let targetInventoryId = existing.inventoryId;

      if (nextProductId && nextProductId !== existing.inventory.productId) {
        const product = await tx.products.findUnique({
          where: { id: nextProductId },
        });

        if (!product) {
          throw new NotFoundException(
            `Product with id ${nextProductId} not found`,
          );
        }

        if (existing.inventory.currentStock - existing.stock < 0) {
          throw new BadRequestException(
            'Cannot change product because part of this stock has already been used in sales',
          );
        }

        await tx.inventories.update({
          where: { id: existing.inventoryId },
          data: {
            stock: { decrement: existing.stock },
            currentStock: { decrement: existing.stock },
          },
        });

        let targetInventory = await tx.inventories.findFirst({
          where: { productId: nextProductId },
          orderBy: { createdAt: 'desc' },
        });

        if (!targetInventory) {
          targetInventory = await tx.inventories.create({
            data: {
              productId: nextProductId,
              stock: nextStock,
              currentStock: nextStock,
            },
          });
        } else {
          targetInventory = await tx.inventories.update({
            where: { id: targetInventory.id },
            data: {
              stock: { increment: nextStock },
              currentStock: { increment: nextStock },
            },
          });
        }

        targetInventoryId = targetInventory.id;
      } else if (dto.stock !== undefined && dto.stock !== existing.stock) {
        const diff = nextStock - existing.stock;

        if (existing.inventory.currentStock + diff < 0) {
          throw new BadRequestException(
            'Stock cannot be reduced below the quantity already used in sales',
          );
        }

        await tx.inventories.update({
          where: { id: existing.inventoryId },
          data: {
            stock: existing.inventory.stock + diff,
            currentStock: existing.inventory.currentStock + diff,
          },
        });
      }

      return tx.stocks.update({
        where: { id },
        data: {
          inventoryId: targetInventoryId,
          stock: nextStock,
          ...(dto.datetime !== undefined && {
            datetime: new Date(dto.datetime),
          }),
          ...(dto.notes !== undefined && { notes: dto.notes }),
        },
        select: stockSelect,
      });
    });
  }
}