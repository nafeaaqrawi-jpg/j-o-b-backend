import { Router } from 'express';
import authRoutes from './auth.routes';
import studentRoutes from './student.routes';
import directoryRoutes from './directory.routes';
import connectionRoutes from './connection.routes';
import messageRoutes from './message.routes';
import coffeeChatRoutes from './coffeeChat.routes';
import careerOpsRoutes from './careerOps.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/students', studentRoutes);
router.use('/directory', directoryRoutes);
router.use('/connections', connectionRoutes);
router.use('/messages', messageRoutes);
router.use('/coffee-chats', coffeeChatRoutes);
router.use('/career-ops', careerOpsRoutes);

export default router;
