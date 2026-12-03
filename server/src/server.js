const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const connectDB = require('./config/db');
const Project = require('./models/Project');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const { authRequired, adminRequired, optionalAuth, isAdminRole } = require('./middleware/auth');
const { validateProjectInput } = require('./services/projectInput');
const { getProjectMetrics } = require('./services/taskMetrics');
const publishedProjectFilter = {
    $or: [
        { reviewStatus: 'approved' },
        { reviewStatus: { $exists: false } }
    ]
};

const app = express();
const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be configured in production.');
}
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
    : process.env.NODE_ENV === 'production' ? [] : true;
app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '10kb' }));
app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({
        error: 'Too many requests. Please wait before trying again.'
    })
}));
app.use('/api/auth', authRoutes);
// ==========================================
// PROJECT ROUTES
// ==========================================
app.get('/api/projects', async (req, res) => {
    try {
        const projects = await Project.find(publishedProjectFilter).select('-joinRequests');
        res.status(200).json(projects);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch projects' });
    }
});

app.get('/api/projects/:id', optionalAuth, async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: "Project not found" });
        if (project.reviewStatus && project.reviewStatus !== 'approved' &&
            String(project.ownerId) !== req.user?.id && !isAdminRole(req.user?.role)) {
            return res.status(404).json({ error: 'Project not found' });
        }
        const data = project.toObject();
        if (String(project.ownerId) !== req.user?.id && !isAdminRole(req.user?.role)) {
            delete data.joinRequests;
        }
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Invalid ID format' });
    }
});

app.post('/api/projects', authRequired, async (req, res) => {
    try {
        const validation = validateProjectInput(req.body, { creating: true });
        if (validation.error) return res.status(400).json({ error: validation.error });
        const newProject = await Project.create({
            ...validation.value,
            ownerId: req.user.id,
            reviewStatus: 'pending'
        });
        res.status(201).json({
            message: 'Project submitted for admin approval.',
            project: newProject
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create project' });
    }
});

app.put('/api/projects/:id', authRequired, async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: "Project not found" });
        if (String(project.ownerId) !== req.user.id && !isAdminRole(req.user.role)) {
            return res.status(403).json({ error: 'You cannot edit this project.' });
        }
        const validation = validateProjectInput(req.body, { existingTasks: project.tasks });
        if (validation.error) return res.status(400).json({ error: validation.error });
        Object.assign(project, validation.value);
        await project.save();
        res.status(200).json(project);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update project' });
    }
});

app.get('/api/guide/dashboard', authRequired, adminRequired, async (req, res) => {
    try {
        const projects = await Project.find(publishedProjectFilter).select('-joinRequests');
        const now = new Date();
        res.status(200).json(projects.map(project => ({
            id: project._id,
            title: project.title,
            team: project.author,
            ...getProjectMetrics(project, now)
        })));
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch guide dashboard' });
    }
});

app.get('/api/admin/projects/pending', authRequired, adminRequired, async (req, res) => {
    try {
        const projects = await Project.find({ reviewStatus: 'pending' }).select('-joinRequests');
        res.status(200).json(projects);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch projects awaiting review' });
    }
});

app.patch('/api/admin/projects/:id/review', authRequired, adminRequired, async (req, res) => {
    try {
        const { decision } = req.body || {};
        if (!['approve', 'reject'].includes(decision)) {
            return res.status(400).json({ error: 'Choose approve or reject.' });
        }
        const project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: 'Project not found' });
        if (project.reviewStatus !== 'pending') {
            return res.status(409).json({ error: 'Only pending projects can be reviewed.' });
        }
        project.reviewStatus = decision === 'approve' ? 'approved' : 'rejected';
        await project.save();
        return res.status(200).json({
            message: decision === 'approve' ? 'Project approved.' : 'Project rejected.',
            project
        });
    } catch (error) {
        return res.status(500).json({ error: 'Failed to review project' });
    }
});

app.delete('/api/projects/:id', authRequired, async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: "Project not found" });
        if (String(project.ownerId) !== req.user.id && !isAdminRole(req.user.role)) {
            return res.status(403).json({ error: 'You cannot delete this project.' });
        }
        await project.deleteOne();
        res.status(200).json({ message: "Project deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete project' });
    }
});

// --- SHOW INTEREST ROUTE ---
app.post('/api/projects/:id/interest', authRequired, async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: 'Project not found' });
        if (project.reviewStatus && project.reviewStatus !== 'approved') {
            return res.status(404).json({ error: 'Project not found' });
        }

        const fields = ['name', 'cgpa', 'skills', 'semester', 'branch', 'experience', 'inspiration'];
        const application = req.body;
        if (!application || typeof application !== 'object' || Array.isArray(application) ||
            Object.keys(application).some(field => !fields.includes(field)) ||
            !fields.every(field => application[field] === undefined || typeof application[field] === 'string') ||
            !application.name?.trim() || !application.cgpa?.trim() || !application.skills?.trim() ||
            !application.inspiration?.trim() ||
            Object.values(application).some(value => typeof value === 'string' && value.length > 2000)) {
            return res.status(400).json({ error: 'Application fields are invalid or exceed the allowed length.' });
        }
        project.joinRequests.push(Object.fromEntries(
            fields.filter(field => application[field] !== undefined)
                .map(field => [field, application[field].trim()])
        ));
        await project.save();

        res.status(200).json({ message: "Application submitted successfully!" });
    } catch (error) {
        res.status(500).json({ error: 'Failed to submit application' });
    }
});

// ==========================================
// CONTACT US ROUTES
// ==========================================
const Contact = mongoose.models.Contact || mongoose.model('Contact', new mongoose.Schema({
    name: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, maxlength: 254 },
    message: { type: String, required: true, maxlength: 5000 },
    read: { type: Boolean, default: false },
    date: { type: Date, default: Date.now }
}));

app.post('/api/contact', async (req, res) => {
    try {
        const { name, email, message } = req.body || {};
        if (typeof name !== 'string' || !name.trim() || name.length > 100 ||
            typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            email.length > 254 || typeof message !== 'string' || !message.trim() || message.length > 5000) {
            return res.status(400).json({ error: 'Enter a name, valid email, and message (up to 5000 characters).' });
        }
        await Contact.create({ name: name.trim(), email: email.trim(), message: message.trim() });
        res.status(201).json({ message: 'Message sent successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to send message' });
    }
});

app.get('/api/contact', authRequired, adminRequired, async (req, res) => {
    try {
        const messages = await Contact.find().sort({ date: -1 });
        res.status(200).json(messages);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch messages' });
    }
});

app.put('/api/contact/:id', authRequired, adminRequired, async (req, res) => {
    try {
        await Contact.findByIdAndUpdate(req.params.id, { read: true });
        res.status(200).json({ message: 'Marked as read' });
    } catch (error) {
        res.status(500).json({ error: 'Update failed' });
    }
});

app.delete('/api/contact/:id', authRequired, adminRequired, async (req, res) => {
    try {
        await Contact.findByIdAndDelete(req.params.id);
        res.status(200).json({ message: 'Message deleted' });
    } catch (error) {
        res.status(500).json({ error: 'Delete failed' });
    }
});

if (require.main === module) {
    connectDB();
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

module.exports = app;