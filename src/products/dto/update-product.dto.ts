import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto.js';
import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ProductCategories, Units } from '../../../generated/prisma/enums.js';

export class UpdateProductDto {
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
}

export class UpdateProductStatusDto {
    @IsBoolean()
    isActive: boolean
}
