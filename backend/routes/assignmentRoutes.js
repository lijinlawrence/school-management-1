import express from 'express';
import {
  createAssignment,
  getAssignments,
  getAssignmentById,
  updateAssignment,
  deleteAssignment,
  submitAssignment,
  gradeSubmission
} from '../controllers/assignmentController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('teacher'), createAssignment)
  .get(protect, getAssignments);

router
  .route('/:id')
  .get(protect, getAssignmentById)
  .put(protect, authorize('teacher'), updateAssignment)
  .delete(protect, authorize('teacher'), deleteAssignment);

router.post('/:id/submit', protect, authorize('student'), submitAssignment);
router.put('/:id/grade/:studentId', protect, authorize('teacher'), gradeSubmission);

export default router; 