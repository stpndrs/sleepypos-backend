import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AskFaqDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Pesan harus berupa teks' })
  @IsNotEmpty({ message: 'Mohon isi pesan terlebih dahulu' })
  @MaxLength(1000, { message: 'Pesan maksimal 1000 karakter' })
  message!: string;
}
