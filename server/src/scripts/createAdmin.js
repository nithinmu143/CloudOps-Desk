import 'dotenv/config';
import { input, password, confirm } from '@inquirer/prompts';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import { registerSchema } from '../validators/authValidators.js';

async function createAdmin() {
  await connectDB();

  const adminExists = await User.exists({ role: 'admin' });
  if (adminExists) {
    throw new Error('An admin account already exists; refusing to create another initial admin.');
  }

  const name = await input({ message: 'Admin name:' });
  const email = await input({ message: 'Admin email:' });
  const passwordValue = await password({
    message: 'Admin password (hidden):',
    mask: '*',
  });
  const confirmedPassword = await password({
    message: 'Confirm admin password (hidden):',
    mask: '*',
  });
  if (passwordValue !== confirmedPassword) {
    throw new Error('Passwords do not match.');
  }

  const parsed = registerSchema.safeParse({ name, email, password: passwordValue });
  if (!parsed.success) {
    throw new Error('Invalid admin details. Use a valid name, email, and password (8-72 bytes).');
  }

  const existing = await User.exists({ email: parsed.data.email });
  if (existing) {
    throw new Error('An account with this email already exists.');
  }

  await User.create({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: parsed.data.password,
    role: 'admin',
  });
  console.log('Initial admin account created.');
}

try {
  await createAdmin();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
