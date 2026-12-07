import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto.js';
import { IsBoolean } from 'class-validator';

export class UpdateProductDto extends PartialType(CreateProductDto) { }

export class UpdateProductStatusDto {
    @IsBoolean()
    isActive: boolean
}
