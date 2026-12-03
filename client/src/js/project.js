document.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const projectId = urlParams.get('id');
    
    if (!projectId) return;

    const currentUserId = sessionStorage.getItem('userId');
    const userRole = sessionStorage.getItem('userRole');

    let currentProjectData = null; 
    let assigneeOptions = '<option value="Unassigned">Unassigned</option>'; // Store options globally for the edit modal

    try {
        const response = await fetch(`http://localhost:3000/api/projects/${projectId}`, {
            headers: sessionStorage.getItem('token')
                ? { Authorization: `Bearer ${sessionStorage.getItem('token')}` }
                : {}
        });
        if (!response.ok) throw new Error("Backend failed to fetch project");
        currentProjectData = await response.json();

        document.getElementById('loading-state').style.display = 'none';
        document.getElementById('project-content').style.display = 'block';

        const isOwner = currentProjectData.ownerId === currentUserId;
        const isAdmin = userRole === 'admin' || userRole === 'guide';
        const canManageProject = isOwner || isAdmin;

        // 1. Populate Header Elements
        document.getElementById('p-title').textContent = currentProjectData.title || "Untitled Project";
        document.getElementById('p-description').textContent = currentProjectData.description || "No description provided.";
        document.getElementById('p-team').textContent = currentProjectData.author || "Unassigned";
        document.getElementById('p-status').textContent = currentProjectData.status || "Looking for Members";

        // 2. Setup Show Interest Application
        if (currentUserId && !isOwner && !isAdmin) {
            const interestBtn = document.getElementById('interestBtn');
            const applicationModal = document.getElementById('applicationModal');
            const applicationForm = document.getElementById('applicationForm');

            if(interestBtn) {
                interestBtn.style.display = 'block';
                interestBtn.addEventListener('click', () => { applicationModal.style.display = 'flex'; });
                
                applicationForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    
                    const payload = {
                        name: document.getElementById('appName').value,
                        cgpa: document.getElementById('appCGPA').value,
                        skills: document.getElementById('appSkills').value,
                        semester: document.getElementById('appSemester').value.trim(),
                        branch: document.getElementById('appBranch').value.trim(),
                        experience: document.getElementById('appExperience').value.trim(),
                        inspiration: document.getElementById('appInspiration').value
                    };

                    const res = await fetch(`http://localhost:3000/api/projects/${projectId}/interest`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${sessionStorage.getItem('token')}`
                        },
                        body: JSON.stringify(payload)
                    });

                    if (res.ok) {
                        applicationModal.style.display = 'none';
                        interestBtn.textContent = "Application Sent!";
                        interestBtn.style.background = "#4cd9a0";
                        interestBtn.disabled = true;
                    } else {
                        alert("Failed to submit application.");
                    }
                });
            }
        }

        // Populate Eligibility Criteria
        document.getElementById('el-cgpa').textContent = currentProjectData.minCriteria || "Not specified";
        document.getElementById('el-skills').textContent = (currentProjectData.skills && currentProjectData.skills.length > 0) ? currentProjectData.skills.join(', ') : "Not specified";

        // Render Join Requests (Owner Only)
        if (canManageProject) {
            const reqSection = document.getElementById('joinRequestsSection');
            const reqList = document.getElementById('join-requests-list');
            reqSection.style.display = 'block';

            if (currentProjectData.joinRequests && currentProjectData.joinRequests.length > 0) {
                reqList.innerHTML = currentProjectData.joinRequests.map((req, index) => `
                    <div style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,184,108,0.3); padding: 15px; border-radius: 10px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                            <strong style="color: #fff; font-size: 1.1rem;">${escapeHTML(req.name)}</strong>
                            <div style="display: flex; gap: 10px;">
                                <button onclick="handleApplication(${index}, true)" style="background: #4cd9a0; color: #000; border: none; padding: 4px 12px; border-radius: 5px; cursor: pointer; font-weight: bold;">Approve</button>
                                <button onclick="handleApplication(${index}, false)" style="background: #ff6b7c; color: #fff; border: none; padding: 4px 12px; border-radius: 5px; cursor: pointer; font-weight: bold;">Reject</button>
                            </div>
                        </div>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
                            <span style="color: var(--text-secondary); font-size: 0.9rem;">CGPA: <strong style="color:#4cd9a0;">${escapeHTML(req.cgpa)}</strong></span>
                            <span style="color: var(--text-secondary); font-size: 0.9rem;">Skills: <strong style="color:#6c8cff;">${escapeHTML(req.skills)}</strong></span>
                        </div>
                        <p style="color: rgba(255,255,255,0.8); font-size: 0.95rem; font-style: italic; margin: 0;">"${escapeHTML(req.inspiration)}"</p>
                    </div>
                `).join('');
            } else {
                reqList.innerHTML = `<p style="color: var(--text-secondary);">No pending applications.</p>`;
            }
        }

        // 3. Render Team Members & Build Assignee Options
        const membersList = document.getElementById('members-list');
        
        if (currentProjectData.members && currentProjectData.members.length > 0) {
            // Build the dropdown options dynamically based on current members
            currentProjectData.members.forEach(member => {
                assigneeOptions += `<option value="${escapeHTML(member.name)}">${escapeHTML(member.name)}</option>`;
            });

            membersList.innerHTML = currentProjectData.members.map((member, index) => {
                const memberTasks = (currentProjectData.tasks || []).filter(task => task.assignee === member.name);
                const taskCounts = {
                    todo: memberTasks.filter(task => task.status === 'To Do').length,
                    inProgress: memberTasks.filter(task => task.status === 'In Progress').length,
                    done: memberTasks.filter(task => task.status === 'Done').length
                };
                const assignedCount = memberTasks.length;
                const completedPercentage = assignedCount ? Math.round((taskCounts.done / assignedCount) * 100) : 0;
                const segmentWidth = count => assignedCount ? (count / assignedCount) * 100 : 0;
                const detailFields = [
                    ['Semester', member.semester],
                    ['Branch', member.branch],
                    ['Skills', member.skills || member.skill],
                    ['Experience', member.experience],
                    ['CGPA', member.cgpa]
                ];

                return `
                    <article class="member-card">
                        <div class="member-card-header">
                            <div style="display: flex; align-items: center; gap: 15px;">
                                <button type="button" class="member-name-toggle" aria-expanded="false" aria-controls="member-details-${index}">
                                    <strong style="font-size: 1.1rem;">${escapeHTML(member.name)}</strong>
                                    <span aria-hidden="true">▾</span>
                                </button>
                                <span style="background: rgba(108, 140, 255, 0.15); color: #6c8cff; padding: 3px 10px; border-radius: 12px; font-size: 0.8rem; font-weight: bold;">${escapeHTML(member.skill || 'Member')}</span>
                            </div>
                            ${(canManageProject) ? `<button onclick="removeMember(${index})" style="background: none; border: none; color: #ff6b7c; cursor: pointer; font-weight: bold;">&times; Remove</button>` : ''}
                        </div>
                        <section id="member-details-${index}" class="member-details" hidden>
                            ${detailFields.map(([label, value]) => `
                                <div>
                                    <span class="member-detail-label">${label}</span>
                                    <strong style="color: #fff;">${escapeHTML(value || 'Not provided')}</strong>
                                </div>
                            `).join('')}
                        </section>
                        <div class="member-contribution">
                            <div style="display: flex; justify-content: space-between; gap: 12px; margin-bottom: 7px;">
                                <span style="color: #fff; font-size: 0.9rem;">Task contribution</span>
                                <span style="color: var(--text-secondary); font-size: 0.85rem;">${assignedCount} assigned · ${taskCounts.done} completed (${completedPercentage}%)</span>
                            </div>
                            <div class="contribution-track" role="img" aria-label="${assignedCount} assigned tasks: ${taskCounts.todo} to do, ${taskCounts.inProgress} in progress, ${taskCounts.done} completed">
                                <span class="contribution-segment contribution-todo" style="width: ${segmentWidth(taskCounts.todo)}%"></span>
                                <span class="contribution-segment contribution-in-progress" style="width: ${segmentWidth(taskCounts.inProgress)}%"></span>
                                <span class="contribution-segment contribution-done" style="width: ${segmentWidth(taskCounts.done)}%"></span>
                            </div>
                            <div class="contribution-legend">
                                <span>To Do: ${taskCounts.todo}</span>
                                <span>In Progress: ${taskCounts.inProgress}</span>
                                <span>Completed: ${taskCounts.done}</span>
                            </div>
                        </div>
                    </article>
                `;
            }).join('');

            membersList.querySelectorAll('.member-name-toggle').forEach(toggle => {
                toggle.addEventListener('click', () => {
                    const details = document.getElementById(toggle.getAttribute('aria-controls'));
                    const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
                    toggle.setAttribute('aria-expanded', String(!isExpanded));
                    details.hidden = isExpanded;
                });
            });
        } else {
            membersList.innerHTML = `<p style="color: rgba(255,255,255,0.5);">No team members added yet.</p>`;
        }

        // Inject the members into the Add Task dropdown
        const newTaskAssignee = document.getElementById('newTaskAssignee');
        if (newTaskAssignee) {
            newTaskAssignee.innerHTML = assigneeOptions;
        }

        // 4. Render Task Board & Calculate Progress
        const todoContainer = document.getElementById('tasks-todo');
        const progressContainer = document.getElementById('tasks-progress');
        const doneContainer = document.getElementById('tasks-done');
        
        let totalTasks = 0;
        let doneTasks = 0;

        if (currentProjectData.tasks) {
            totalTasks = currentProjectData.tasks.length;
            currentProjectData.tasks.forEach((task, index) => {
                if (task.status === 'Done') doneTasks++;
                const dueDate = task.dueDate ? new Date(task.dueDate) : null;
                const isOverdue = dueDate && !Number.isNaN(dueDate.getTime()) &&
                    dueDate < new Date() && task.status !== 'Done';
                
                // Added Delete (X) button next to Edit
                const taskHTML = `
                    <div style="background: rgba(255,255,255,0.05); padding: 15px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 10px; position: relative;">
                        <p style="color: #fff; margin: 0 0 10px 0; font-size: 0.95rem; padding-right: 60px;">${escapeHTML(task.name)}</p>
                        <span style="background: rgba(255,255,255,0.1); padding: 3px 8px; border-radius: 10px; font-size: 0.75rem; color: #4cd9a0;">👤 ${escapeHTML(task.assignee || 'Unassigned')}</span>
                        ${dueDate && !Number.isNaN(dueDate.getTime()) ? `<span style="margin-left: 8px; color: ${isOverdue ? '#ff6b7c' : 'var(--text-secondary)'}; font-size: 0.8rem;">Due ${escapeHTML(dueDate.toISOString().slice(0, 10))}${isOverdue ? ' · Overdue' : ''}</span>` : ''}
                        ${(canManageProject) ? `
                        <div style="position: absolute; top: 10px; right: 10px; display: flex; gap: 5px;">
                            <button onclick="openEditTask(${index})" style="background: #6c8cff; border: none; color: #fff; cursor: pointer; font-size: 0.7rem; font-weight: bold; padding: 4px 8px; border-radius: 5px;">Edit</button>
                            <button onclick="deleteTask(${index})" style="background: #ff6b7c; border: none; color: #fff; cursor: pointer; font-size: 0.7rem; font-weight: bold; padding: 4px 8px; border-radius: 5px;">X</button>
                        </div>` : ''}
                    </div>
                `;
                
                if (task.status === 'To Do') todoContainer.innerHTML += taskHTML;
                else if (task.status === 'In Progress') progressContainer.innerHTML += taskHTML;
                else if (task.status === 'Done') doneContainer.innerHTML += taskHTML;
            });
        }

        const progressPercentage = totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);
        document.getElementById('progress-fill').style.width = `${progressPercentage}%`;
        document.getElementById('progress-text').textContent = `${progressPercentage}%`;

        // 5. Form Listeners
        if (canManageProject) {
            const addTaskForm = document.getElementById('addTaskForm');
            if (addTaskForm) {
                addTaskForm.style.display = 'flex';
                addTaskForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    
                    const taskName = document.getElementById('newTaskName').value.trim();
                    if (!currentProjectData.tasks) currentProjectData.tasks = [];

                    // FIX: Prevent Duplicate Tasks
                    const isDuplicate = currentProjectData.tasks.some(t => t.name.toLowerCase() === taskName.toLowerCase());
                    if (isDuplicate) {
                        alert("A task with this exact name already exists in your board!");
                        return;
                    }

                    currentProjectData.tasks.push({
                        name: taskName,
                        status: document.getElementById('newTaskStatus').value,
                        assignee: document.getElementById('newTaskAssignee').value,
                        dueDate: document.getElementById('newTaskDueDate').value || null
                    });
                    await updateProjectInDatabase(projectId, currentProjectData);
                });
            }
        }

        if (canManageProject) {
            const addMemberBtn = document.getElementById('showAddMemberBtn');
            const addMemberForm = document.getElementById('addMemberForm');
            
            if(addMemberBtn && addMemberForm) {
                addMemberBtn.style.display = 'block';
                addMemberBtn.addEventListener('click', () => {
                    addMemberForm.style.display = addMemberForm.style.display === 'none' ? 'flex' : 'none';
                });

                addMemberForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    if (!currentProjectData.members) currentProjectData.members = [];
                    currentProjectData.members.push({
                        name: document.getElementById('newMemberName').value.trim(),
                        skill: document.getElementById('newMemberSkill').value.trim(),
                        semester: document.getElementById('newMemberSemester').value.trim(),
                        branch: document.getElementById('newMemberBranch').value.trim(),
                        skills: document.getElementById('newMemberSkills').value.trim(),
                        experience: document.getElementById('newMemberExperience').value.trim()
                    });
                    await updateProjectInDatabase(projectId, currentProjectData);
                });
            }
        }

        // 6. Global Functions
        window.removeMember = async function(index) {
            if(confirm("Remove this member?")) {
                currentProjectData.members.splice(index, 1);
                await updateProjectInDatabase(projectId, currentProjectData);
            }
        };

        window.deleteTask = async function(index) {
            if(confirm("Are you sure you want to delete this task?")) {
                currentProjectData.tasks.splice(index, 1);
                await updateProjectInDatabase(projectId, currentProjectData);
            }
        };

        window.openEditTask = function(index) {
            const task = currentProjectData.tasks[index];
            document.getElementById('editTaskIndex').value = index;
            document.getElementById('editTaskName').value = task.name;
            document.getElementById('editTaskStatus').value = task.status;
            const editDueDate = task.dueDate ? new Date(task.dueDate) : null;
            document.getElementById('editTaskDueDate').value = editDueDate && !Number.isNaN(editDueDate.getTime())
                ? editDueDate.toISOString().slice(0, 10)
                : '';
            
            // Inject the dynamic members into the edit dropdown
            const editAssigneeDropdown = document.getElementById('editTaskAssignee');
            editAssigneeDropdown.innerHTML = assigneeOptions;
            editAssigneeDropdown.value = task.assignee || 'Unassigned';

            document.getElementById('editTaskModal').style.display = 'flex';
        };

        window.handleApplication = async function(index, isApproved) {
            const request = currentProjectData.joinRequests[index];
            
            if (isApproved) {
                if (!currentProjectData.members) currentProjectData.members = [];
                // Move them from applicants to official team members
                currentProjectData.members.push({
                    name: request.name,
                    skill: (request.skills || '').split(',')[0],
                    cgpa: request.cgpa,
                    skills: request.skills,
                    semester: request.semester,
                    branch: request.branch,
                    experience: request.experience
                });
            }
            
            // Remove the request from the pending list regardless of approval/rejection
            currentProjectData.joinRequests.splice(index, 1);
            await updateProjectInDatabase(projectId, currentProjectData);
        };

        document.getElementById('editTaskForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const index = document.getElementById('editTaskIndex').value;
            currentProjectData.tasks[index].name = document.getElementById('editTaskName').value.trim();
            currentProjectData.tasks[index].status = document.getElementById('editTaskStatus').value;
            currentProjectData.tasks[index].assignee = document.getElementById('editTaskAssignee').value;
            currentProjectData.tasks[index].dueDate = document.getElementById('editTaskDueDate').value || null;
            
            await updateProjectInDatabase(projectId, currentProjectData);
        });

    } catch (error) {
        console.error(error);
        const loadingState = document.getElementById('loading-state');
        if(loadingState) loadingState.innerHTML = `<h3 style="color: #ff6b7c;">Error loading project details.</h3>`;
    }
});

async function updateProjectInDatabase(projectId, updatedData) {
    try {
        const payload = {
            title: updatedData.title,
            author: updatedData.author,
            description: updatedData.description,
            minCriteria: updatedData.minCriteria,
            status: updatedData.status,
            skills: updatedData.skills,
            members: (updatedData.members || []).map(({ name, skill, semester, branch, skills, experience, cgpa }) =>
                ({ name, skill, semester, branch, skills, experience, cgpa })
            ),
            tasks: (updatedData.tasks || []).map(({ name, status, assignee, dueDate }) =>
                ({ name, status, assignee, dueDate })
            ),
            joinRequests: (updatedData.joinRequests || []).map(({ name, cgpa, skills, semester, branch, experience, inspiration, date }) =>
                ({ name, cgpa, skills, semester, branch, experience, inspiration, date })
            )
        };
        const response = await fetch(`http://localhost:3000/api/projects/${projectId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${sessionStorage.getItem('token')}`
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            window.location.reload();
        } else {
            alert("Failed to save changes to the database.");
        }
    } catch (error) {
        alert("Server connection error.");
    }
}