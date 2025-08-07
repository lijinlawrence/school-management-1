import express from 'express';
import {
  createOrganization,
  getOrganizations,
  getOrganizationById,
  updateOrganization,
  deleteOrganization,
} from '../controllers/organizationController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('superadmin'), createOrganization)
  .get(protect, authorize('superadmin'), getOrganizations);

router
  .route('/:id')
  .get(protect, authorize('superadmin', 'orgadmin'), getOrganizationById)
  .put(protect, authorize('superadmin', 'orgadmin'), updateOrganization)
  .delete(protect, authorize('superadmin'), deleteOrganization);

export default router; 