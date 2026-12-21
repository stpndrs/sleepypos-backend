import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CustomerInfoDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nama harus berupa teks' })
  @IsNotEmpty({ message: 'Mohon isi ini terlebih dahulu' })
  @MaxLength(100, { message: 'Nama maksimal 100 karakter' })
  name!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nomor telepon harus berupa teks' })
  @IsNotEmpty({ message: 'Mohon isi ini terlebih dahulu' })
  @Matches(/^\d+$/, { message: 'Harus kirim angka' })
  @MaxLength(20, { message: 'Nomor telepon maksimal 20 digit' })
  phone!: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Catatan harus berupa teks' })
  @MaxLength(500, { message: 'Catatan maksimal 500 karakter' })
  notes?: string;
}

export class CreatePreorderDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'productId harus berupa teks' })
  @IsNotEmpty({ message: 'Produk wajib dipilih' })
  productId!: string;

  @Type(() => Number)
  @IsInt({ message: 'Quantity harus berupa angka bulat' })
  @Min(1, { message: 'Quantity minimal 1' })
  quantity!: number;

  @ValidateNested()
  @Type(() => CustomerInfoDto)
  @IsNotEmpty({ message: 'Data pelanggan wajib diisi' })
  customerInfo!: CustomerInfoDto;
}