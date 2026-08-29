const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Mock Users Database
const users = [
    { id: 1, username: 'tejas', password: 'password123', role: 'student' },
    { id: 2, username: 'eshwar', password: 'password123', role: 'student' },
    { id: 99, username: 'guide', password: 'admin123', role: 'admin' }
];

// LOGIN ROUTE
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const user = users.find(u => u.username === username && u.password === password);
    
    if (user) {
        // Prototype Token format: "ID-ROLE"
        const token = `${user.id}-${user.role}`; 
        res.status(200).json({ 
            message: 'Login successful', 
            token, 
            user: { id: user.id, username: user.username, role: user.role } 
        });
    } else {
        res.status(401).json({ error: 'Invalid credentials' });
    }
});

// Mount Project Routes
const projectRoutes = require('./routes/projectRoutes');
app.use('/api/projects', projectRoutes);

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});