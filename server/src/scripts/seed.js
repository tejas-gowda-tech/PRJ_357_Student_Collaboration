const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Project = require('../models/Project');
const connectDB = require('../config/db');

async function seed() {
    await connectDB();
    const existingCount = await Project.countDocuments();
    if (existingCount > 0) {
        console.log(`Seed skipped: ${existingCount} project(s) already exist.`);
        return;
    }

    await Project.create([
        {
            title: 'Campus Sustainability Portal',
            author: 'Green Campus Team',
            description: 'A student platform for tracking campus sustainability initiatives.',
            status: 'In Progress',
            skills: ['Full Stack Developer', 'UI/UX Designer'],
            ownerId: 'seed-student',
            members: [{ name: 'Asha', skill: 'Frontend Developer' }],
            tasks: [
                { name: 'Build the project dashboard', status: 'In Progress', assignee: 'Asha', dueDate: new Date(Date.now() + 7 * 86400000) },
                { name: 'Collect initial requirements', status: 'Done', assignee: 'Unassigned', dueDate: new Date(Date.now() - 86400000) }
            ]
        },
        {
            title: 'Peer Learning Match',
            author: 'Learning Tools Team',
            description: 'A matching tool to help students form study and project groups.',
            status: 'Looking for Members',
            skills: ['Python Dev.', 'Data Scientist'],
            ownerId: 'seed-student'
        }
    ]);
    console.log('Seeded two sample projects.');
}

seed()
    .catch(error => {
        console.error('Seed failed:', error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
