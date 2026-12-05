import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PurchasesModule } from './purchases/purchases.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { InventoriesModule } from './inventories/inventories.module.js';

@Module({
  imports: [PrismaModule, PurchasesModule, InventoriesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
