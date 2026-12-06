import type { Units } from '../../../generated/prisma/enums.js';

const Type = {
  PRODUCTION: 'production',
  SALE: 'sale',
} as const;

type Type = (typeof Type)[keyof typeof Type];

export class Product{
  name: string;
  code: string;
  unit: Units;
}

export class InventoryDetailEntity{
  id: string;
  type: Type;
  qty: number;
  units: Units;
  date: Date;
  notes: string | null;
  reference?: { id: string; code: string };
  createdAt: Date;
  updatedAt: Date;
}

export class InventoryEntity {
  id: string;
  productId: string;
  product: Product;
  stock: number;
  currentStock: number;
  createdAt: Date;
  updatedAt: Date;
  history?: InventoryDetailEntity[];
}
