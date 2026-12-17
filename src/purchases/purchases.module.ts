import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';
import { PurchasesService } from './purchases.service.js';
import { PurchasesController } from './purchases.controller.js';

@Module({
  controllers: [PurchasesController],
  providers: [PurchasesService, JwtAuthGuard, RolesGuard],
})
export class PurchasesModule {}
