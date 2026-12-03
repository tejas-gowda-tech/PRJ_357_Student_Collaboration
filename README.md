# 🎓 Student Project Collaboration Platform (PRJ_357)

A centralized, cloud-hosted web application designed to solve the "digital mess" of academic project management. This platform gives student teams a unified workspace to plan, execute, and present their projects, while giving professors and project guides real-time visibility into team progress.

Aligns with United Nations Sustainable Development Goal (SDG) 4: Quality Education.

## 🚀 Key Features
* Role-Based Access Control (RBAC): Secure login system separating 'Student' and 'Admin/Guide' permissions. Users can only edit or delete projects they own.
* Modern Glassmorphism UI: A sleek, responsive, dark-mode frosted glass interface.
* Owner Control Panel: Project creators can easily manage team members (names and skill badges), update progress bars, and assign guides.
* Inline Data Editing: Click-to-edit functionality for seamless, form-free project updates.
* Dynamic Dashboard: Real-time search filtering and progress tracking across all campus projects.

## 💻 Tech Stack
* **Frontend:** HTML5, CSS3, Vanilla JavaScript (Fetch API)
* **Backend:** Node.js, Express.js (REST API architecture)
* **Database:** JSON Mock Database (Prepared for MongoDB migration in Phase 2)

## 🛠️ How to Run Locally

1. Clone the repository:
   \`\`\`bash
   git clone https://github.com/[YourUsername]/PRJ_357_Student_Collaboration.git
   \`\`\`
2. Navigate to the server directory and install dependencies:
   \`\`\`bash
   cd PRJ_357/server
   npm install
   \`\`\`
3. Start the backend server:
   \`\`\`bash
   node src/server.js
   \`\`\`
   *(The server will run on http://localhost:3000)*
4. Launch the Frontend:
   Open `client/public/index.html` in your web browser or use VS Code's "Live Server" extension.

## 🔐 Demo Credentials
* Student User: Username: `tejas` | Password: `password123`
* Admin/Guide User: Username: `guide` | Password: `admin123`
