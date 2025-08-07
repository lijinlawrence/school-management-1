import express from 'express';
import {
  markAttendance,
  getAttendanceRecords,
  getAttendanceById,
  updateAttendance,
  getStudentAttendanceReport,
  getClassAttendanceReport
} from '../controllers/attendanceController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .post(protect, authorize('teacher'), markAttendance)
  .get(protect, getAttendanceRecords);

router
  .route('/:id')
  .get(protect, getAttendanceById)
  .put(protect, authorize('teacher'), updateAttendance);

router
  .route('/student/:studentId')
  .get(protect, getStudentAttendanceReport);

router
  .route('/class/:classId/report')
  .get(protect, getClassAttendanceReport);

export default router; 