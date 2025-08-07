import express from 'express';
import {
  createTeacher,
  getTeachers,
  getTeacherById,
  updateTeacher,
  deleteTeacher,
  assignSubjects,
  getTeacherSchedule
} from '../controllers/teacherController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('schooladmin'), createTeacher)
  .get(protect, getTeachers);

router
  .route('/:id')
  .get(protect, getTeacherById)
  .put(protect, authorize('schooladmin'), updateTeacher)
  .delete(protect, authorize('schooladmin'), deleteTeacher);

router
  .route('/:id/subjects')
  .post(protect, authorize('schooladmin'), assignSubjects);

router
  .route('/:id/schedule')
  .get(protect, getTeacherSchedule);

export default router; 