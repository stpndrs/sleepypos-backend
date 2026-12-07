import { IsBoolean, IsEnum, IsInt, IsOptional, IsString } from "class-validator"
import { ProductCategories, Units } from "../../../generated/prisma/enums.js"

export class CreateProductDto {
    id: string

    @IsString()
    code: string

    @IsString()
    name: string

    @IsInt()
    price: number

    @IsEnum(Units)
    unit: Units

    @IsEnum(ProductCategories)
    category: ProductCategories

    @IsString()
    @IsOptional()
    images: string | null

    @IsString()
    @IsOptional()
    notes: string | null

    @IsBoolean()
    isActive: boolean
}
