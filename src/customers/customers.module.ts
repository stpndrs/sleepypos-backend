import { Module } from '@nestjs/common';
import { CustomersService } from './customers.service.js';
import { CustomersController } from './customers.controller.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';

@Module({
  controllers: [CustomersController],
  providers: [CustomersService,JwtAuthGuard,RolesGuard],
})
export class CustomersModule {}
