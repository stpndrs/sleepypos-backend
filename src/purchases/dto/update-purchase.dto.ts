import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { CreatePurchasingDetailDto } from './create-purchase.dto.js';

export class UpdatePurchasingDetailDto extends CreatePurchasingDetailDto {
  @IsOptional()
  @IsUUID()
  id?: string;
}

export class UpdatePurchaseDto {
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
  @Type(() => UpdatePurchasingDetailDto)
  purchasingDetails: UpdatePurchasingDetailDto[];

  
}
