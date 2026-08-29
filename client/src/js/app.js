document.addEventListener('DOMContentLoaded', () => {
    const projectListContainer = document.getElementById('project-list');
    const navLinks = document.getElementById('nav-links');
    const createProjectBtn = document.getElementById('createProjectBtn');
    const searchInput = document.getElementById('searchInput');
    
    let allProjects = []; // Store fetched projects here for searching

    // Auth Check
    const currentUser = JSON.parse(localStorage.getItem('user'));

    // Setup Expanded Navbar
    if (currentUser) {
        const roleBadge = currentUser.role === 'admin' ? '<span style="color: #ff6b7c;">(Admin)</span>' : '';
        navLinks.innerHTML = `
            <li><a href="index.html" class="active">Dashboard</a></li>
            <li><a href="#">About</a></li>
            <li><a href="#">Contact Us</a></li>
            <li><a href="#" style="color: #4cd9a0;">👤 ${currentUser.username} ${roleBadge}</a></li>
            <li><a href="#" id="logoutBtn" style="color: #ff6b7c; cursor: pointer;">Logout</a></li>
        `;
        document.getElementById('logoutBtn').addEventListener('click', () => {
            localStorage.clear();
            window.location.reload();
        });
    } else {
        navLinks.innerHTML = `
            <li><a href="index.html" class="active">Dashboard</a></li>
            <li><a href="#">About</a></li>
            <li><a href="#">Contact Us</a></li>
            <li><a href="login.html" style="color: var(--text-secondary);">Login</a></li>
            <li><a href="#" class="btn-primary" style="padding: 6px 15px; font-size: 0.9rem;">Sign Up</a></li>
        `;
        createProjectBtn.style.display = 'none';
    }

    // Fetch and Render Projects
    fetch('http://localhost:3000/api/projects')
        .then(res => res.json())
        .then(projects => {
            allProjects = projects; // Save for searching
            renderProjects(allProjects);
        });

    // SEARCH FUNCTIONALITY
    searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const filteredProjects = allProjects.filter(p => 
            p.title.toLowerCase().includes(searchTerm) || 
            p.author.toLowerCase().includes(searchTerm)
        );
        renderProjects(filteredProjects);
    });

    // Render Function
    function renderProjects(projectsToRender) {
        if (projectsToRender.length === 0) {
            projectListContainer.innerHTML = '<p style="color: #fff; text-align: center;">No projects found.</p>';
            return;
        }

        projectListContainer.innerHTML = '';
        projectsToRender.forEach(project => {
            const projectCard = document.createElement('div');
            projectCard.className = 'project-card glass';
            
            // Generate progress bar (default 0 if not set)
            const progress = project.progress || 0;
            
            let deleteBtn = '';
            if (currentUser && (currentUser.role === 'admin' || currentUser.id === project.ownerId)) {
                deleteBtn = `<button onclick="deleteProject(${project.id})" style="background: rgba(255, 107, 124, 0.2); color: #ff6b7c; border: 1px solid rgba(255, 107, 124, 0.4); padding: 8px 15px; border-radius: 4px; cursor: pointer; margin-left: 10px;">🗑️ Delete</button>`;
            }

            projectCard.innerHTML = `
                <div class="project-info" style="flex: 1;">
                    <h3 style="color: var(--accent);">${project.title}</h3>
                    <p style="margin-bottom: 10px;"><strong>Team:</strong> ${project.author}</p>
                    
                    <!-- Visual Progress Bar -->
                    <div style="width: 80%; background: rgba(255,255,255,0.1); border-radius: 10px; height: 8px; margin-bottom: 10px;">
                        <div style="width: ${progress}%; background: #4cd9a0; height: 100%; border-radius: 10px; transition: width 0.5s;"></div>
                    </div>
                    
                    <span class="status">${project.status}</span>
                </div>
                <div class="project-actions">
                    <a href="project.html?id=${project.id}" class="btn-secondary">View Details &rarr;</a>
                    ${deleteBtn}
                </div>
            `;
            projectListContainer.appendChild(projectCard);
        });
    }
});

// Global delete function
window.deleteProject = async function(id) {
    if (!confirm('Are you sure you want to delete this project?')) return;
    try {
        const response = await fetch(`http://localhost:3000/api/projects/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        if (response.ok) {
            window.location.reload();
        } else {
            alert('Failed to delete project.');
        }
    } catch (error) { console.error('Error:', error); }
};