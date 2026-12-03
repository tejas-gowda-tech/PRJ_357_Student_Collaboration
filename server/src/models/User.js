const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        minlength: 3,
        maxlength: 40
    },
    email: {
        type: String,
        lowercase: true,
        trim: true,
        maxlength: 254,
        unique: true,
        sparse: true
    },
    phoneNumber: {
        type: String,
        trim: true,
        unique: true,
        sparse: true
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    isEmailVerified: {
        type: Boolean,
        default: false
    },
    isPhoneVerified: {
        type: Boolean,
        default: false
    },
    signupOtpHash: { type: String, select: false },
    signupOtpExpiresAt: { type: Date, select: false },
    phoneSignupOtpHash: { type: String, select: false },
    phoneSignupOtpExpiresAt: { type: Date, select: false },
    passwordResetOtpHash: { type: String, select: false },
    passwordResetOtpExpiresAt: { type: Date, select: false },
    role: {
        type: String,
        enum: ['student', 'guide', 'admin'],
        default: 'student',
        required: true
    }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
