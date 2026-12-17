import {
  createTicket,
  getTicket,
  listTickets,
  updateTicket,
} from '../services/ticketService.js';

export async function create(req, res, next) {
  try {
    const ticket = await createTicket(req.user, req.validatedBody);
    res.status(201).json({ ticket });
  } catch (error) {
    next(error);
  }
}

export async function list(req, res, next) {
  try {
    const result = await listTickets(req.user, req.validatedQuery);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getById(req, res, next) {
  try {
    const ticket = await getTicket(req.user, req.validatedParams.id);
    res.status(200).json({ ticket });
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    const ticket = await updateTicket(
      req.user,
      req.validatedParams.id,
      req.validatedBody,
    );
    res.status(200).json({ ticket });
  } catch (error) {
    next(error);
  }
}
