const crypto = require('crypto');
const nodemailer = require('nodemailer');

function createOtp() {
    return crypto.randomInt(0, 1000000).toString().padStart(6, '0');
}

function hashOtp(otp) {
    const secret = process.env.OTP_SECRET || process.env.JWT_SECRET || 'development-only-change-this-secret';
    return crypto.createHmac('sha256', secret).update(otp).digest('hex');
}

function otpMatches(otp, expectedHash) {
    if (typeof otp !== 'string' || !/^\d{6}$/.test(otp) || typeof expectedHash !== 'string') return false;
    const actualHash = Buffer.from(hashOtp(otp), 'hex');
    const storedHash = Buffer.from(expectedHash, 'hex');
    return actualHash.length === storedHash.length && crypto.timingSafeEqual(actualHash, storedHash);
}

async function sendOtpEmail(email, otp, purpose) {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    const from = process.env.SMTP_FROM || SMTP_USER;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !from) {
        throw new Error('SMTP email settings are incomplete.');
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: process.env.SMTP_SECURE === 'true',
        auth: { user: SMTP_USER, pass: SMTP_PASS }
    });
    const label = purpose === 'signup' ? 'verify your email' : 'reset your password';
    await transporter.sendMail({
        from: process.env.SMTP_FROM_NAME
            ? `"${process.env.SMTP_FROM_NAME}" <${from}>`
            : from,
        to: email,
        subject: purpose === 'signup' ? 'Verify your account' : 'Password reset code',
        text: `Use this code to ${label}: ${otp}. It expires in 10 minutes. If you did not request this, ignore this email.`
    });
}

module.exports = { createOtp, hashOtp, otpMatches, sendOtpEmail };