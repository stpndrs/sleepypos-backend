import type { Units } from '../../../generated/prisma/enums.js';

export class PurchasingDetailEntity {
  id: string;
  purchasingId: string;
  description: string;
  price: number;
  quantity: number;
  units: Units;
  subtotal: number;
  productImage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class PurchaseEntity {
  id: string;
  code: string;
  buyerName: string | null;
  totalPayyed: number;
  paymentProof: string | null;
  date: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  purchasingDetails?: PurchasingDetailEntity[];
}
