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
  @IsUUID('all', { message: 'ID must be a valid UUID' })
  id?: string;
}

export class UpdatePurchaseDto {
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
  @Type(() => UpdatePurchasingDetailDto)
  purchasingDetails: UpdatePurchasingDetailDto[];
}
