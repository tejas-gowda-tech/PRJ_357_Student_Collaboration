# 🎓 Student Project Collaboration Platform (PRJ_357)

A centralized, cloud-hosted web application designed to solve the "digital mess" of academic project management. This platform gives student teams a unified workspace to plan, execute, and present their projects, while giving professors and project guides real-time visibility into team progress.

Aligns with United Nations Sustainable Development Goal (SDG) 4: Quality Education.

## 🚀 Key Features
* Email-verified username/password signup and OTP-based password recovery, with password-only login and separate administrator access.
* Admin moderation queue for new project submissions; only approved projects are public, and admins can reject or permanently delete spam.
* Modern Glassmorphism UI: A sleek, responsive, dark-mode frosted glass interface.
* Project Control: Project owners can manage team members, update progress, and track tasks.
* Inline Data Editing: Click-to-edit functionality for seamless, form-free project updates.
* Dynamic Dashboard: Live search filtering and task-based progress tracking across projects.
* Task Deadlines: Owners can set due dates; overdue unfinished tasks are flagged on the board.
* Guide Dashboard: Guides can review each team's progress, schedule variance, overdue work, and at-risk status.

## 💻 Tech Stack
* **Frontend:** HTML5, CSS3, Vanilla JavaScript (Fetch API)
* **Backend:** Node.js, Express.js (REST API architecture)
* **Database:** MongoDB with Mongoose models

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

## Authentication and administrator setup

Users can sign up with a username, email, and password, then verify by email OTP, or choose **Continue with mobile number** to verify with an SMS OTP. Phone numbers must include the country code in international format (E.164). Forgot-password requests use a six-digit email OTP. Login remains username/password only and does not require an OTP. OTP endpoints are rate limited. Passwords are hashed with bcryptjs using 12 salt rounds. Normal signups always receive the student role; administrator accounts are created separately and cannot be requested through signup. The Admin Panel link is shown only to a logged-in administrator, and its APIs independently check the signed session and admin role.

New projects remain private while pending review. Admins can approve or reject submissions from the Admin Panel, or permanently delete spam. Rejected and pending projects are excluded from public project listings and cannot receive join requests.

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, a unique random `JWT_SECRET`, and a separate random `OTP_SECRET`. Generate secrets with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
2. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and a verified `SMTP_FROM` sender for OTP delivery. `SMTP_FROM_NAME` is optional.
3. To enable mobile signup, configure `TWILIO_ACCOUNT_SID` and `TWILIO_PHONE_NUMBER` with a Twilio number that can send SMS. Authenticate with either `TWILIO_AUTH_TOKEN` or `TWILIO_API_KEY_SID` plus `TWILIO_API_KEY_SECRET`. A Twilio Verify Service is not required.
4. Set `ADMIN_USERNAME` and a unique `ADMIN_PASSWORD` of at least 12 characters in `server/.env`.
5. From `server/`, run `npm run create-admin` to create the administrator account with the `guide` role. Running the command again updates its password and standardizes an existing admin account to `guide`. Legacy `admin` role accounts remain supported.
6. Start the backend with `npm start`, open the dashboard, and use **Sign Up** or **Login**. Use the configured admin username and password for the Admin Panel.

Sessions are signed JWTs stored in the browser session storage and expire after two hours. For production, use HTTPS, protect the environment file, and configure a strong secret.

## Project tasks, guide dashboard, and tests

Project owners can add an optional due date to each task. The board marks unfinished tasks past their due date as overdue. Guides can view team progress, schedule variance, overdue task counts, and at-risk indicators on the Admin Panel. Schedule variance is the percentage-point difference between completed dated tasks and expected completion based on task creation and due dates; teams are at risk if they have an overdue task or are more than 10 percentage points behind schedule. Projects without dated tasks show no schedule variance.

To run the automated API and input-safety tests, run `npm install` and `npm test` from `server/`. To seed an empty database with two sample projects, configure `server/.env` and run `npm run seed` from `server/`. Seeding is skipped when projects already exist.

`CORS_ORIGIN` should contain the exact frontend origins, comma-separated (for example, `http://127.0.0.1:5500,http://localhost:5500`). Set `TRUST_PROXY=true` only when the app is behind one trusted reverse proxy so rate limits see the original client IP. The server enforces a global limit of 300 requests per IP per 15 minutes. Limits use in-memory storage, so production deployments with multiple instances should use a shared rate-limit store (such as Redis).

These controls reduce request abuse; they cannot stop volumetric DDoS traffic by themselves. Deploy behind a managed CDN/WAF or hosting-provider DDoS protection, and configure proxy trust and origin allowlists for that deployment.
