import { Test, TestingModule } from '@nestjs/testing';
import { LandingpageController } from './landingpage.controller.js';
import { LandingpageService } from './landingpage.service.js';

describe('LandingpageController', () => {
  let controller: LandingpageController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LandingpageController],
      providers: [LandingpageService],
    }).compile();

    controller = module.get<LandingpageController>(LandingpageController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
