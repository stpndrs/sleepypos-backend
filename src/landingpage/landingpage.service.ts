import { Injectable } from '@nestjs/common';
import { CreateLandingpageDto } from './dto/create-landingpage.dto.js';
import { UpdateLandingpageDto } from './dto/update-landingpage.dto.js';

@Injectable()
export class LandingpageService {
  create(createLandingpageDto: CreateLandingpageDto) {
    return 'This action adds a new landingpage';
  }

  findAll() {
    return `This action returns all landingpage`;
  }

  findOne(id: number) {
    return `This action returns a #${id} landingpage`;
  }

  update(id: number, updateLandingpageDto: UpdateLandingpageDto) {
    return `This action updates a #${id} landingpage`;
  }

  remove(id: number) {
    return `This action removes a #${id} landingpage`;
  }
}
