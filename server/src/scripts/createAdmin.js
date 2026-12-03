const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const connectDB = require('../config/db');

async function createAdmin() {
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;
    if (typeof username !== 'string' || username.trim().length < 3 || username.trim().length > 40 ||
        typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
        throw new Error('Set ADMIN_USERNAME (3-40 characters) and ADMIN_PASSWORD (12-72 characters) in server/.env.');
    }

    await connectDB();
    const normalizedUsername = username.trim().toLowerCase();
    const existing = await User.findOne({ username: normalizedUsername });
    if (existing) {
        if (!['guide', 'admin'].includes(existing.role)) {
            throw new Error('That username is already registered as a student; choose a different ADMIN_USERNAME.');
        }
        existing.role = 'guide';
        existing.password = await bcrypt.hash(password, 12);
        await existing.save();
        console.log(`Admin password updated for "${existing.username}".`);
        return;
    }

    await User.create({
        username: normalizedUsername,
        password: await bcrypt.hash(password, 12),
        role: 'guide'
    });
    console.log(`Admin account "${username.trim()}" created.`);
}

createAdmin()
    .catch(error => {
        console.error('Admin setup failed:', error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    });
