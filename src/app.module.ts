import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PurchasesModule } from './purchases/purchases.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { InventoriesModule } from './inventories/inventories.module.js';
import { SalesModule } from './sales/sales.module.js';
import { ProductsModule } from './products/products.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';
import { LandingpageModule } from './landingpage/landingpage.module.js';
import { LlmModule } from './llm/llm.module.js';
import { StocksModule } from './stocks/stocks.module.js';
import { CustomersModule } from './customers/customers.module.js';

@Module({
  imports: [
    PrismaModule,
    PurchasesModule,
    InventoriesModule,
    SalesModule,
    ProductsModule,
    DashboardModule,
    UsersModule,
    AuthModule,
    LandingpageModule,
    LlmModule,
    StocksModule,
    CustomersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}