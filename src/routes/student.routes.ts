import { Router } from 'express';
import { validate } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import * as studentController from '../controllers/student.controller';

const router = Router();

// All student routes require authentication
router.use(requireAuth);

// Own profile — student-only write operations
router.get('/me', requireRole('student'), studentController.getMyProfile);
router.patch(
  '/me',
  requireRole('student'),
  validate(studentController.updateProfileSchema),
  studentController.updateMyProfile,
);

// Education entries
router.post(
  '/me/education',
  requireRole('student'),
  validate(studentController.addEducationSchema),
  studentController.addEducation,
);
router.delete('/me/education/:id', requireRole('student'), studentController.deleteEducation);

// Experience entries
router.post(
  '/me/experience',
  requireRole('student'),
  validate(studentController.addExperienceSchema),
  studentController.addExperience,
);
router.delete('/me/experience/:id', requireRole('student'), studentController.deleteExperience);

// Public profile — any authenticated user can view another student's profile
router.get('/:id', studentController.getStudentById);

export default router;
