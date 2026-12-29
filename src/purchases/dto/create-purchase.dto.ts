import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Units } from '../../../generated/prisma/enums.js';

export class CreatePurchasingDetailDto {
  @IsString({ message: 'Description must be a string' })
  @IsNotEmpty({ message: 'Description is required' })
  description: string;

  @IsInt({ message: 'Price must be an integer' })
  @Min(0, { message: 'Price must be at least 0' })
  price: number;

  @IsInt({ message: 'Quantity must be an integer' })
  @Min(1, { message: 'Quantity must be at least 1' })
  quantity: number;

  @IsEnum(Units, { message: 'Units must be one of: kg, pcs, mg, g, pack' })
  units: Units;

  @IsInt({ message: 'Subtotal must be an integer' })
  @Min(0, { message: 'Subtotal must be at least 0' })
  subtotal: number;

  @IsOptional()
  @IsString({ message: 'Product image must be a string' })
  productImage?: string;
}

export class CreatePurchaseDto {
  @IsString({ message: 'Code must be a string' })
  @IsNotEmpty({ message: 'Code is required' })
  code: string;

  @IsOptional()
  @IsString({ message: 'Buyer name must be a string' })
  buyerName?: string;

  @IsInt({ message: 'Total paid must be an integer' })
  @Min(0, { message: 'Total paid must be at least 0' })
  totalPayyed: number;

  @IsOptional()
  @IsString({ message: 'Payment proof must be a string' })
  paymentProof?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Date must be a valid ISO date string' })
  date?: string;

  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  notes?: string;

  @IsArray({ message: 'Purchasing details must be an array' })
  @ArrayMinSize(1, { message: 'Purchasing details must contain at least 1 item' })
  @ValidateNested({ each: true })
  @Type(() => CreatePurchasingDetailDto)
  purchasingDetails: CreatePurchasingDetailDto[];
}
