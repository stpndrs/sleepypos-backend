import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/browser.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) { }

  async create(createProductDto: CreateProductDto) {
    return await this.prisma.products.create({
      data: {
        code: createProductDto.code,
        name: createProductDto.name,
        price: createProductDto.price,
        unit: createProductDto.unit,
        category: createProductDto.category,
        images: createProductDto.images,
        notes: createProductDto.notes,
        isActive: createProductDto.isActive,
      }
    })
  }

  async findAll(
    page = 1,
    limit = 10,
    search?: string,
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
          isActive: true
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
        isActive: true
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
        code: updateProductDto.code,
        name: updateProductDto.name,
        price: updateProductDto.price,
        unit: updateProductDto.unit,
        category: updateProductDto.category,
        images: updateProductDto.images,
        notes: updateProductDto.notes,
        isActive: updateProductDto.isActive,
      }
    })
  }
}
