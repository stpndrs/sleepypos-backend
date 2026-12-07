import { ProductCategories, Units } from "../../../generated/prisma/enums.js"

export class Product {
    id: string
    code: string
    name: string
    price: number
    units: Units
    category: ProductCategories
    images: string | null
    notes: string | null
    isActive: boolean
    createdAt: Date
    updatedAt: Date
}
