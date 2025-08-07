import express from 'express';
import {
  createSchool,
  getSchools,
  getSchoolById,
  updateSchool,
  deleteSchool,
} from '../controllers/schoolController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('superadmin', 'orgadmin'), createSchool)
  .get(protect, getSchools);

router
  .route('/:id')
  .get(protect, getSchoolById)
  .put(protect, authorize('superadmin', 'orgadmin'), updateSchool)
  .delete(protect, authorize('superadmin', 'orgadmin'), deleteSchool);

export default router; 