import AppError from '../utils/AppError.js';
import User from '../models/User.js';
import { signAuthToken } from '../config/auth.js';

function userResponse(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.validatedBody;
    const existing = await User.exists({ email });
    if (existing) {
      throw new AppError(409, 'An account with this email already exists.');
    }

    const user = await User.create({ name, email, passwordHash: password, role: 'user' });
    res.status(201).json({
      token: signAuthToken(user.id),
      user: userResponse(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.validatedBody;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError(401, 'Invalid email or password.');
    }

    res.status(200).json({
      token: signAuthToken(user.id),
      user: userResponse(user),
    });
  } catch (error) {
    next(error);
  }
}

export function getMe(req, res) {
  res.status(200).json({ user: userResponse(req.user) });
}
