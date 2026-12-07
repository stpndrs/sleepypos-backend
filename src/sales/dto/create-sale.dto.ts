import { ArrayMinSize, IsArray, IsEnum, IsInt, IsOptional, IsString, IsUUID, ValidateNested } from "class-validator"
import { SalePaymentMethod, SaleStatus, Units } from "../../../generated/prisma/enums.js"
import { Type } from "class-transformer"

export class CreateSaleDetailsDto {
    id: string

    @IsString()
    @IsUUID()
    productId: string

    @IsInt()
    quantity: number

    @IsInt()
    unitPrice: number

    @IsInt()
    subtotal: number

    @IsEnum(Units)
    productUnit: Units
}

export class CreateSaleDto {
    id: string

    @IsString()
    code: string

    @IsString()
    @IsOptional()
    customerName: string | null

    @IsString()
    @IsOptional()
    customerPhone: string | null

    @IsInt()
    totalPrice: number

    @IsOptional()
    @IsString()
    proofPayment: string | null

    @IsEnum(SalePaymentMethod)
    paymentMethod: SalePaymentMethod

    @IsOptional()
    @IsString()
    discount: number | null

    @IsOptional()
    @IsString()
    notes: string | null

    @IsEnum(SaleStatus)
    status: SaleStatus

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => CreateSaleDetailsDto)
    saleDetails: CreateSaleDetailsDto[];
}
