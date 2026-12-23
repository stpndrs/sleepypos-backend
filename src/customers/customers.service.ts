import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { existsSync, unlinkSync } from 'fs';
import { basename, join } from 'path';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';
import { Customer } from './entities/customer.entity.js';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async removeCustomerImage(params: { id: string; filename: string }) {
    const { id, filename } = params;

    if (!id && !filename) {
      throw new BadRequestException('Parameter id atau filename wajib diisi');
    }

    let targetFilePath: string | null = null;
    let updatedCustomer: Customer | null = null;

    if (id) {
      const customer = await this.prisma.customers.findFirst({
        where: { id, deletedAt: null },
      });

      if (!customer) {
        throw new NotFoundException('Pelanggan tidak ditemukan');
      }

      if (customer.photo) {
        const relativePath = customer.photo.replace(/^\/+/, '');
        targetFilePath = join(process.cwd(), relativePath);
      }

      updatedCustomer = await this.prisma.customers.update({
        where: { id },
        data: { photo: null },
      });
    }

    if (!targetFilePath && filename) {
      const safeFilename = basename(filename);
      targetFilePath = join(
        process.cwd(),
        'uploads',
        'customers',
        safeFilename,
      );
    }

    if (targetFilePath && existsSync(targetFilePath)) {
      unlinkSync(targetFilePath);
    }

    return updatedCustomer;
  }

  async create(createCustomerDto: CreateCustomerDto) {
    return await this.prisma.customers.create({
      data: {
        name: createCustomerDto.name,
        phoneNumber: createCustomerDto.phoneNumber,
        photo: createCustomerDto.photo ?? null,
        studyProgram: createCustomerDto.studyProgram ?? null,
        cohortYear: createCustomerDto.cohortYear ?? null,
        notes: createCustomerDto.notes ?? null,
      },
    });
  }

  async findAll(page = 1, limit = 10, search?: string) {
    const keyword = search?.trim();

    const where: Prisma.CustomersWhereInput = {
      deletedAt: null,
      ...(keyword && {
        OR: [
          { name: { contains: keyword, mode: 'insensitive' } },
          { phoneNumber: { contains: keyword, mode: 'insensitive' } },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.customers.findMany({
        where,
        select: {
          id: true,
          name: true,
          phoneNumber: true,
          photo: true,
          studyProgram: true,
          cohortYear: true,
          notes: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.customers.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string) {
    const customer = await this.prisma.customers.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        name: true,
        phoneNumber: true,
        photo: true,
        studyProgram: true,
        cohortYear: true,
        notes: true,
      },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with id ${id} not found`);
    }

    return customer;
  }

  async update(id: string, updateCustomerDto: UpdateCustomerDto) {
    const customer = await this.prisma.customers.findFirst({
      where: { id, deletedAt: null },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with id ${id} not found`);
    }

    return await this.prisma.customers.update({
      where: { id },
      data: {
        name: updateCustomerDto.name,
        phoneNumber: updateCustomerDto.phoneNumber,
        photo: updateCustomerDto.photo,
        studyProgram: updateCustomerDto.studyProgram,
        cohortYear: updateCustomerDto.cohortYear,
        notes: updateCustomerDto.notes,
      },
    });
  }

  async remove(id: string) {
    const customer = await this.prisma.customers.findFirst({
      where: { id, deletedAt: null },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with id ${id} not found`);
    }

    return await this.prisma.customers.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }
}