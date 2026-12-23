import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateCustomerDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  phoneNumber: string;

  @IsOptional()
  @IsString()
  photo?: string;

  @IsOptional()
  @IsString()
  studyProgram?: string;

  @IsOptional()
  @IsString()
  cohortYear?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}