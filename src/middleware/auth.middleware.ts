import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../utils/jwt';
import { AppError } from './error.middleware';

// Extend Express Request so downstream handlers are fully typed
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    // Accept token from httpOnly cookie OR Authorization header (Bearer)
    const cookieToken: string | undefined = req.cookies?.token as string | undefined;
    const headerAuth: string | undefined = req.headers.authorization;
    const bearerToken =
      headerAuth && headerAuth.startsWith('Bearer ') ? headerAuth.slice(7) : undefined;

    const token = cookieToken ?? bearerToken;

    if (!token) {
      throw new AppError('Authentication required.', 401, 'UNAUTHENTICATED');
    }

    req.user = verifyToken(token);
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError('Invalid or expired session. Please log in again.', 401, 'INVALID_TOKEN'));
  }
}

export function requireRole(...roles: Array<'student' | 'professional' | 'admin'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required.', 401, 'UNAUTHENTICATED'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(
        new AppError('You do not have permission to access this resource.', 403, 'FORBIDDEN'),
      );
      return;
    }
    next();
  };
}
