import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { LandingpageController } from './landingpage.controller.js';
import { LandingpageService } from './landingpage.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [LandingpageController],
  providers: [LandingpageService],
})
export class LandingpageModule {}