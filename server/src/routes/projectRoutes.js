const express = require('express');
const router = express.Router();
const projectController = require('../controllers/projectController');
const { authRequired, optionalAuth } = require('../middleware/auth');

router.get('/', projectController.getAllProjects);
router.get('/:id', optionalAuth, projectController.getProjectById);
router.post('/', authRequired, projectController.createProject);
router.delete('/:id', authRequired, projectController.deleteProject);

// NEW ROUTE: Update a project
router.put('/:id', authRequired, projectController.updateProject);

module.exports = router;