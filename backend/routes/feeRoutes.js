import express from 'express';
import {
  createFeeStructure,
  getFeeStructures,
  generateStudentFees,
  getStudentFees,
  recordPayment,
  getPaymentDetails,
  getFeeDefaulters
} from '../controllers/feeController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/structure')
  .post(protect, authorize('schooladmin'), createFeeStructure)
  .get(protect, authorize('schooladmin'), getFeeStructures);

router
  .route('/generate')
  .post(protect, authorize('schooladmin'), generateStudentFees);

router
  .route('/student/:studentId')
  .get(protect, getStudentFees);

router
  .route('/payment')
  .post(protect, authorize('schooladmin'), recordPayment);

router
  .route('/payment/:id')
  .get(protect, getPaymentDetails);

router
  .route('/defaulters')
  .get(protect, authorize('schooladmin'), getFeeDefaulters);

export default router; 