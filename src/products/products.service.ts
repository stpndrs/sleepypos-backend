import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto, UpdateProductStatusDto } from './dto/update-product.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma, ProductCategories } from '../../generated/prisma/browser.js';
import { basename, join } from 'path';
import { existsSync, unlinkSync } from 'fs';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) { }

  async generateCode(category: ProductCategories): Promise<string> {
    const prefixMap: Record<ProductCategories, string> = {
      makanan: 'F',
      minuman: 'D',
      paket: 'P',
    };

    const prefix = prefixMap[category];

    const lastProduct = await this.prisma.products.findFirst({
      where: {
        code: {
          startsWith: prefix,
        },
      },
      orderBy: {
        code: 'desc',
      },
      select: {
        code: true,
      },
    });

    if (!lastProduct || !lastProduct.code) {
      return `${prefix}001`;
    }

    const lastNumber = parseInt(lastProduct.code.slice(1), 10);
    const nextNumber = lastNumber + 1;

    const formattedNumber = String(nextNumber).padStart(3, '0');

    return `${prefix}${formattedNumber}`;
  }

  async removeProductImage(params: { id: string, filename: string }) {
    const { id, filename } = params;

    if (!id && !filename) {
      throw new BadRequestException('Parameter id atau filename wajib diisi');
    }

    let targetFilePath: string | null = null;
    let updatedProduct = null;

    if (id) {
      const product = await this.prisma.products.findUnique({
        where: { id },
      });

      if (!product) {
        throw new NotFoundException('Produk tidak ditemukan');
      }

      if (product.images) {
        const relativePath = product.images.replace(/^\/+/, '');
        targetFilePath = join(process.cwd(), relativePath);
      }

      updatedProduct = await this.prisma.products.update({
        where: { id },
        data: { images: null },
      });
    }

    if (!targetFilePath && filename) {
      const safeFilename = basename(filename);
      targetFilePath = join(process.cwd(), 'uploads', 'products', safeFilename);
    }

    if (targetFilePath && existsSync(targetFilePath)) {
      await unlinkSync(targetFilePath);
    }

    return updatedProduct;
  }

  async create(createProductDto: CreateProductDto) {
    return await this.prisma.products.create({
      data: {
        code: await this.generateCode(createProductDto.category),
        name: createProductDto.name,
        price: createProductDto.price,
        unit: createProductDto.unit,
        category: createProductDto.category,
        images: createProductDto.images,
        notes: createProductDto.notes,
        isActive: true,
      }
    })
  }

  async findAll(
    page = 1,
    limit = 10,
    search?: string,
    category?: ProductCategories,
    status?: boolean
  ) {
    const keyword = search?.trim()
    const whereOr: Prisma.ProductsWhereInput[] = [];

    if (keyword) {
      whereOr.push({ code: { contains: keyword, mode: 'insensitive' } });
      whereOr.push({ name: { contains: keyword, mode: 'insensitive' } });
    }

    if (status != undefined) {
      whereOr.push({ isActive: status })
    }

    if (category) {
      whereOr.push({ category: category })
    }
    console.log(status, whereOr)

    const where: Prisma.ProductsWhereInput = {
      ...(whereOr.length > 0 && { OR: whereOr }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.products.findMany({
        where,
        select: {
          id: true,
          code: true,
          name: true,
          price: true,
          unit: true,
          category: true,
          images: true,
          notes: true,
          isActive: true,
          inventories: {
            select: {
              stock: true,
              currentStock: true
            },
            orderBy: { createdAt: "desc" }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.products.count({ where })
    ])

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    }
  }

  async findOne(id: string) {
    const product = await this.prisma.products.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        name: true,
        price: true,
        unit: true,
        category: true,
        images: true,
        notes: true,
        isActive: true,
        inventories: {
          select: {
            stock: true,
            currentStock: true
          },
          orderBy: { createdAt: "desc" }
        }
      },
    })

    if (!product) {
      throw new NotFoundException(`Product with id ${id} not found`)
    }

    return product
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    const product = await this.prisma.products.findUnique({ where: { id } })
    if (!product) { throw new NotFoundException(`Product with id ${id} not found`) }

    return await this.prisma.products.update({
      where: { id },
      data: {
        name: updateProductDto.name,
        price: updateProductDto.price,
        unit: updateProductDto.unit,
        category: updateProductDto.category,
        images: updateProductDto.images,
        notes: updateProductDto.notes,
      }
    })
  }
  async updateStatus(id: string, updateProductStatusDto: UpdateProductStatusDto) {
    const product = await this.prisma.products.findUnique({ where: { id } })
    if (!product) { throw new NotFoundException(`Product with id ${id} not found`) }

    return await this.prisma.products.update({
      where: { id },
      data: {
        isActive: updateProductStatusDto.isActive,
      }
    })
  }
}
