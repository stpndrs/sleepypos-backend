import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { signToken } from '../utils/jwt.js';
import { verifyPassword } from '../utils/bcrypt.js';
import { LoginAuthDto } from './dto/login-auth.dto.js';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(loginAuthDto: LoginAuthDto) {
    const user = await this.prisma.users.findUnique({
      where: { username: loginAuthDto.username },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        password: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (
      !user ||
      !(await verifyPassword(loginAuthDto.password, user.password))
    ) {
      throw new UnauthorizedException('Invalid username or password');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Your account has been deactivated');
    }

    const accessToken = await signToken({
      sub: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role,
    });

    return { accessToken, user: { name: user?.name, role: user?.role } };
  }
}
