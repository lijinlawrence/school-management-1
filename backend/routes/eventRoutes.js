import express from 'express';
import {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  registerForEvent,
  updateParticipantStatus
} from '../controllers/eventController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(protect);

router
  .route('/')
  .post(createEvent)
  .get(getEvents);

router
  .route('/:id')
  .get(getEventById)
  .put(updateEvent)
  .delete(deleteEvent);

router
  .route('/:id/register')
  .post(registerForEvent);

router
  .route('/:id/participants/:participantId')
  .put(updateParticipantStatus);

export default router; 