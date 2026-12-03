let allProjects = [];

document.addEventListener('DOMContentLoaded', async () => {
    await updateNavbarForAuth();

    const container = document.getElementById('projects-container');
    const searchInput = document.getElementById('searchInput');
    if (!container) return;

    container.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h2 style="color: #fff;">Current Projects</h2>
            ${sessionStorage.getItem('token') ? '<a href="add-project.html" class="btn-primary" style="background-color: #6c8cff; color: #fff; text-decoration: none; padding: 10px 20px; border-radius: 20px; font-weight: bold;">+ Create Project</a>' : '<button id="createProjectLoginBtn" type="button" class="btn-primary" style="background-color: #6c8cff; color: #fff; border: 0; padding: 10px 20px; border-radius: 20px; font-weight: bold; cursor: pointer;">Log in to create a project</button>'}
        </div>
        <p id="loading-msg" style="color: #4cd9a0; text-align: center; font-weight: bold;">Loading projects from database...</p>
        <div id="project-list"></div>
    `;
    const createProjectLoginBtn = document.getElementById('createProjectLoginBtn');
    if (createProjectLoginBtn) {
        createProjectLoginBtn.addEventListener('click', () => document.getElementById('navLoginBtn').click());
    }

    try {
        const response = await fetch('http://localhost:3000/api/projects');
        const data = await response.json();
        document.getElementById('loading-msg').style.display = 'none';

        if (!Array.isArray(data)) {
            document.getElementById('project-list').innerHTML = '<p style="color: #ff6b7c; text-align: center; font-weight: bold;">Error: Database returned invalid data.</p>';
            return;
        }

        allProjects = data;
        renderProjects(allProjects);

        if (searchInput) {
            searchInput.addEventListener('input', event => {
                const searchTerm = event.target.value.toLowerCase();
                const filteredProjects = allProjects.filter(project => {
                    const titleMatch = (project.title || '').toLowerCase().includes(searchTerm);
                    const teamMatch = (project.author || project.team || '').toLowerCase().includes(searchTerm);
                    const skillMatch = project.skills && project.skills.some(skill =>
                        typeof skill === 'string' && skill.toLowerCase().includes(searchTerm)
                    );
                    return titleMatch || teamMatch || skillMatch;
                });
                renderProjects(filteredProjects);
            });
        }
    } catch (error) {
        const loadingMessage = document.getElementById('loading-msg');
        loadingMessage.textContent = 'Failed to connect to the backend server.';
        loadingMessage.style.color = '#ff6b7c';
    }
});

function renderProjects(projectsToRender) {
    const listContainer = document.getElementById('project-list');
    if (!listContainer) return;

    if (projectsToRender.length === 0) {
        listContainer.innerHTML = '<p style="color: rgba(255,255,255,0.5); text-align: center; padding: 20px;">No projects match your search.</p>';
        return;
    }

    const currentUserId = sessionStorage.getItem('userId');
    listContainer.innerHTML = projectsToRender.map(project => {
        const title = escapeHTML(project.title || 'Untitled Project');
        const team = escapeHTML(project.team || project.author || 'Unassigned Team');
        const status = escapeHTML(project.status || 'Looking for Members');
        const projectId = escapeHTML(project._id);
        const actionButtons = currentUserId && project.ownerId === currentUserId
            ? `<button onclick="deleteProject('${projectId}')" style="background: rgba(255,107,124,0.2); color: #ff6b7c; border: 1px solid #ff6b7c; padding: 5px 15px; border-radius: 15px; cursor: pointer; margin-left: 10px; font-weight: bold;">Delete</button>`
            : '';

        return `
            <div class="glass" style="padding: 20px; margin-bottom: 20px; border-radius: 10px;">
                <h3 style="color: #6c8cff; margin-bottom: 5px;">${title}</h3>
                <p style="color: var(--text-secondary); margin-bottom: 15px;">Team: ${team}</p>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="background: rgba(255,255,255,0.1); color: var(--text-secondary); padding: 5px 15px; border-radius: 15px; font-size: 0.9rem;">${status}</span>
                    <div style="display: flex; align-items: center;">
                        <a href="project.html?id=${projectId}" style="color: var(--text-secondary); text-decoration: none;">View Details &rarr;</a>
                        ${actionButtons}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function deleteProject(id) {
    if (!confirm('Are you sure you want to delete this project? This cannot be undone.')) return;
    try {
        const response = await fetch(`http://localhost:3000/api/projects/${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${sessionStorage.getItem('token')}` }
        });
        if (response.ok) {
            window.location.reload();
            return;
        }
        const error = await response.json();
        alert(`Failed to delete project: ${error.error || error.message || 'Unknown error'}`);
    } catch (error) {
        alert('Server connection error.');
    }
}

async function updateNavbarForAuth() {
    const loginBtn = document.getElementById('navLoginBtn');
    const signupBtn = document.getElementById('navSignupBtn');
    const displayName = document.getElementById('navDisplayName');
    const logoutBtn = document.getElementById('navLogoutBtn');
    const adminLink = document.getElementById('navAdminLink');
    if (!loginBtn || !signupBtn || !displayName || !logoutBtn || !adminLink) return;

    let user = null;
    const token = sessionStorage.getItem('token');
    if (token) {
        try {
            const response = await fetch('http://localhost:3000/api/auth/me', {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Session expired.');
            const data = await response.json();
            user = data.user;
            sessionStorage.setItem('userId', user.id);
            sessionStorage.setItem('userRole', user.role);
            sessionStorage.setItem('username', user.username);
        } catch (error) {
            ['token', 'userId', 'userRole', 'username'].forEach(key => sessionStorage.removeItem(key));
        }
    }

    loginBtn.style.display = user ? 'none' : 'inline';
    signupBtn.style.display = user ? 'none' : 'inline';
    displayName.textContent = user ? `Hi, ${user.username}` : '';
    displayName.style.display = user ? 'inline' : 'none';
    logoutBtn.style.display = user ? 'inline' : 'none';
    adminLink.style.display = user && ['guide', 'admin'].includes(user.role) ? 'inline' : 'none';
}
