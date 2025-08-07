import express from 'express';
import * as subjectController from '../controllers/SubjectController.js';
import { protect, restrictTo } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { subjectValidation } from '../validations/subjectValidation.js';

const router = express.Router();

// Protect all routes after this middleware
router.use(protect);

// Routes accessible by admin and teachers
router.use(restrictTo('admin', 'teacher'));

router
  .route('/')
  .post(
    validateRequest(subjectValidation.createSubject),
    subjectController.createSubject
  )
  .get(
    validateRequest(subjectValidation.getSubjects),
    subjectController.getAllSubjects
  );

router
  .route('/:id')
  .get(subjectController.getSubject)
  .patch(
    validateRequest(subjectValidation.updateSubject),
    subjectController.updateSubject
  )
  .delete(restrictTo('admin'), subjectController.deleteSubject);

// Stats and resources routes
router.get('/:id/stats', subjectController.getSubjectStats);
router.get('/:id/resources', subjectController.getSubjectResources);
router.post(
  '/:id/resources',
  validateRequest(subjectValidation.addResource),
  subjectController.addSubjectResource
);
router.delete(
  '/:id/resources/:resourceId',
  subjectController.removeSubjectResource
);

export default router; 