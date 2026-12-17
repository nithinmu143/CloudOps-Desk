import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';
import Ticket from '../models/Ticket.js';
import User from '../models/User.js';

const ADMIN_FIELDS = ['title', 'description', 'category', 'priority', 'status', 'assignedTo'];
const CREATOR_FIELDS = ['title', 'description', 'category', 'priority'];
const ASSIGNEE_FIELDS = ['status'];

function visibleTicketsQuery(user) {
  if (user.role === 'admin') return {};
  return {
    $or: [{ createdBy: user._id }, { assignedTo: user._id }],
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function combineQuery(...queries) {
  const nonEmpty = queries.filter((query) => Object.keys(query).length > 0);
  if (nonEmpty.length === 0) return {};
  if (nonEmpty.length === 1) return nonEmpty[0];
  return { $and: nonEmpty };
}

function ticketFilter(user, filters = {}) {
  const query = {};
  if (filters.status) query.status = filters.status;
  if (filters.priority) query.priority = filters.priority;
  if (filters.category) query.category = filters.category;
  if (filters.q) {
    const search = new RegExp(escapeRegex(filters.q), 'i');
    query.$or = [{ title: search }, { description: search }];
  }
  return combineQuery(visibleTicketsQuery(user), query);
}

function publicTicket(ticket) {
  const referenceId = (reference) =>
    reference?._id ? reference._id.toString() : reference?.toString() || null;

  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    createdBy: referenceId(ticket.createdBy),
    assignedTo: referenceId(ticket.assignedTo),
    resolvedAt: ticket.resolvedAt,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}

export async function createTicket(user, data) {
  const ticket = await Ticket.create({
    ...data,
    createdBy: user._id,
    status: 'open',
  });
  return publicTicket(ticket);
}

export async function listTickets(user, filters) {
  const {
    page,
    limit,
    sort,
    order,
    ...filterParams
  } = filters;
  const query = ticketFilter(user, filterParams);
  const sortOrder = order === 'asc' ? 1 : -1;
  const [tickets, total] = await Promise.all([
    Ticket.find(query)
      .sort({ [sort]: sortOrder, _id: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit),
    Ticket.countDocuments(query),
  ]);
  return {
    tickets: tickets.map(publicTicket),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function getTicket(user, id) {
  const ticket = await Ticket.findOne(combineQuery(visibleTicketsQuery(user), { _id: id }));
  if (!ticket) throw new AppError(404, 'Ticket not found.');
  return publicTicket(ticket);
}

async function ensureAssignee(assignedTo) {
  if (assignedTo === null) return null;
  if (!mongoose.isValidObjectId(assignedTo) || !(await User.exists({ _id: assignedTo }))) {
    throw new AppError(400, 'Assignee must be an existing user.');
  }
  return assignedTo;
}

export async function updateTicket(user, id, updates) {
  const ticket = await Ticket.findById(id);
  if (!ticket) throw new AppError(404, 'Ticket not found.');

  if (user.role === 'admin') {
    if (Object.hasOwn(updates, 'assignedTo')) {
      updates.assignedTo = await ensureAssignee(updates.assignedTo);
    }
    if (Object.hasOwn(updates, 'status')) {
      ticket.status = updates.status;
      ticket.resolvedAt = updates.status === 'resolved' ? ticket.resolvedAt || new Date() : null;
    }
    for (const field of ADMIN_FIELDS) {
      if (field !== 'status' && Object.hasOwn(updates, field)) {
        ticket[field] = updates[field];
      }
    }
  } else if (
    ticket.createdBy.equals(user._id) &&
    ticket.status === 'open' &&
    Object.keys(updates).every((field) => CREATOR_FIELDS.includes(field))
  ) {
    for (const field of CREATOR_FIELDS) {
      if (Object.hasOwn(updates, field)) ticket[field] = updates[field];
    }
  } else if (ticket.assignedTo?.equals(user._id)) {
    const fields = Object.keys(updates);
    if (
      fields.length !== 1 ||
      fields[0] !== 'status' ||
      !['in_progress', 'resolved'].includes(updates.status) ||
      ['closed', 'resolved'].includes(ticket.status)
    ) {
      throw new AppError(403, 'Assigned users may only move tickets to in-progress or resolved.');
    }
    ticket.status = updates.status;
    ticket.resolvedAt = updates.status === 'resolved' ? new Date() : null;
  } else if (ticket.createdBy.equals(user._id)) {
    throw new AppError(403, 'You may only edit permitted fields on your own open ticket.');
  } else {
    throw new AppError(404, 'Ticket not found.');
  }

  await ticket.save();
  return publicTicket(ticket);
}

export async function getDashboardStats(user) {
  const match = visibleTicketsQuery(user);
  const [counts, byPriority, recent] = await Promise.all([
    Ticket.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
          in_progress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
          closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } },
          critical: { $sum: { $cond: [{ $eq: ['$priority', 'critical'] }, 1, 0] } },
        },
      },
    ]),
    Ticket.aggregate([
      { $match: match },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Ticket.find(match)
      .sort({ createdAt: -1, _id: -1 })
      .limit(5),
  ]);
  const priorityDistribution = Object.fromEntries(
    ['low', 'medium', 'high', 'critical'].map((priority) => [
      priority,
      byPriority.find((item) => item._id === priority)?.count || 0,
    ]),
  );
  const totals = counts[0] || {
    total: 0,
    open: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
    critical: 0,
  };
  return {
    ...totals,
    priorityDistribution,
    recentTickets: recent.map(publicTicket),
  };
}
