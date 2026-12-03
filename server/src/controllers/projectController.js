const Project = require('../models/Project');
const { isAdminRole } = require('../middleware/auth');

// GET all projects
const getAllProjects = async (req, res) => {
    try {
        const projects = await Project.find().select('-joinRequests').sort({ createdAt: -1 });
        res.status(200).json(projects);
    } catch (error) {
        res.status(500).json({ error: 'Server error fetching projects' });
    }
};

// GET single project
const getProjectById = async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: 'Project not found' });
        const data = project.toObject();
        if (String(project.ownerId) !== req.user?.id && !isAdminRole(req.user?.role)) {
            delete data.joinRequests;
        }
        res.status(200).json(data);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

// CREATE project
const createProject = async (req, res) => {
    try {
        const { title, author, status, description, minCriteria, skills } = req.body;

        if (!title || !author || !status || !description || !minCriteria) {
            return res.status(400).json({ error: 'Missing required fields.' });
        }

        const project = await Project.create({
            title, author, status, ownerId: req.user.id, description, minCriteria, skills
        });
        res.status(201).json({ message: 'Project added!', project });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create project' });
    }
};

// DELETE project
const deleteProject = async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: 'Project not found' });
        if (String(project.ownerId) !== req.user.id && !isAdminRole(req.user.role)) {
            return res.status(403).json({ error: 'You cannot delete this project.' });
        }

        await project.deleteOne();
        return res.status(200).json({ message: 'Project deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

// UPDATE project
const updateProject = async (req, res) => {
    try {
        const { title, status, progress, guide, members, tasks } = req.body;
        let project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: 'Project not found' });
        if (String(project.ownerId) !== req.user.id && !isAdminRole(req.user.role)) {
            return res.status(403).json({ error: 'You cannot edit this project.' });
        }

        if (title !== undefined) project.title = title;
        if (status !== undefined) project.status = status;
        if (progress !== undefined) project.progress = parseInt(progress);
        if (guide !== undefined) project.guide = guide;
        if (members !== undefined) project.members = members;
        if (tasks !== undefined) project.tasks = tasks;

        await project.save();
        return res.status(200).json({ message: 'Project updated successfully', project });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

module.exports = { getAllProjects, getProjectById, createProject, deleteProject, updateProject };