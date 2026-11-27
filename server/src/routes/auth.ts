import bcrypt from 'bcryptjs';
import { Router, Response } from 'express';
import {
  createUser,
  getUserByEmail,
  getUserById,
  getUserByUsername,
  toSafeUser,
} from '../config/database';
import { authMiddleware, AuthRequest, signToken } from '../middleware/auth';

const router = Router();

router.post('/register', async (req, res: Response) => {
  try {
    const username = String(req.body?.username || '').trim();
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || username.length < 3 || username.length > 20) {
      res.status(400).json({ error: 'Tên đăng nhập phải từ 3 đến 20 ký tự' });
      return;
    }
    if (rawEmail && !rawEmail.includes('@')) {
      res.status(400).json({ error: 'Email không hợp lệ' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự' });
      return;
    }

    if (await getUserByUsername(username)) {
      res.status(409).json({ error: 'Tên đăng nhập đã tồn tại' });
      return;
    }

    const email = rawEmail || `${username.toLowerCase()}@tienlen.local`;
    if (await getUserByEmail(email)) {
      res.status(409).json({ error: rawEmail ? 'Email đã được sử dụng' : 'Tên đăng nhập đã tồn tại' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const dbUser = await createUser(username, email, passwordHash);
    const user = toSafeUser(dbUser);
    const token = signToken({ userId: user.id, username: user.username });

    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi đăng ký' });
  }
});

router.post('/login', async (req, res: Response) => {
  try {
    const identifier = String(req.body?.username || req.body?.email || '').trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu' });
      return;
    }

    const dbUser =
      (await getUserByUsername(identifier)) ||
      (identifier.includes('@') ? await getUserByEmail(identifier.toLowerCase()) : undefined);
    if (!dbUser) {
      res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng' });
      return;
    }

    const valid = await bcrypt.compare(password, dbUser.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng' });
      return;
    }

    const user = toSafeUser(dbUser);
    const token = signToken({ userId: user.id, username: user.username });

    res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi đăng nhập' });
  }
});

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  const dbUser = await getUserById(req.user!.userId);
  if (!dbUser) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản' });
    return;
  }
  res.json({ user: toSafeUser(dbUser) });
});

export default router;
