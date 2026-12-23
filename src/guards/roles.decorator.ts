import { SetMetadata } from '@nestjs/common';
import type { userRoles } from '../../generated/prisma/enums.js';

export const ROLES_KEY = 'roles';

export const Roles = (...roles: userRoles[]) => SetMetadata(ROLES_KEY, roles);
