import { Module } from '@nestjs/common';
import { LandingpageService } from './landingpage.service.js';
import { LandingpageController } from './landingpage.controller.js';

@Module({
  controllers: [LandingpageController],
  providers: [LandingpageService],
})
export class LandingpageModule {}
