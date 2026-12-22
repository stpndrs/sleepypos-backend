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
  @IsString()
  @IsNotEmpty()
  description: string;

  @IsInt()
  @Min(0)
  price: number;

  @IsInt()
  @Min(1)
  quantity: number;

  @IsEnum(Units)
  units: Units;

  @IsInt()
  @Min(0)
  subtotal: number;

  @IsOptional()
  @IsString()
  productImage?: string;
}

export class CreatePurchaseDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsOptional()
  @IsString()
  buyerName?: string;

  @IsInt()
  @Min(0)
  totalPayyed: number;

  @IsOptional()
  @IsString()
  paymentProof?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreatePurchasingDetailDto)
  purchasingDetails: CreatePurchasingDetailDto[];
}
