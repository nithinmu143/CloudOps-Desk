import { Router } from 'express';
import {
  create,
  getById,
  list,
  update,
} from '../controllers/ticketController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  createTicketSchema,
  listTicketsSchema,
  ticketIdSchema,
  updateTicketSchema,
} from '../validators/ticketValidators.js';

const router = Router();

router.use(requireAuth);
router.post('/', validate(createTicketSchema), create);
router.get('/', validate(listTicketsSchema, 'query'), list);
router.get('/:id', validate(ticketIdSchema, 'params'), getById);
router.patch(
  '/:id',
  validate(ticketIdSchema, 'params'),
  validate(updateTicketSchema),
  update,
);

export default router;
