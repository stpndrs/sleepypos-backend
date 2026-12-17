import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class CreateStockDto {
  @IsUUID()
  @IsNotEmpty()
  productId: string;

  @IsInt()
  @Min(1)
  stock: number;

  @IsDateString()
  @IsNotEmpty()
  datetime: string;

  @IsOptional()
  @IsString()
  notes?: string;
}