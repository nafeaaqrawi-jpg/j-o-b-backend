import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate';
import * as careerOpsController from '../controllers/careerOps.controller';

const router = Router();

// All career-ops routes require authentication + student role
router.use(requireAuth, requireRole('student'));

router.post('/rate-job', validate(careerOpsController.rateJobSchema), careerOpsController.rateJob);
router.post(
  '/generate-resume',
  validate(careerOpsController.generateResumeSchema),
  careerOpsController.generateResume,
);
router.get('/applications', careerOpsController.listApplications);
router.post(
  '/applications',
  validate(careerOpsController.createApplicationSchema),
  careerOpsController.createApplication,
);
router.patch(
  '/applications/:id',
  validate(careerOpsController.updateApplicationSchema),
  careerOpsController.updateApplication,
);
router.delete('/applications/:id', careerOpsController.deleteApplication);

export default router;
