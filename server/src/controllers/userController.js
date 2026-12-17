import User from '../models/User.js';

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find()
      .select('name email role createdAt updatedAt')
      .sort({ name: 1 });
    res.status(200).json({ users: users.map((user) => user.toJSON()) });
  } catch (error) {
    next(error);
  }
}
