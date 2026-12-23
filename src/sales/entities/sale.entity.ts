import { SalePaymentMethod, SaleStatus, Units } from "../../../generated/prisma/enums.js"

export class SaleDetails {
    id: string
    saleId: string
    productId: string
    unitPrice: number
    quantity: number
    productUnit: Units
    subtotal: number
    createdAt: Date;
    updatedAt: Date;
}

export class Sales {
    id: string
    cashierId: string | null
    code: string
    customerName: string | null
    customerPhone: string | null
    totalPrice: number
    proofPayment: string | null
    paymentMethod: SalePaymentMethod
    discount: number | null
    notes: string | null
    status: SaleStatus
    saleDetails: SaleDetails[]
    createdAt: Date;
    updatedAt: Date;
}
