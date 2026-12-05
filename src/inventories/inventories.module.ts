import { Module } from '@nestjs/common';
import { InventoriesService } from './inventories.service.js';
import { InventoriesController } from './inventories.controller.js';

@Module({
  controllers: [InventoriesController],
  providers: [InventoriesService],
})
export class InventoriesModule {}
