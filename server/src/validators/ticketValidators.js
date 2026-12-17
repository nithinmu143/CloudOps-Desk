import mongoose from 'mongoose';
import { z } from 'zod';

const categories = ['hardware', 'software', 'network', 'access', 'cloud', 'other'];
const priorities = ['low', 'medium', 'high', 'critical'];
const statuses = ['open', 'in_progress', 'resolved', 'closed'];
const objectIdSchema = z.string().refine((value) => mongoose.isValidObjectId(value));

export const createTicketSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(10000),
    category: z.enum(categories),
    priority: z.enum(priorities).optional(),
  })
  .strict();

export const updateTicketSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().min(5).max(10000).optional(),
    category: z.enum(categories).optional(),
    priority: z.enum(priorities).optional(),
    status: z.enum(statuses).optional(),
    assignedTo: objectIdSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);

export const ticketIdSchema = z.object({ id: objectIdSchema }).strict();

const querySchema = z
  .object({
    q: z.string().trim().max(200).optional(),
    status: z.enum(statuses).optional(),
    priority: z.enum(priorities).optional(),
    category: z.enum(categories).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: z.enum(['createdAt', 'updatedAt', 'priority', 'status', 'title']).default('createdAt'),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export const listTicketsSchema = querySchema;
