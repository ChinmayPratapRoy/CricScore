import bcrypt from 'bcryptjs';
import { z } from 'zod';
import User from '../models/User.js';
import Match from '../models/Match.js';
import { signToken } from '../middleware/auth.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be 2 to 40 characters.').max(40, 'Name must be 2 to 40 characters.'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(72),
  role: z.enum(['batter', 'bowler', 'all-rounder', 'wicketkeeper']).optional(),
  battingStyle: z.enum(['right-hand', 'left-hand']).optional(),
  bowlingArm: z.enum(['right-arm', 'left-arm']).optional(),
  bowlingStyle: z.enum(['fast', 'medium', 'off-spin', 'leg-spin', 'orthodox', 'chinaman', 'none']).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.').max(72),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be 2 to 40 characters.').max(40, 'Name must be 2 to 40 characters.'),
  role: z.enum(['batter', 'bowler', 'all-rounder', 'wicketkeeper']),
  battingStyle: z.enum(['right-hand', 'left-hand']),
  bowlingArm: z.enum(['right-arm', 'left-arm']),
  bowlingStyle: z.enum(['fast', 'medium', 'off-spin', 'leg-spin', 'orthodox', 'chinaman', 'none']),
});

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function register(req, res, next) {
  try {
    const { name, email, password, role, battingStyle, bowlingArm, bowlingStyle } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: role || 'all-rounder',
      battingStyle: battingStyle || 'right-hand',
      bowlingArm: bowlingArm || 'right-arm',
      bowlingStyle: bowlingStyle || 'medium',
    });

    // Auto-link any joined-via-link match player entries with the exact same name (case-insensitive)
    const nameRegex = new RegExp(`^${escapeRegex(name)}$`, 'i');
    await Match.updateMany(
      { 'teams.A': { $elemMatch: { name: nameRegex, linkedUserId: null } } },
      { $set: { 'teams.A.$[p].linkedUserId': user._id } },
      { arrayFilters: [{ 'p.name': nameRegex, 'p.linkedUserId': null }] }
    );
    await Match.updateMany(
      { 'teams.B': { $elemMatch: { name: nameRegex, linkedUserId: null } } },
      { $set: { 'teams.B.$[p].linkedUserId': user._id } },
      { arrayFilters: [{ 'p.name': nameRegex, 'p.linkedUserId': null }] }
    );

    const token = signToken(user);
    return res.status(201).json({ token, user: user.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const token = signToken(user);
    return res.json({ token, user: user.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.json({ user: req.user.toPublicJSON() });
}

export async function updateProfile(req, res, next) {
  try {
    const { name, role, battingStyle, bowlingArm, bowlingStyle } = req.body;
    req.user.name = name;
    req.user.role = role;
    req.user.battingStyle = battingStyle;
    req.user.bowlingArm = bowlingArm;
    req.user.bowlingStyle = bowlingStyle;
    await req.user.save();
    return res.json({ user: req.user.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
}
