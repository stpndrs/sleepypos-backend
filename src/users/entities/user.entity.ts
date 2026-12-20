import { userRoles } from '../../../generated/prisma/enums.js';

export class User {
  id: string;
  name: string;
  username: string;
  email: string;
  phoneNumber: string | null;
  role: userRoles;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
