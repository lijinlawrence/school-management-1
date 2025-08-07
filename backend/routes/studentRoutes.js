import express from 'express';
import {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
  bulkImportStudents
} from '../controllers/studentController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('schooladmin'), createStudent)
  .get(protect, getStudents);

router
  .route('/bulk-import')
  .post(protect, authorize('schooladmin'), bulkImportStudents);

router
  .route('/:id')
  .get(protect, getStudentById)
  .put(protect, authorize('schooladmin'), updateStudent)
  .delete(protect, authorize('schooladmin'), deleteStudent);

export default router; 