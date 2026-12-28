import { Module } from '@nestjs/common';
import { StocksService } from './stocks.service.js';
import { StocksController } from './stocks.controller.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';

@Module({
  controllers: [StocksController],
  providers: [StocksService,JwtAuthGuard,RolesGuard],
})
export class StocksModule {}
