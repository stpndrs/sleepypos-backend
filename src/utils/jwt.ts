import { UnauthorizedException } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import type { userRoles } from '../../generated/prisma/enums.js';

const secret = process.env.JWT_SECRET;

// if (!secret) {
//   throw new Error('JWT_SECRET is required');
// }

const expiresIn = (process.env.JWT_EXPIRES_IN ??
  '1d') as JwtSignOptions['expiresIn'];

const jwt = new JwtService({
  secret,
  signOptions: { expiresIn, algorithm: 'HS256' },
});

export type JwtPayload = {
  sub: string;
  name: string;
  username: string;
  email: string;
  role: userRoles;
};

export function signToken(payload: JwtPayload): Promise<string> {
  return jwt.signAsync(payload);
}

export async function verifyToken(token: string): Promise<JwtPayload> {
  try {
    return await jwt.verifyAsync<JwtPayload>(token);
  } catch {
    throw new UnauthorizedException('Invalid or expired token');
  }
}
