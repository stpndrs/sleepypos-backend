import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PurchasesModule } from './purchases/purchases.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, PurchasesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
