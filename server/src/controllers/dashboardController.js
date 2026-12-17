import { getDashboardStats } from '../services/ticketService.js';

export async function stats(req, res, next) {
  try {
    res.status(200).json({ stats: await getDashboardStats(req.user) });
  } catch (error) {
    next(error);
  }
}
