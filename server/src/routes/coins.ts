import { Router, Response } from 'express';
import { BAILOUT_AMOUNT, BAILOUT_THRESHOLD, DAILY_BONUS } from '../../../shared/types';
import {
  getTransactions,
  getUserById,
  setBailoutClaimed,
  setDailyBonusClaimed,
  updateCoins,
} from '../config/database';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authMiddleware);

router.get('/balance', async (req: AuthRequest, res: Response) => {
  const user = await getUserById(req.user!.userId);
  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy người dùng' });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  res.json({
    coins: user.coins,
    canClaimDaily: user.last_daily_bonus !== today,
    canClaimBailout: user.coins < BAILOUT_THRESHOLD && user.last_bailout !== today,
    bailoutUsedToday: user.last_bailout === today,
    bailoutAmount: BAILOUT_AMOUNT,
    bailoutThreshold: BAILOUT_THRESHOLD,
  });
});

router.post('/daily', async (req: AuthRequest, res: Response) => {
  const user = await getUserById(req.user!.userId);
  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy người dùng' });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  if (user.last_daily_bonus === today) {
    res.status(400).json({ error: 'Bạn đã nhận thưởng hàng ngày hôm nay rồi!' });
    return;
  }

  const newBalance = await updateCoins(
    user.id,
    DAILY_BONUS,
    'daily_bonus',
    'Điểm danh nhận thưởng hàng ngày'
  );
  await setDailyBonusClaimed(user.id, today);

  res.json({
    coins: newBalance,
    bonus: DAILY_BONUS,
    canClaimDaily: false,
    message: `Nhận thành công +${DAILY_BONUS.toLocaleString()} xu!`,
  });
});

router.post('/bailout', async (req: AuthRequest, res: Response) => {
  const user = await getUserById(req.user!.userId);
  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy người dùng' });
    return;
  }

  if (user.coins >= BAILOUT_THRESHOLD) {
    res.status(400).json({
      error: `Phao cứu sinh chỉ mở khi bạn còn dưới ${BAILOUT_THRESHOLD.toLocaleString()} xu`,
    });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  if (user.last_bailout === today) {
    res.status(400).json({
      error: 'Bạn đã dùng lượt phao cứu sinh hôm nay rồi, hãy quay lại vào ngày mai!',
    });
    return;
  }

  const newBalance = await updateCoins(
    user.id,
    BAILOUT_AMOUNT,
    'bailout',
    'Nhận phao cứu sinh khi hết xu'
  );
  await setBailoutClaimed(user.id, today);

  res.json({
    coins: newBalance,
    bonus: BAILOUT_AMOUNT,
    canClaimBailout: false,
    bailoutUsedToday: true,
    message: `Đã bơm phao cứu sinh +${BAILOUT_AMOUNT.toLocaleString()} xu!`,
  });
});

router.get('/history', async (req: AuthRequest, res: Response) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const transactions = await getTransactions(req.user!.userId, limit, offset);
  res.json({ transactions });
});

export default router;
