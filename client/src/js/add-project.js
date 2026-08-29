document.addEventListener('DOMContentLoaded', () => {
    // Kick out users who aren't logged in
    if (!localStorage.getItem('token')) {
        alert("You must be logged in to create a project.");
        window.location.href = 'login.html';
    }
});

document.getElementById('addProjectForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('title').value;
    const author = document.getElementById('author').value;
    const status = document.getElementById('status').value;
    const messageEl = document.getElementById('formMessage');

    try {
        const response = await fetch('http://localhost:3000/api/projects', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}` // Pass auth to verify ownership
            },
            body: JSON.stringify({ title, author, status })
        });

        if (response.ok) {
            messageEl.textContent = "Project added successfully! Redirecting...";
            messageEl.style.color = "#4cd9a0"; // Green
            setTimeout(() => { window.location.href = 'index.html'; }, 1500);
        } else {
            const err = await response.json();
            messageEl.textContent = err.error || "Failed to add project.";
            messageEl.style.color = "#ff6b7c"; // Red
        }
    } catch (error) {
        console.error('Error:', error);
        messageEl.textContent = "Server error.";
    }
});