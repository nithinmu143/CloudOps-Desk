import AppError from '../utils/AppError.js';
import User from '../models/User.js';
import { verifyAuthToken } from '../config/auth.js';

export async function requireAuth(req, _res, next) {
  const authorization = req.get('authorization');
  const [scheme, token, ...extra] = authorization?.split(' ') || [];
  if (scheme !== 'Bearer' || !token || extra.length > 0) {
    return next(new AppError(401, 'Authentication required.'));
  }

  try {
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);
    if (!user) {
      throw new AppError(401, 'Invalid or expired token.');
    }
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      return next(error);
    }
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError' || error.name === 'CastError') {
      return next(new AppError(401, 'Invalid or expired token.'));
    }
    next(error);
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, 'You are not authorized to perform this action.'));
    }
    next();
  };
}
