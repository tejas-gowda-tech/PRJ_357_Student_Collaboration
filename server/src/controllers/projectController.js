// Mock Database (Members are now objects with ID, Name, and Skill)
let projects = [
    { 
        id: 1, 
        title: 'AI-Based Study Planner', 
        author: 'Team Alpha', 
        status: 'In Progress', 
        ownerId: 1, 
        progress: 20, 
        guide: 'Dr. Smith', 
        members: [{ id: 101, name: 'Tejas', skill: 'Frontend Developer' }] 
    },
    { 
        id: 2, 
        title: 'Campus Navigation App', 
        author: 'Team Beta', 
        status: 'Completed', 
        ownerId: 2, 
        progress: 100, 
        guide: 'Prof. John', 
        members: [{ id: 102, name: 'Eshwar', skill: 'Backend Developer' }] 
    }
];

const getAllProjects = (req, res) => res.status(200).json(projects);

const getProjectById = (req, res) => {
    const project = projects.find(p => p.id === parseInt(req.params.id));
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.status(200).json(project);
};

const createProject = (req, res) => {
    const { title, author, status } = req.body;
    const token = req.headers['authorization'];
    const ownerId = token ? parseInt(token.split(' ')[1].split('-')[0]) : null;

    if (!title || !author || !status || !ownerId) {
        return res.status(400).json({ error: 'Missing fields or unauthorized.' });
    }

    const newProject = { 
        id: projects.length + 1, 
        title, 
        author, 
        status, 
        ownerId,
        progress: 0,
        guide: 'Not Assigned',
        members: [] // Empty array for new projects
    };
    projects.push(newProject);
    res.status(201).json({ message: 'Project added!', project: newProject });
};

const deleteProject = (req, res) => {
    const projectId = parseInt(req.params.id);
    const token = req.headers['authorization'];
    
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    const authData = token.split(' ')[1].split('-');
    const userId = parseInt(authData[0]);
    const userRole = authData[1];

    const project = projects.find(p => p.id === projectId);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    if (userRole === 'admin' || project.ownerId === userId) {
        projects = projects.filter(p => p.id !== projectId);
        return res.status(200).json({ message: 'Project deleted successfully' });
    } else {
        return res.status(403).json({ error: 'Forbidden' });
    }
};

// --- UPDATED UPDATE FUNCTION ---
const updateProject = (req, res) => {
    const projectId = parseInt(req.params.id);
    const { title, status, progress, guide, members } = req.body;
    const token = req.headers['authorization'];

    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    const authData = token.split(' ')[1].split('-');
    const userId = parseInt(authData[0]);
    const userRole = authData[1];

    let project = projects.find(p => p.id === projectId);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    if (userRole === 'admin' || project.ownerId === userId) {
        // Update whichever fields were sent in the request
        if (title !== undefined) project.title = title;
        if (status !== undefined) project.status = status;
        if (progress !== undefined) project.progress = parseInt(progress);
        if (guide !== undefined) project.guide = guide;
        if (members !== undefined) project.members = members; // Replaces the whole array
        
        return res.status(200).json({ message: 'Project updated successfully', project });
    } else {
        return res.status(403).json({ error: 'Forbidden: You do not own this project.' });
    }
};

module.exports = { getAllProjects, getProjectById, createProject, deleteProject, updateProject };