import type { UserRole } from '@real-estate/shared';

export interface AuthContext {
  userId: string;
  email: string;
  organizationId: string;
  role: UserRole;
  accessToken: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
