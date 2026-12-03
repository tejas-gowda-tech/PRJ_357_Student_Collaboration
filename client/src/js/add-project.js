document.addEventListener('DOMContentLoaded', () => {
    if (!sessionStorage.getItem('token')) {
        window.location.href = 'index.html';
        return;
    }
    const allSkills = ['Full Stack Developer', 'Python Dev.', 'Java Dev.', 'Backend Dev.', 'Frontend Dev.', 'UI/UX Designer', 'Data Scientist', 'Machine Learning'];
    let selectedSkills = [];
    const availableContainer = document.getElementById('available-skills-container');
    const selectedContainer = document.getElementById('selected-skills-container');

    function renderSkills() {
        availableContainer.innerHTML = '';
        selectedContainer.innerHTML = '';

        selectedSkills.forEach(skill => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = `${skill}  x`;
            button.style.cssText = 'background: #4cd9a0; color: #0c0e1a; border: none; padding: 5px 12px; border-radius: 20px; font-weight: bold; cursor: pointer; font-size: 0.8rem;';
            button.addEventListener('click', () => {
                selectedSkills = selectedSkills.filter(item => item !== skill);
                renderSkills();
            });
            selectedContainer.appendChild(button);
        });

        allSkills.filter(skill => !selectedSkills.includes(skill)).forEach(skill => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = `+ ${skill}`;
            button.style.cssText = 'background: rgba(255,255,255,0.1); color: #fff; border: 1px solid rgba(255,255,255,0.3); padding: 5px 12px; border-radius: 20px; cursor: pointer; font-size: 0.8rem;';
            button.addEventListener('click', () => {
                selectedSkills.push(skill);
                renderSkills();
            });
            availableContainer.appendChild(button);
        });
    }
    renderSkills();

    document.getElementById('addProjectForm').addEventListener('submit', async event => {
        event.preventDefault();

        const title = document.getElementById('title').value;
        const author = document.getElementById('author').value;
        const messageEl = document.getElementById('formMessage');

        try {
            const response = await fetch('http://localhost:3000/api/projects', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${sessionStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    title,
                    author,
                    description: document.getElementById('description').value,
                    minCriteria: document.getElementById('minCriteria').value,
                    status: document.getElementById('status').value,
                    skills: selectedSkills
                })
            });

            if (response.ok) {
                messageEl.textContent = 'Project submitted for admin approval. It will appear after approval.';
                messageEl.style.color = '#4cd9a0';
                setTimeout(() => { window.location.href = 'index.html'; }, 2500);
            } else {
                const error = await response.json();
                messageEl.textContent = error.error || 'Failed to add project.';
                messageEl.style.color = '#ff6b7c';
            }
        } catch (error) {
            messageEl.textContent = 'Server error.';
            messageEl.style.color = '#ff6b7c';
        }
    });
});
