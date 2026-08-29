let currentProject = {};
let isOwner = false;

document.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const projectId = urlParams.get('id');
    const currentUser = JSON.parse(localStorage.getItem('user'));

    if (!projectId) {
        document.getElementById('project-details-container').innerHTML = '<p style="text-align: center;">No project ID provided.</p>';
        return;
    }

    try {
        const response = await fetch(`http://localhost:3000/api/projects/${projectId}`);
        if (!response.ok) throw new Error('Project not found');
        currentProject = await response.json();
        
        // Ensure arrays exist
        if (!currentProject.members) currentProject.members = [];

        isOwner = currentUser && (currentUser.id === currentProject.ownerId || currentUser.role === 'admin');
        
        renderProjectDetails();

    } catch (error) {
        document.getElementById('project-details-container').innerHTML = '<p style="color: #ff6b7c; text-align: center;">Error loading project.</p>';
    }
});

// --- RENDER FUNCTION ---
function renderProjectDetails() {
    const container = document.getElementById('project-details-container');
    
    // Generate Team Members HTML
    let membersHTML = currentProject.members.length === 0 ? 
        '<p style="color: var(--text-secondary); font-style: italic;">No team members added yet.</p>' : '';
    
    currentProject.members.forEach(member => {
        let actionButtons = isOwner ? `
            <div class="member-actions">
                <button class="icon-btn" onclick="editMember(${member.id})" title="Edit">✏️</button>
                <button class="icon-btn danger" onclick="deleteMember(${member.id})" title="Remove">🗑️</button>
            </div>
        ` : '';

        membersHTML += `
            <div class="member-card">
                <div class="member-info">
                    <h4>${member.name}</h4>
                    <span class="skill-badge">${member.skill}</span>
                </div>
                ${actionButtons}
            </div>
        `;
    });

    container.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 2rem;">
            <h2 style="color: #fff; font-size: 2rem;">Project Configuration</h2>
            <span class="status" style="font-size: 1rem; padding: 5px 15px;">${currentProject.status}</span>
        </div>

        <!-- FORM LAYOUT FOR PROJECT DETAILS -->
        <div class="glass" style="padding: 1.5rem; border-radius: 8px; margin-bottom: 2rem;">
            ${createEditRow('title', 'Project Title', currentProject.title, 'text')}
            ${createEditRow('status', 'Current Status', currentProject.status, 'select')}
            ${createEditRow('progress', 'Progress (%)', currentProject.progress, 'number')}
            ${createEditRow('guide', 'Project Guide', currentProject.guide, 'text')}
        </div>

        <!-- TEAM MEMBERS SECTION -->
        <div class="glass" style="padding: 1.5rem; border-radius: 8px; margin-bottom: 2rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                <h3 style="color: #fff;">Team Members</h3>
                ${isOwner ? `<button class="btn-primary" onclick="showAddMemberForm()" style="padding: 6px 12px; font-size: 0.85rem;">+ Add Member</button>` : ''}
            </div>
            
            <!-- Inline Form for adding/editing members (Hidden by default) -->
            <div id="memberFormContainer" style="display: none; background: rgba(255,255,255,0.05); padding: 15px; border-radius: 8px; margin-bottom: 15px; border: 1px dashed var(--accent);">
                <input type="hidden" id="memberIdInput">
                <div style="display: flex; gap: 10px; margin-bottom: 10px;">
                    <input type="text" id="memberNameInput" placeholder="Name" class="inline-input">
                    <input type="text" id="memberSkillInput" placeholder="Designation / Skill" class="inline-input">
                </div>
                <button class="btn-primary" onclick="saveMember()" style="padding: 5px 10px;">Save Member</button>
                <button class="btn-secondary" onclick="hideMemberForm()" style="padding: 5px 10px;">Cancel</button>
            </div>

            <!-- Member List -->
            <div id="members-list">
                ${membersHTML}
            </div>
        </div>
    `;
}

// --- HELPER: Create an editable row ---
function createEditRow(fieldKey, label, value, type) {
    let displayValue = value || 'Not Assigned';
    if(fieldKey === 'progress') displayValue += '%';

    let editIcon = isOwner ? `<button class="icon-btn" onclick="toggleEditMode('${fieldKey}')" title="Edit">✏️</button>` : '';

    return `
        <div class="edit-row" id="row-${fieldKey}">
            <div class="edit-label">${label}</div>
            <div class="edit-value" id="display-${fieldKey}">
                ${displayValue} ${editIcon}
            </div>
            
            <!-- Hidden Edit Form -->
            <div class="edit-value" id="edit-${fieldKey}" style="display: none;">
                ${type === 'select' ? `
                    <select id="input-${fieldKey}" class="inline-input">
                        <option value="Looking for Members" ${value === 'Looking for Members' ? 'selected' : ''}>Looking for Members</option>
                        <option value="In Progress" ${value === 'In Progress' ? 'selected' : ''}>In Progress</option>
                        <option value="Completed" ${value === 'Completed' ? 'selected' : ''}>Completed</option>
                    </select>
                ` : `
                    <input type="${type}" id="input-${fieldKey}" value="${value}" class="inline-input" ${type === 'number' ? 'min="0" max="100"' : ''}>
                `}
                <button class="icon-btn" onclick="saveField('${fieldKey}')" style="color: #4cd9a0;" title="Save">✔️</button>
                <button class="icon-btn danger" onclick="cancelEditMode('${fieldKey}')" title="Cancel">✖️</button>
            </div>
        </div>
    `;
}

// --- INLINE EDITING LOGIC ---
window.toggleEditMode = function(fieldKey) {
    document.getElementById(`display-${fieldKey}`).style.display = 'none';
    document.getElementById(`edit-${fieldKey}`).style.display = 'flex';
};

window.cancelEditMode = function(fieldKey) {
    document.getElementById(`display-${fieldKey}`).style.display = 'flex';
    document.getElementById(`edit-${fieldKey}`).style.display = 'none';
};

window.saveField = async function(fieldKey) {
    const newValue = document.getElementById(`input-${fieldKey}`).value;
    currentProject[fieldKey] = newValue; // Update local state
    
    // Save to backend
    await updateProjectInBackend({ [fieldKey]: newValue });
    renderProjectDetails(); // Re-render UI
};

// --- TEAM MEMBER LOGIC ---
window.showAddMemberForm = function() {
    document.getElementById('memberIdInput').value = '';
    document.getElementById('memberNameInput').value = '';
    document.getElementById('memberSkillInput').value = '';
    document.getElementById('memberFormContainer').style.display = 'block';
};

window.hideMemberForm = function() {
    document.getElementById('memberFormContainer').style.display = 'none';
};

window.saveMember = async function() {
    const id = document.getElementById('memberIdInput').value;
    const name = document.getElementById('memberNameInput').value.trim();
    const skill = document.getElementById('memberSkillInput').value.trim();

    if (!name || !skill) return alert("Please provide both name and skill.");

    if (id) {
        // Editing existing member
        const memberIndex = currentProject.members.findIndex(m => m.id == id);
        if(memberIndex > -1) {
            currentProject.members[memberIndex] = { id: parseInt(id), name, skill };
        }
    } else {
        // Adding new member
        const newId = Date.now(); // Generate a random ID
        currentProject.members.push({ id: newId, name, skill });
    }

    await updateProjectInBackend({ members: currentProject.members });
    renderProjectDetails();
};

window.editMember = function(memberId) {
    const member = currentProject.members.find(m => m.id === memberId);
    if (!member) return;
    
    document.getElementById('memberIdInput').value = member.id;
    document.getElementById('memberNameInput').value = member.name;
    document.getElementById('memberSkillInput').value = member.skill;
    document.getElementById('memberFormContainer').style.display = 'block';
};

window.deleteMember = async function(memberId) {
    if (!confirm('Remove this team member?')) return;
    
    currentProject.members = currentProject.members.filter(m => m.id !== memberId);
    await updateProjectInBackend({ members: currentProject.members });
    renderProjectDetails();
};

// --- API CALL UTILITY ---
async function updateProjectInBackend(payload) {
    try {
        const response = await fetch(`http://localhost:3000/api/projects/${currentProject.id}`, {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            alert('Failed to save updates to the server. You may not be authorized.');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Server connection error.');
    }
}