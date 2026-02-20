import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { UserModel } from '../models/User';
import { PasswordResetTokenModel } from '../models/PasswordResetToken';
import { PasswordlessTokenModel } from '../models/PasswordlessToken';
import { generateAccessToken, generateRefreshToken } from '../services/jwt';
import { EmailService } from '../services/email';
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimit';
import db from '../utils/db';
const router = Router();
const userModel = new UserModel(db);
const passwordResetTokenModel = new PasswordResetTokenModel(db);
const passwordlessTokenModel = new PasswordlessTokenModel(db);
const emailService = new EmailService();
// Helper to hash email
async function hashEmail(email) {
    const encoder = new TextEncoder();
    const data = encoder.encode(email.toLowerCase().trim());
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
// Password validation
const passwordValidation = body('password')
    .isLength({ min: 12 })
    .withMessage('Password must be at least 12 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number');
// POST /auth/signup
router.post('/signup', authLimiter, [
    body('email').isEmail().normalizeEmail(),
    passwordValidation,
    body('accountType').isIn(['local', 'cloud']),
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { email, password, accountType } = req.body;
        const emailHash = await hashEmail(email);
        const existingUser = await userModel.findByEmailHash(emailHash);
        if (existingUser) {
            return res.status(409).json({ error: 'Email already registered' });
        }
        const user = await userModel.create({ email, password, accountType });
        if (accountType === 'cloud') {
            const token = generateAccessToken({
                userId: user.id,
                emailHash: user.email_hash,
                accountType: user.account_type,
            });
            const refreshToken = generateRefreshToken({
                userId: user.id,
                emailHash: user.email_hash,
                accountType: user.account_type,
            });
            return res.status(201).json({
                token,
                refreshToken,
                userId: user.id,
                accountType: user.account_type,
            });
        }
        // Local-only account
        return res.status(201).json({
            userId: user.id,
            accountType: user.account_type,
            message: 'Local account created successfully',
        });
    }
    catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /auth/login
router.post('/login', authLimiter, [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { email, password } = req.body;
        const emailHash = await hashEmail(email);
        const user = await userModel.findByEmailHash(emailHash);
        if (!user || user.account_type === 'local') {
            // Don't reveal if email exists for security
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        // Check if account is locked
        if (user.locked_until && user.locked_until > new Date()) {
            return res.status(423).json({ error: 'Account is temporarily locked' });
        }
        const isValid = await userModel.verifyPassword(user, password);
        if (!isValid) {
            await userModel.incrementFailedAttempts(user.id);
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        // Reset failed attempts on successful login
        await userModel.resetFailedAttempts(user.id);
        const token = generateAccessToken({
            userId: user.id,
            emailHash: user.email_hash,
            accountType: user.account_type,
        });
        const refreshToken = generateRefreshToken({
            userId: user.id,
            emailHash: user.email_hash,
            accountType: user.account_type,
        });
        res.json({
            token,
            refreshToken,
            expiresIn: 900, // 15 minutes in seconds
        });
    }
    catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /auth/refresh
router.post('/refresh', async (req, res) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(400).json({ error: 'Refresh token required' });
        }
        // Verify refresh token (import verifyRefreshToken)
        const { verifyRefreshToken } = await import('../services/jwt');
        const payload = verifyRefreshToken(refreshToken);
        const user = await userModel.findById(payload.userId);
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }
        const newToken = generateAccessToken({
            userId: user.id,
            emailHash: user.email_hash,
            accountType: user.account_type,
        });
        res.json({
            token: newToken,
            expiresIn: 900,
        });
    }
    catch (error) {
        res.status(401).json({ error: 'Invalid refresh token' });
    }
});
// POST /auth/request-password-reset
router.post('/request-password-reset', passwordResetLimiter, [body('email').isEmail().normalizeEmail()], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { email } = req.body;
        const emailHash = await hashEmail(email);
        const user = await userModel.findByEmailHash(emailHash);
        // Don't reveal if email exists for security
        if (user && user.account_type === 'cloud') {
            const token = await passwordResetTokenModel.create(user.id);
            await emailService.sendPasswordResetEmail(email, token);
        }
        // Always return success to prevent email enumeration
        res.json({ message: 'If the email exists, a reset link has been sent' });
    }
    catch (error) {
        console.error('Password reset request error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /auth/reset-password
router.post('/reset-password', [
    body('token').notEmpty(),
    passwordValidation,
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { token, newPassword } = req.body;
        const resetToken = await passwordResetTokenModel.findByToken(token);
        if (!resetToken) {
            return res.status(400).json({ error: 'Invalid or expired token' });
        }
        await userModel.updatePassword(resetToken.user_id, newPassword);
        await passwordResetTokenModel.markAsUsed(token);
        res.json({ message: 'Password reset successful' });
    }
    catch (error) {
        console.error('Password reset error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /auth/passwordless/request
router.post('/passwordless/request', authLimiter, [body('email').isEmail().normalizeEmail()], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { email } = req.body;
        const emailHash = await hashEmail(email);
        const user = await userModel.findByEmailHash(emailHash);
        if (!user || user.account_type === 'local') {
            // Don't reveal if email exists
            return res.json({ message: 'If the email exists, a code has been sent' });
        }
        const code = await passwordlessTokenModel.create(user.id);
        await emailService.sendPasswordlessCode(email, code);
        res.json({ message: 'If the email exists, a code has been sent' });
    }
    catch (error) {
        console.error('Passwordless request error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /auth/passwordless/verify
router.post('/passwordless/verify', authLimiter, [
    body('email').isEmail().normalizeEmail(),
    body('code').isLength({ min: 6, max: 6 }),
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { email, code } = req.body;
        const token = await passwordlessTokenModel.findByCode(code);
        if (!token) {
            return res.status(401).json({ error: 'Invalid or expired code' });
        }
        const user = await userModel.findById(token.user_id);
        if (!user) {
            return res.status(401).json({ error: 'Invalid code' });
        }
        const emailHash = await hashEmail(email);
        if (user.email_hash !== emailHash) {
            return res.status(401).json({ error: 'Invalid code' });
        }
        await passwordlessTokenModel.markAsUsed(code);
        const accessToken = generateAccessToken({
            userId: user.id,
            emailHash: user.email_hash,
            accountType: user.account_type,
        });
        const refreshToken = generateRefreshToken({
            userId: user.id,
            emailHash: user.email_hash,
            accountType: user.account_type,
        });
        res.json({
            token: accessToken,
            refreshToken,
            expiresIn: 900,
        });
    }
    catch (error) {
        console.error('Passwordless verify error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
export default router;
