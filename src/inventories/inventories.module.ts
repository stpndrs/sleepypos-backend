import { Module } from '@nestjs/common';
import { InventoriesService } from './inventories.service.js';
import { InventoriesController } from './inventories.controller.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';

@Module({
  controllers: [InventoriesController],
  providers: [InventoriesService, JwtAuthGuard, RolesGuard],
})
export class InventoriesModule {}
