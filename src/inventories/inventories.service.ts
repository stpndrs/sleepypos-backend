import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  InventoryDetailEntity,
  InventoryEntity,
} from './entities/inventory.entity.js';

@Injectable()
export class InventoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    page = 1,
    limit = 10,
    search?: string,
  ): Promise<{
    items: InventoryEntity[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const keyword = search?.trim();
    const where = keyword
      ? {
          product: {
            OR: [
              { name: { contains: keyword, mode: 'insensitive' as const } },
              { code: { contains: keyword, mode: 'insensitive' as const } },
            ],
          },
        }
      : undefined;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.inventories.findMany({
        where,
        select: {
          id: true,
          productId: true,
          stock: true,
          currentStock: true,
          createdAt: true,
          updatedAt: true,
          product: {
            select: {
              name: true,
              code: true,
              unit: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.inventories.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string): Promise<InventoryEntity> {
    const inventory = await this.prisma.inventories.findUnique({
      where: { id },
      select: {
        id: true,
        productId: true,
        stock: true,
        currentStock: true,
        createdAt: true,
        updatedAt: true,
        product: {
          select: {
            name: true,
            code: true,
            unit: true,
          },
        },
      },
    });

    if (!inventory) {
      throw new NotFoundException(`Inventory with id ${id} not found`);
    }

    const [production, sales] = await this.prisma.$transaction([
      this.prisma.stocks.findMany({
        where: { inventoryId: id },
        select: {
          id: true,
          stock: true,
          datetime: true,
          notes: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { datetime: 'desc' },
      }),
      this.prisma.saleDetails.findMany({
        where: {
          productId: inventory.productId,
          sales: { status: 'saleDetails' },
        },
        select: {
          id: true,
          quantity: true,
          createdAt: true,
          updatedAt: true,
          sales: {
            select: {
              id: true,
              code: true,
              notes: true,
              status: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const history: InventoryDetailEntity[] = [
      ...production.map((stock) => ({
        id: stock.id,
        type: 'production' as const,
        qty: stock.stock,
        units: inventory.product.unit,
        date: stock.datetime,
        notes: stock.notes,
        createdAt: stock.createdAt,
        updatedAt: stock.updatedAt,
      })),
      ...sales.map((detail) => ({
        id: detail.id,
        type: 'sale' as const,
        qty: detail.quantity,
        units: inventory.product.unit,
        date: detail.sales.createdAt,
        notes: detail.sales.notes,
        createdAt: detail.createdAt,
        updatedAt: detail.updatedAt,
      })),
    ].sort((a, b) => b.date.getTime() - a.date.getTime());

    return { ...inventory, history };
  }
}
