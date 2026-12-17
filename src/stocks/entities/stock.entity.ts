import type { Units } from '../../../generated/prisma/enums.js';

export class StockProductEntity {
  id: string;
  code: string;
  name: string;
  unit: Units;
}

export class StockInventoryEntity {
  id: string;
  productId: string;
  stock: number;
  currentStock: number;
  product: StockProductEntity;
}

export class StockEntity {
  id: string;
  inventoryId: string;
  stock: number;
  datetime: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  inventory: StockInventoryEntity;
}