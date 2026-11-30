import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma.ts';
import { HttpError } from '../../utils/http-error.ts';
import { parse } from '../../utils/validate.ts';
import { loginInput, passwordResetInput, registerInput } from '../../schemas.ts';
import { signToken } from '../../utils/jwt.ts';
import { currentUser } from '../../middleware/auth.ts';
import { config } from '../../config/env.ts';

const publicUser = { id: true, email: true, name: true, role: true, createdAt: true } as const;

export async function register(req: Request, res: Response): Promise<void> {
  const input = parse(registerInput, req.body);
  const exists = await prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw HttpError.conflict('Пользователь с такой почтой уже есть');

  const user = await prisma.user.create({
    data: {
      email: input.email,
      name: input.name,
      passwordHash: await bcrypt.hash(input.password, config.bcryptRounds),
      role: 'USER',
    },
    select: publicUser,
  });

  res.status(201).json({
    data: { user, token: signToken({ sub: user.id, role: user.role }), tokenType: 'Bearer' },
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = parse(loginInput, req.body);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw HttpError.unauthorized('Неверная почта или пароль');
  }

  res.json({
    data: {
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      token: signToken({ sub: user.id, role: user.role }),
      tokenType: 'Bearer',
    },
  });
}

export async function me(_req: Request, res: Response): Promise<void> {
  const { sub } = currentUser(res);
  const user = await prisma.user.findUnique({ where: { id: sub }, select: publicUser });
  if (!user) throw HttpError.unauthorized('Пользователь больше не существует');
  res.json({ data: user });
}

export async function passwordReset(req: Request, res: Response): Promise<void> {
  const { email } = parse(passwordResetInput, req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  res.status(202).json({
    data: {
      sent: true,
      email,
      message: user
          ? 'Гоблин уже несёт свиток со ссылкой для сброса. Проверьте почту.'
          : 'Если такая почта зарегистрирована, письмо будет отправлено.',
    },
  });
}