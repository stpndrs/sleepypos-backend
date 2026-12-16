import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString } from "class-validator"
import { ProductCategories, Units } from "../../../generated/prisma/enums.js"

export class CreateProductDto {
    id: string

    @IsNotEmpty()
    @IsString()
    code: string

    @IsNotEmpty()
    @IsString()
    name: string

    @IsNotEmpty()
    @IsInt()
    price: number

    @IsNotEmpty()
    @IsEnum(Units)
    unit: Units

    @IsNotEmpty()
    @IsEnum(ProductCategories)
    category: ProductCategories

    @IsString()
    @IsOptional()
    images: string | null

    @IsString()
    @IsOptional()
    notes: string | null

    isActive: boolean
}
