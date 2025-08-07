import express from 'express';
import {
  createTimetable,
  getTimetables,
  getTimetableById,
  updateTimetable,
  deleteTimetable,
  getTeacherTimetable,
  getCurrentClassTimetable
} from '../controllers/timetableController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('schooladmin'), createTimetable)
  .get(protect, getTimetables);

router
  .route('/:id')
  .get(protect, getTimetableById)
  .put(protect, authorize('schooladmin'), updateTimetable)
  .delete(protect, authorize('schooladmin'), deleteTimetable);

router
  .route('/teacher/:teacherId')
  .get(protect, getTeacherTimetable);

router
  .route('/class/:classId/current')
  .get(protect, getCurrentClassTimetable);

export default router; 