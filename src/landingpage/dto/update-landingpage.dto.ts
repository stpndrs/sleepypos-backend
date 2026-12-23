import { PartialType } from '@nestjs/mapped-types';
import { CreateLandingpageDto } from './create-landingpage.dto.js';

export class UpdateLandingpageDto extends PartialType(CreateLandingpageDto) {}
