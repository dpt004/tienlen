import { Router, Response } from 'express';
import { getLeaderboard } from '../config/database';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/leaderboard', authMiddleware, async (_req: AuthRequest, res: Response) => {
  const leaderboard = await getLeaderboard(30);
  res.json({ leaderboard });
});

export default router;
