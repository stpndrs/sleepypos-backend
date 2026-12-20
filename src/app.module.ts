import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PurchasesModule } from './purchases/purchases.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { InventoriesModule } from './inventories/inventories.module.js';
import { SalesModule } from './sales/sales.module.js';
import { ProductsModule } from './products/products.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
<<<<<<< HEAD
import { LandingpageModule } from './landingpage/landingpage.module.js';
import { LlmModule } from './llm/llm.module.js';
@Module({
  imports: [PrismaModule, PurchasesModule, InventoriesModule, SalesModule, ProductsModule, DashboardModule, LandingpageModule],
=======
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
>>>>>>> 3af4633fd92fc08c27e209e1e4af589a9a8005cd
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
