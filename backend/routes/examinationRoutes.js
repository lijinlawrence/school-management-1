import express from 'express';
import {
  createExamination,
  getExaminations,
  getExaminationById,
  updateExamination,
  deleteExamination,
  submitResults,
  getStudentResults,
  getClassResults
} from '../controllers/examinationController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('schooladmin'), createExamination)
  .get(protect, getExaminations);

router
  .route('/:id')
  .get(protect, getExaminationById)
  .put(protect, authorize('schooladmin'), updateExamination)
  .delete(protect, authorize('schooladmin'), deleteExamination);

router
  .route('/:id/results')
  .post(protect, authorize('teacher'), submitResults);

router
  .route('/results/student/:studentId')
  .get(protect, getStudentResults);

router
  .route('/:id/results/class')
  .get(protect, getClassResults);

export default router; 