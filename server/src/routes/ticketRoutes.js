const express = require('express');
const ticketController = require('../controllers/ticketController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', ticketController.listTickets);
router.post('/', validateBody(ticketController.createTicketSchema), ticketController.createTicket);
router.get('/:id', ticketController.getTicket);
router.patch('/:id', authorize('agent', 'admin'), validateBody(ticketController.updateTicketSchema), ticketController.updateTicket);
router.post('/:id/notes', authorize('agent', 'admin'), validateBody(ticketController.noteSchema), ticketController.addInternalNote);
router.post('/:id/replies', validateBody(ticketController.replySchema), ticketController.addReply);

module.exports = router;
