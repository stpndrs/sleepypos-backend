import { Body, Controller, HttpStatus, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { handleErrorResponse, successResponse } from '../utils/response.js';
import { AuthService } from './auth.service.js';
import { LoginAuthDto } from './dto/login-auth.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  async login(@Body() loginAuthDto: LoginAuthDto, @Res() res: Response) {
    try {
      const result = await this.authService.login(loginAuthDto);
      return successResponse(
        res,
        'Login successful',
        result,
        null,
        HttpStatus.OK,
      );
    } catch (error) {
      return handleErrorResponse(res, error);
    }
  }
}
