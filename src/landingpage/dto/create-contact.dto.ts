import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class CreateContactDto {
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

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Pesan harus berupa teks' })
  @IsNotEmpty({ message: 'Mohon isi ini terlebih dahulu' })
  @MaxLength(1000, { message: 'Pesan maksimal 1000 karakter' })
  message!: string;
}