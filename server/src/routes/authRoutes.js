const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { authRequired } = require('../middleware/auth');
const { createOtp, hashOtp, otpMatches, sendOtpEmail } = require('../services/authOtp');
const { sendPhoneOtp } = require('../services/authPhone');

const router = express.Router();
const otpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: 'Too many code attempts. Please wait before trying again.' })
});
const otpLifetime = 10 * 60 * 1000;
const validEmail = email => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPhone = phone => typeof phone === 'string' && /^\+[1-9]\d{7,14}$/.test(phone);

function duplicateFieldMessage(error, fallback) {
    const duplicateField = Object.keys(error.keyPattern || error.keyValue || {})[0];
    if (duplicateField === 'username') return 'That username is already taken.';
    if (duplicateField === 'email') return 'This email is already registered by another user.';
    if (duplicateField === 'phoneNumber') return 'That phone number is already registered by another user.';
    return fallback;
}

function createSession(user) {
    const secret = process.env.JWT_SECRET || 'development-only-change-this-secret';
    const token = jwt.sign(
        { role: user.role },
        secret,
        { subject: user._id.toString(), expiresIn: '2h' }
    );
    return {
        token,
        user: { id: user._id, username: user.username, role: user.role }
    };
}

router.post('/signup', async (req, res) => {
    try {
        const { username, email, password } = req.body || {};
        if (typeof username !== 'string' || username.trim().length < 3 || username.trim().length > 40 ||
            !validEmail(email) || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
            return res.status(400).json({ error: 'Enter a username (3-40 characters), valid email, and password (8-72 characters).' });
        }

        const normalizedUsername = username.trim().toLowerCase();
        const normalizedEmail = email.trim().toLowerCase();
        if (await User.findOne({ username: normalizedUsername })) {
            return res.status(409).json({ error: 'That username is already taken.' });
        }
        if (await User.findOne({ email: normalizedEmail })) {
            return res.status(409).json({ error: 'This email is already registered by another user.' });
        }

        const otp = createOtp();
        const user = new User({
            username: normalizedUsername,
            email: normalizedEmail,
            password: await bcrypt.hash(password, 12),
            signupOtpHash: hashOtp(otp),
            signupOtpExpiresAt: new Date(Date.now() + otpLifetime),
            role: 'student'
        });
        await sendOtpEmail(normalizedEmail, otp, 'signup');
        await user.save();
        return res.status(201).json({ message: 'Verification code sent to your email.' });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                error: duplicateFieldMessage(error, 'That username or email is already registered.')
            });
        }
        console.error('Signup failed:', error.message);
        return res.status(error.message.startsWith('SMTP email settings') ? 503 : 500).json({ error: 'Could not send a verification code. Try again or request a new code.' });
    }
});

router.post('/signup-phone', otpLimiter, async (req, res) => {
    try {
        const { username, phoneNumber, password } = req.body || {};
        if (typeof username !== 'string' || username.trim().length < 3 || username.trim().length > 40 ||
            !validPhone(phoneNumber) || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
            return res.status(400).json({ error: 'Enter a username (3-40 characters), phone in international format, and password (8-72 characters).' });
        }
        const normalizedUsername = username.trim().toLowerCase();
        if (await User.findOne({ username: normalizedUsername })) {
            return res.status(409).json({ error: 'That username is already taken.' });
        }
        if (await User.findOne({ phoneNumber })) {
            return res.status(409).json({ error: 'That phone number is already registered by another user.' });
        }

        const code = createOtp();
        const user = new User({
            username: normalizedUsername,
            phoneNumber,
            password: await bcrypt.hash(password, 12),
            phoneSignupOtpHash: hashOtp(code),
            phoneSignupOtpExpiresAt: new Date(Date.now() + otpLifetime),
            role: 'student'
        });
        await sendPhoneOtp(phoneNumber, code);
        await user.save();
        return res.status(201).json({ message: 'Verification code sent by SMS.' });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                error: duplicateFieldMessage(error, 'That username or phone number is already registered.')
            });
        }
        console.error('Phone signup failed:', error.message);
        return res.status(error.message.startsWith('Twilio ') || error.message.startsWith('Set a Twilio') ? 503 : 502)
            .json({ error: 'Could not send a verification code by SMS. Check the number or try again.' });
    }
});

router.post('/resend-phone-otp', otpLimiter, async (req, res) => {
    try {
        const { phoneNumber } = req.body || {};
        if (!validPhone(phoneNumber)) return res.status(400).json({ error: 'Enter a valid international phone number.' });
        const user = await User.findOne({ phoneNumber, isPhoneVerified: { $ne: true } });
        if (user) {
            const code = createOtp();
            await sendPhoneOtp(phoneNumber, code);
            user.phoneSignupOtpHash = hashOtp(code);
            user.phoneSignupOtpExpiresAt = new Date(Date.now() + otpLifetime);
            await user.save();
        }
        return res.json({ message: 'If an unverified account exists for that number, a new code has been sent.' });
    } catch (error) {
        console.error('Phone verification resend failed:', error.message);
        return res.status(502).json({ error: 'Could not send a new verification code by SMS.' });
    }
});

