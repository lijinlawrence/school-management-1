import express from 'express';
import {
  createVehicle,
  getVehicles,
  getVehicleById,
  updateVehicle,
  deleteVehicle,
  createRoute,
  getRoutes,
  updateRoute,
  deleteRoute
} from '../controllers/transportController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

// Vehicle routes
router
  .route('/vehicles')
  .post(protect, authorize('admin'), createVehicle)
  .get(protect, getVehicles);

router
  .route('/vehicles/:id')
  .get(protect, getVehicleById)
  .put(protect, authorize('admin'), updateVehicle)
  .delete(protect, authorize('admin'), deleteVehicle);

// Route routes
router
  .route('/routes')
  .post(protect, authorize('admin'), createRoute)
  .get(protect, getRoutes);

router
  .route('/routes/:id')
  .put(protect, authorize('admin'), updateRoute)
  .delete(protect, authorize('admin'), deleteRoute);

export default router; 