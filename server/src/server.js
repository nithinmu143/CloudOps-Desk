import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';

const port = Number(process.env.PORT) || 5000;

try {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 bytes.');
  }

  await connectDB();
  app.listen(port, '127.0.0.1', () => {
    console.log(`CloudOps Desk API listening on http://127.0.0.1:${port}`);
  });
} catch (error) {
  console.error('Failed to start the API:', error.message);
  process.exitCode = 1;
}
