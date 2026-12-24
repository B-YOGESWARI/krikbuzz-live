import * as Auth from '../services/authService.js';
import { requireObject, email, str } from '../utils/validate.js';
import { toPublicUser } from '../models/userModel.js';

export async function signup(req, res) {
  const body = requireObject(req.body);
  const result = await Auth.signup({
    email: email(body),
    password: str(body, 'password', { min: 8, max: 128, trim: false }),
    name: str(body, 'name', { min: 1, max: 50 }),
  });
  res.status(201).json(result);
}

export async function login(req, res) {
  const body = requireObject(req.body);
  const result = await Auth.login({ email: email(body), password: str(body, 'password', { min: 1, max: 128, trim: false }) });
  res.json(result);
}

export async function me(req, res) {
  res.json({ user: toPublicUser(req.user) });
}
