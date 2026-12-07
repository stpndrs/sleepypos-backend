import { PartialType } from '@nestjs/mapped-types';
import { CreateSaleDto } from './create-sale.dto.js';
import { IsEnum } from 'class-validator';
import { SaleStatus } from '../../../generated/prisma/enums.js';

export class UpdateSaleDto extends PartialType(CreateSaleDto) { }

export class UpdateSaleStatusDto {
    @IsEnum(SaleStatus)
    status: SaleStatus
}

