import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CreateContactDto } from './dto/create-contact.dto.js';
import { CreatePreorderDto } from './dto/create-preorder.dto.js';
import { LandingpageService } from './landingpage.service.js';

@Controller('landingpage')
export class LandingpageController {
  constructor(private readonly landingpageService: LandingpageService) {}

  @Get('menus')
  getMenus(@Query('category') category?: string) {
    return this.landingpageService.getMenus(category);
  }

  @Post('preorders')
  createPreorder(@Body() dto: CreatePreorderDto) {
    return this.landingpageService.createPreorder(dto);
  }

  @Post('contacts')
  createContact(@Body() dto: CreateContactDto) {
    return this.landingpageService.createContact(dto);
  }
}