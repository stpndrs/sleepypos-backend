import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { Roles } from '../guards/roles.decorator.js';
import { RolesGuard } from '../guards/roles.guard.js';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto, UpdateUserStatusDto } from './dto/update-user.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('owner')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  async create(@Body() createUserDto: CreateUserDto, @Res() res: Response) {
    try {
      const user = await this.usersService.create(createUserDto);
      return successResponse(
        res,
        'User created successfully',
        user,
        null,
        HttpStatus.CREATED,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get()
  async findAll(
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('search') search = '',
    @Res() res: Response,
  ) {
    try {
      const currentPage = Math.max(Number(page) || 1, 1);
      const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);
      const { items, meta } = await this.usersService.findAll(
        currentPage,
        perPage,
        search,
      );
      return successResponse(res, 'Users retrieved successfully', items, meta);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Res() res: Response) {
    try {
      const user = await this.usersService.findOne(id);
      return successResponse(res, 'User retrieved successfully', user);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @Res() res: Response,
  ) {
    try {
      const user = await this.usersService.update(id, updateUserDto);
      return successResponse(res, 'User updated successfully', user);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Patch(':id')
  async updateStatus(
    @Param('id') id: string,
    @Body() updateUserStatusDto: UpdateUserStatusDto,
    @Res() res: Response,
  ) {
    try {
      const user = await this.usersService.update(id, updateUserStatusDto);
      return successResponse(
        res,
        `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
        user,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Res() res: Response) {
    try {
      const removed = await this.usersService.remove(id);
      return successResponse(res, 'User deleted successfully', removed);
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}