router.post('/verify-phone-signup', otpLimiter, async (req, res) => {
    try {
        const { phoneNumber, code } = req.body || {};
        if (!validPhone(phoneNumber) || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
            return res.status(400).json({ error: 'Enter your international phone number and six-digit code.' });
        }
        const user = await User.findOne({ phoneNumber }).select('+phoneSignupOtpHash +phoneSignupOtpExpiresAt');
        if (!user || user.isPhoneVerified || !user.phoneSignupOtpHash ||
            !otpMatches(code, user.phoneSignupOtpHash) || !user.phoneSignupOtpExpiresAt ||
            user.phoneSignupOtpExpiresAt <= new Date()) {
            return res.status(400).json({ error: 'The verification code is invalid or expired.' });
        }
        user.isPhoneVerified = true;
        user.phoneSignupOtpHash = undefined;
        user.phoneSignupOtpExpiresAt = undefined;
        await user.save();
        return res.json({ message: 'Phone number verified.', ...createSession(user) });
    } catch (error) {
        console.error('Phone signup verification failed:', error.message);
        return res.status(502).json({ error: 'Could not verify the phone number.' });
    }
});

router.post('/resend-signup-otp', otpLimiter, async (req, res) => {
    try {
        const { email } = req.body || {};
        if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
        const user = await User.findOne({ email: email.trim().toLowerCase(), isEmailVerified: { $ne: true } });
        if (user) {
            const otp = createOtp();
            user.signupOtpHash = hashOtp(otp);
            user.signupOtpExpiresAt = new Date(Date.now() + otpLifetime);
            await user.save();
            await sendOtpEmail(user.email, otp, 'signup');
        }
        return res.json({ message: 'If an unverified account exists for that email, a new code has been sent.' });
    } catch (error) {
        console.error('Signup code resend failed:', error.message);
        return res.status(503).json({ error: 'Could not send a new verification code.' });
    }
});

router.post('/verify-signup', otpLimiter, async (req, res) => {
    try {
        const { email, otp } = req.body || {};
        if (!validEmail(email) || typeof otp !== 'string' || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({ error: 'Enter your email and the six-digit verification code.' });
        }
        const user = await User.findOne({ email: email.trim().toLowerCase() })
            .select('+signupOtpHash +signupOtpExpiresAt');
        if (!user || user.isEmailVerified || !user.signupOtpHash ||
            !otpMatches(otp, user.signupOtpHash) || !user.signupOtpExpiresAt || user.signupOtpExpiresAt <= new Date()) {
            return res.status(400).json({ error: 'The verification code is invalid or expired.' });
        }
        user.isEmailVerified = true;
        user.signupOtpHash = undefined;
        user.signupOtpExpiresAt = undefined;
        await user.save();
        return res.json({ message: 'Email verified.', ...createSession(user) });
    } catch (error) {
        console.error('Signup verification failed:', error.message);
        return res.status(500).json({ error: 'Could not verify your email.' });
    }
});

router.post('/forgot-password', otpLimiter, async (req, res) => {
    try {
        const { email } = req.body || {};
        if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
        const user = await User.findOne({ email: email.trim().toLowerCase(), isEmailVerified: true });
        if (user) {
            const otp = createOtp();
            user.passwordResetOtpHash = hashOtp(otp);
            user.passwordResetOtpExpiresAt = new Date(Date.now() + otpLifetime);
            await user.save();
            await sendOtpEmail(user.email, otp, 'reset');
        }
        return res.json({ message: 'If a verified account exists for that email, a reset code has been sent.' });
    } catch (error) {
        console.error('Password reset request failed:', error.message);
        return res.status(503).json({ error: 'Could not send a password reset code.' });
    }
});

router.post('/reset-password', otpLimiter, async (req, res) => {
    try {
        const { email, otp, password } = req.body || {};
        if (!validEmail(email) || typeof otp !== 'string' || !/^\d{6}$/.test(otp) ||
            typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
            return res.status(400).json({ error: 'Enter a valid email, six-digit code, and password (8-72 characters).' });
        }
        const user = await User.findOne({ email: email.trim().toLowerCase(), isEmailVerified: true })
            .select('+passwordResetOtpHash +passwordResetOtpExpiresAt');
        if (!user || !user.passwordResetOtpHash || !otpMatches(otp, user.passwordResetOtpHash) ||
            !user.passwordResetOtpExpiresAt || user.passwordResetOtpExpiresAt <= new Date()) {
            return res.status(400).json({ error: 'The reset code is invalid or expired.' });
        }
        user.password = await bcrypt.hash(password, 12);
        user.passwordResetOtpHash = undefined;
        user.passwordResetOtpExpiresAt = undefined;
        await user.save();
        return res.json({ message: 'Password reset. You can now log in.' });
    } catch (error) {
        console.error('Password reset failed:', error.message);
        return res.status(500).json({ error: 'Could not reset your password.' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body || {};
        if (typeof username !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ error: 'Enter your username and password.' });
        }
        const user = await User.findOne({ username: username.trim().toLowerCase() }).select('+password');
        if (!user || !await bcrypt.compare(password, user.password)) {
            return res.status(401).json({ error: 'Invalid username or password.' });
        }
        if ((user.email && !user.isEmailVerified) || (user.phoneNumber && !user.isPhoneVerified)) {
            return res.status(403).json({ error: 'Verify your email before logging in.' });
        }
        return res.json({ message: 'Login successful.', ...createSession(user) });
    } catch (error) {
        console.error('Login failed:', error.message);
        return res.status(500).json({ error: 'Could not log in.' });
    }
});

router.get('/me', authRequired, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('username role');
        if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
        return res.json({ user: { id: user._id, username: user.username, role: user.role } });
    } catch (error) {
        console.error('Session lookup failed:', error.message);
        return res.status(500).json({ error: 'Could not verify the current session.' });
    }
});

module.exports = router;
