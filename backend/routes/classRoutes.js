import express from 'express';
import {
  createClass,
  getClasses,
  getClassById,
  updateClass,
  deleteClass,
  getClassSubjects,
  updateClassSubjects,
  getClassStudents
} from '../controllers/classController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('schoolAdmin'), createClass)
  .get(protect, getClasses);

router
  .route('/:id')
  .get(protect, getClassById)
  .put(protect, authorize('schoolAdmin'), updateClass)
  .delete(protect, authorize('schoolAdmin'), deleteClass);

router
  .route('/:id/subjects')
  .get(protect, getClassSubjects)
  .put(protect, authorize('schoolAdmin'), updateClassSubjects);

router.get('/:id/students', protect, getClassStudents);

export default router; 