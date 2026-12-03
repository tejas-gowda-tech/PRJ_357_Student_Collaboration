const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 200 },
    status: { type: String, enum: ['To Do', 'In Progress', 'Done'], default: 'To Do' },
    assignee: { type: String, default: 'Unassigned' },
    dueDate: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now }
}, { _id: false });

const projectSchema = new mongoose.Schema({
    title: { type: String, required: true },
    author: { type: String, required: true },
    description: { type: String },
    minCriteria: { type: String }, // We will use this for CGPA
    status: { type: String, default: 'Looking for Members' },
    reviewStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
    skills: { type: [String], default: [] },
    ownerId: { type: String, required: false },
    
    members: [{
        name: String,
        skill: String,
        semester: String,
        branch: String,
        skills: String,
        experience: String,
        cgpa: String
    }],
    tasks: { type: [taskSchema], default: [] },
    // NEW: Store student applications here
    joinRequests: [{
        name: String,
        cgpa: String,
        skills: String,
        semester: String,
        branch: String,
        experience: String,
        inspiration: String,
        date: { type: Date, default: Date.now }
    }]
});

module.exports = mongoose.model('Project', projectSchema);