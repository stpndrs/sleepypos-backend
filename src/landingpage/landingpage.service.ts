import {
BadRequestException,
Injectable,NotFoundException} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {ProductCategories,SalePaymentMethod,SaleStatus,userRoles} from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateContactDto } from './dto/create-contact.dto.js';
import { CreatePreorderDto } from './dto/create-preorder.dto.js';

const CATEGORY_QUERY_MAP: Record<string, ProductCategories> = {
  makanan: ProductCategories.makanan,
  cheesecuit: ProductCategories.makanan,
  minuman: ProductCategories.minuman,
  coffee: ProductCategories.minuman,
  paket: ProductCategories.paket,
  bundle: ProductCategories.paket,
  bundles: ProductCategories.paket,
};

const CATEGORY_LABEL_MAP: Record<ProductCategories, string> = {
  [ProductCategories.makanan]: 'CHEESECUIT',
  [ProductCategories.minuman]: 'COFFEE',
  [ProductCategories.paket]: 'BUNDLE',
};

@Injectable()
export class LandingpageService {
  constructor(private readonly prisma: PrismaService) {}

  private formatRupiah(amount: number): string {
    return `Rp ${amount.toLocaleString('id-ID')}`;
  }

  private resolveImageUrl(image: string | null): string {
    if (!image) return '';
    if (image.startsWith('http://') || image.startsWith('https://')) {
      return image;
    }

    const baseUrl = (
      process.env.APP_URL ?? `http://localhost:${process.env.PORT ?? 3000}`
    ).replace(/\/$/, '');

    if (image.startsWith('/uploads/')) {
      return `${baseUrl}${image}`;
    }

    return `${baseUrl}/uploads/${image.replace(/^\/+/, '')}`;
  }

  private generatePreorderCode(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomPart = randomBytes(3).toString('hex').toUpperCase();
    return `PO-${datePart}-${randomPart}`;
  }

  async getMenus(category?: string) {
    const normalized = category?.trim().toLowerCase();
    let categoryFilter: ProductCategories | undefined;

    if (normalized && normalized !== 'semua' && normalized !== 'all') {
      categoryFilter = CATEGORY_QUERY_MAP[normalized];
      if (!categoryFilter) {
        throw new BadRequestException({
          success: false,
          message: `Kategori "${category}" tidak valid`,
        });
      }
    }

    const products = await this.prisma.products.findMany({
      where: {
        isActive: true,
        ...(categoryFilter ? { category: categoryFilter } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: products.map((item) => ({
        id: item.id,
        code: item.code,
        category: CATEGORY_LABEL_MAP[item.category],
        rawCategory: item.category,
        title: item.name,
        price: this.formatRupiah(item.price),
        priceNumeric: item.price,
        unit: item.unit,
        description: item.notes ?? '',
        image: this.resolveImageUrl(item.images),
      })),
    };
  }

  async createPreorder(dto: CreatePreorderDto) {
    const product = await this.prisma.products.findFirst({
      where: {
        id: dto.productId,
        isActive: true,
      },
    });

    if (!product) {
      throw new NotFoundException({
        success: false,
        message: 'Menu tidak ditemukan atau sedang tidak tersedia',
      });
    }
    
    const cashierId =
      process.env.DEFAULT_CASHIER_ID?.trim() ||
      (
        await this.prisma.users.findFirst({
          where: { isActive: true, role: userRoles.owner },
          select: { id: true },
        })
      )?.id ||
      (
        await this.prisma.users.findFirst({
          where: { isActive: true },
          select: { id: true },
        })
      )?.id;

    if (!cashierId) {
      throw new BadRequestException({
        success: false,
        message: 'Belum ada user aktif di tabel users untuk cashier_id',
      });
    }

    const totalPrice = product.price * dto.quantity;

    const sale = await this.prisma.sales.create({
      data: {
        cashierId,
        code: this.generatePreorderCode(),
        customerName: dto.customerInfo.name,
        customerPhone: dto.customerInfo.phone,
        totalPrice,
        paymentMethod: SalePaymentMethod.transfer,
        notes: dto.customerInfo.notes || null,
        status: SaleStatus.po,
        saleDetails: {
          create: [
            {
              productId: product.id,
              quantity: dto.quantity,
              unitPrice: product.price,
              subtotal: totalPrice,
              productUnit: product.unit,
            },
          ],
        },
      },
      include: {
        saleDetails: true,
      },
    });

    return {
      success: true,
      message: 'Pesanan pre-order berhasil disimpan',
      data: {
        ...sale,
        totalPriceFormatted: this.formatRupiah(sale.totalPrice),
      },
    };
  }

  async createContact(dto: CreateContactDto) {
    const contact = await this.prisma.contactMessages.create({
      data: {
        name: dto.name,
        phone: dto.phone,
        message: dto.message,
      },
    });

    return {
      success: true,
      message: 'Pesan berhasil dikirim',
      data: contact,
    };
  }
}