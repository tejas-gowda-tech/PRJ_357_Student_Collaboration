process.env.JWT_SECRET = 'test-secret-for-api-tests';

jest.mock('../src/models/Project', () => ({
    find: jest.fn(),
    findById: jest.fn(),
    create: jest.fn()
}));
jest.mock('../src/models/User', () => {
    const User = jest.fn().mockImplementation(data => ({
        ...data,
        _id: 'new-student',
        save: jest.fn().mockResolvedValue(undefined)
    }));
    User.findOne = jest.fn();
    User.findById = jest.fn();
    return User;
});
jest.mock('../src/services/authOtp', () => ({
    createOtp: jest.fn().mockReturnValue('123456'),
    hashOtp: jest.fn().mockReturnValue('hashed-otp'),
    otpMatches: jest.fn((otp, hash) => otp === '123456' && hash === 'hashed-otp'),
    sendOtpEmail: jest.fn().mockResolvedValue(undefined)
}));
jest.mock('../src/services/authPhone', () => ({
    sendPhoneOtp: jest.fn().mockResolvedValue(undefined),
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Project = require('../src/models/Project');
const User = require('../src/models/User');
const { sendOtpEmail } = require('../src/services/authOtp');
const { sendPhoneOtp } = require('../src/services/authPhone');
const app = require('../src/server');

const secret = process.env.JWT_SECRET;

function token(id, role = 'student') {
    return jwt.sign({ role }, secret, { subject: id, expiresIn: '2h' });
}

function makeProject(overrides = {}) {
    return {
        _id: 'project-1',
        ownerId: 'student-1',
        title: 'Sample project',
        author: 'Sample team',
        tasks: [],
        joinRequests: [{ name: 'Applicant', cgpa: '9.0' }],
        toObject() {
            return { ...this, toObject: undefined, save: undefined };
        },
        save: jest.fn().mockResolvedValue(undefined),
        deleteOne: jest.fn().mockResolvedValue(undefined),
        ...overrides
    };
}

beforeEach(() => {
    jest.clearAllMocks();
});

describe('username/password authentication', () => {
    test('signup sends a verification code without creating a session', async () => {
        User.findOne.mockResolvedValue(null);
        const response = await request(app)
            .post('/api/auth/signup')
            .send({ username: 'learner', email: 'learner@example.com', password: 'password123', role: 'admin' });

        expect(response.status).toBe(201);
        expect(response.body.token).toBeUndefined();
        expect(response.body.message).toMatch(/verification code sent/i);
        const createdUser = User.mock.results[0].value;
        expect(createdUser.role).toBe('student');
        expect(createdUser.email).toBe('learner@example.com');
        expect(await bcrypt.compare('password123', createdUser.password)).toBe(true);
        expect(createdUser.password).not.toBe('password123');
        expect(sendOtpEmail).toHaveBeenCalledWith('learner@example.com', '123456', 'signup');
    });

    test('signup reports an existing username separately', async () => {
        User.findOne.mockResolvedValue({ username: 'learner' });

        const response = await request(app)
            .post('/api/auth/signup')
            .send({ username: 'learner', email: 'new@example.com', password: 'password123' });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe('That username is already taken.');
        expect(User.findOne).toHaveBeenCalledTimes(1);
    });

    test('signup reports an existing email separately', async () => {
        User.findOne
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({ email: 'learner@example.com' });

        const response = await request(app)
            .post('/api/auth/signup')
            .send({ username: 'newlearner', email: 'learner@example.com', password: 'password123' });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe('This email is already registered by another user.');
    });

    test('signup reports the field that conflicts with a unique index', async () => {
        User.findOne.mockResolvedValue(null);
        User.mockImplementationOnce(data => ({
            ...data,
            save: jest.fn().mockRejectedValue(Object.assign(new Error('Duplicate key'), {
                code: 11000,
                keyPattern: { email: 1 }
            }))
        }));

        const response = await request(app)
            .post('/api/auth/signup')
            .send({ username: 'learner', email: 'learner@example.com', password: 'password123' });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe('This email is already registered by another user.');
    });

    test('phone signup sends an SMS verification code without creating a session', async () => {
        User.findOne.mockResolvedValue(null);
        const response = await request(app)
            .post('/api/auth/signup-phone')
            .send({ username: 'mobilelearner', phoneNumber: '+14155550123', password: 'password123' });

        expect(response.status).toBe(201);
        expect(response.body.token).toBeUndefined();
        expect(User.mock.results[0].value.phoneNumber).toBe('+14155550123');
        expect(sendPhoneOtp).toHaveBeenCalledWith('+14155550123', '123456');
    });

    test('phone signup verification returns a session after Twilio approves the code', async () => {
        const user = {
            _id: 'mobile-student',
            username: 'mobilelearner',
            phoneNumber: '+14155550123',
            role: 'student',
            isPhoneVerified: false,
            phoneSignupOtpHash: 'hashed-otp',
            phoneSignupOtpExpiresAt: new Date(Date.now() + 60_000),
            save: jest.fn().mockResolvedValue(undefined)
        };
        User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

        const response = await request(app)
            .post('/api/auth/verify-phone-signup')
            .send({ phoneNumber: user.phoneNumber, code: '123456' });

        expect(response.status).toBe(200);
        expect(response.body.user.id).toBe(user._id);
        expect(user.isPhoneVerified).toBe(true);
        expect(user.phoneSignupOtpHash).toBeUndefined();
    });

    test('signup validates username and password requirements', async () => {
        const response = await request(app)
            .post('/api/auth/signup')
            .send({ username: 'ab', password: 'short' });

        expect(response.status).toBe(400);
        expect(User).not.toHaveBeenCalled();
    });

    test('signup verification completes registration and returns a session', async () => {
        const user = {
            _id: 'student-1',
            username: 'learner',
            email: 'learner@example.com',
            role: 'student',
            isEmailVerified: false,
            signupOtpHash: 'hashed-otp',
            signupOtpExpiresAt: new Date(Date.now() + 60_000),
            save: jest.fn().mockResolvedValue(undefined)
        };
        User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

        const response = await request(app)
            .post('/api/auth/verify-signup')
            .send({ email: user.email, otp: '123456' });

        expect(response.status).toBe(200);
        expect(response.body.token).toEqual(expect.any(String));
        expect(user.isEmailVerified).toBe(true);
        expect(user.signupOtpHash).toBeUndefined();
    });

    test('forgot password sends a code only for a verified account', async () => {
        const user = {
            email: 'learner@example.com',
            isEmailVerified: true,
            save: jest.fn().mockResolvedValue(undefined)
        };
        User.findOne.mockResolvedValue(user);

        const response = await request(app)
            .post('/api/auth/forgot-password')
            .send({ email: user.email });

        expect(response.status).toBe(200);
        expect(user.passwordResetOtpHash).toBe('hashed-otp');
        expect(sendOtpEmail).toHaveBeenCalledWith(user.email, '123456', 'reset');
    });

    test('password reset consumes a valid code and hashes the new password', async () => {
        const user = {
            email: 'learner@example.com',
            isEmailVerified: true,
            passwordResetOtpHash: 'hashed-otp',
            passwordResetOtpExpiresAt: new Date(Date.now() + 60_000),
            save: jest.fn().mockResolvedValue(undefined)
        };
        User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

        const response = await request(app)
            .post('/api/auth/reset-password')
            .send({ email: user.email, otp: '123456', password: 'newpassword123' });

        expect(response.status).toBe(200);
        expect(await bcrypt.compare('newpassword123', user.password)).toBe(true);
        expect(user.passwordResetOtpHash).toBeUndefined();
    });

    test('login checks the bcrypt password and returns a signed session', async () => {
        const passwordHash = await bcrypt.hash('password123', 4);
        const user = {
            _id: 'student-1',
            username: 'learner',
            password: passwordHash,
            role: 'student'
        };
        User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

        const response = await request(app)
            .post('/api/auth/login')
            .send({ username: 'learner', password: 'password123' });

        expect(response.status).toBe(200);
        expect(response.body.user).toEqual({ id: 'student-1', username: 'learner', role: 'student' });
        expect(jwt.verify(response.body.token, secret).sub).toBe('student-1');
    });

    test('login does not require an OTP', async () => {
        const passwordHash = await bcrypt.hash('password123', 4);
        User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue({
            _id: 'student-1',
            username: 'learner',
            password: passwordHash,
            role: 'student',
            isEmailVerified: true
        }) });

        const response = await request(app)
            .post('/api/auth/login')
            .send({ username: 'learner', password: 'password123' });

        expect(response.status).toBe(200);
        expect(response.body.token).toEqual(expect.any(String));
    });

    test('login rejects a new email account until signup verification', async () => {
        const passwordHash = await bcrypt.hash('password123', 4);
        User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue({
            _id: 'student-1',
            username: 'learner',
            email: 'learner@example.com',
            password: passwordHash,
            role: 'student',
            isEmailVerified: false
        }) });

        const response = await request(app)
            .post('/api/auth/login')
            .send({ username: 'learner', password: 'password123' });

        expect(response.status).toBe(403);
        expect(response.body.token).toBeUndefined();
    });

    test('login rejects an incorrect password', async () => {
        const passwordHash = await bcrypt.hash('password123', 4);
        User.findOne.mockReturnValue({
            select: jest.fn().mockResolvedValue({
                _id: 'student-1',
                username: 'learner',
                password: passwordHash,
                role: 'student'
            })
        });

        const response = await request(app)
            .post('/api/auth/login')
            .send({ username: 'learner', password: 'wrong-password' });

        expect(response.status).toBe(401);
    });
});

describe('authorization', () => {
    test('project creation requires login and assigns ownership from the session', async () => {
        const denied = await request(app)
            .post('/api/projects')
            .send({ title: 'New project', author: 'Team' });
        expect(denied.status).toBe(401);

        Project.create.mockImplementation(async project => ({ _id: 'project-1', ...project }));
        const created = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${token('student-1')}`)
            .send({ title: 'New project', author: 'Team' });

        expect(created.status).toBe(201);
        expect(created.body.message).toMatch(/submitted for admin approval/i);
        expect(created.body.project.ownerId).toBe('student-1');
        expect(created.body.project.reviewStatus).toBe('pending');
        expect(Project.create).toHaveBeenCalledWith({
            title: 'New project',
            author: 'Team',
            ownerId: 'student-1',
            reviewStatus: 'pending'
        });
    });

    test('public project list queries only approved and legacy projects', async () => {
        Project.find.mockReturnValue({ select: jest.fn().mockResolvedValue([]) });

        const response = await request(app).get('/api/projects');

        expect(response.status).toBe(200);
        expect(Project.find).toHaveBeenCalledWith({
            $or: [
                { reviewStatus: 'approved' },
                { reviewStatus: { $exists: false } }
            ]
        });
    });

    test('pending projects are not visible through public project details', async () => {
        Project.findById.mockResolvedValue(makeProject({ reviewStatus: 'pending' }));

        const response = await request(app).get('/api/projects/project-1');

        expect(response.status).toBe(404);
    });

    test('only admins can review pending projects', async () => {
        const project = makeProject({ reviewStatus: 'pending' });
        Project.findById.mockResolvedValue(project);

        const denied = await request(app)
            .patch('/api/admin/projects/project-1/review')
            .set('Authorization', `Bearer ${token('student-1')}`)
            .send({ decision: 'approve' });
        expect(denied.status).toBe(403);
        expect(project.save).not.toHaveBeenCalled();

        const allowed = await request(app)
            .patch('/api/admin/projects/project-1/review')
            .set('Authorization', `Bearer ${token('admin-1', 'admin')}`)
            .send({ decision: 'approve' });
        expect(allowed.status).toBe(200);
        expect(project.reviewStatus).toBe('approved');
        expect(project.save).toHaveBeenCalledTimes(1);
    });

    test('only the owner or admin can update a project', async () => {
        const project = makeProject();
        Project.findById.mockResolvedValue(project);
        const denied = await request(app)
            .put('/api/projects/project-1')
            .set('Authorization', `Bearer ${token('another-student')}`)
            .send({ status: 'In Progress' });
        expect(denied.status).toBe(403);
        expect(project.save).not.toHaveBeenCalled();

        const updated = await request(app)
            .put('/api/projects/project-1')
            .set('Authorization', `Bearer ${token('admin-1', 'admin')}`)
            .send({ status: 'In Progress' });
        expect(updated.status).toBe(200);
        expect(project.save).toHaveBeenCalledTimes(1);
    });

    test('only admins can access the admin dashboard', async () => {
        const denied = await request(app)
            .get('/api/guide/dashboard')
            .set('Authorization', `Bearer ${token('student-1')}`);
        expect(denied.status).toBe(403);

        const select = jest.fn().mockResolvedValue([]);
        Project.find.mockReturnValue({ select });
        const allowed = await request(app)
            .get('/api/guide/dashboard')
            .set('Authorization', `Bearer ${token('admin-1', 'admin')}`);
        expect(allowed.status).toBe(200);
        expect(allowed.body).toEqual([]);
    });

    test('guide role can access the admin dashboard', async () => {
        Project.find.mockReturnValue({ select: jest.fn().mockResolvedValue([]) });

        const response = await request(app)
            .get('/api/guide/dashboard')
            .set('Authorization', `Bearer ${token('guide-1', 'guide')}`);

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });

    test('project details hide join requests from unauthenticated visitors', async () => {
        Project.findById.mockResolvedValue(makeProject());

        const response = await request(app).get('/api/projects/project-1');

        expect(response.status).toBe(200);
        expect(response.body.joinRequests).toBeUndefined();
    });

    test('project owner receives join requests when authenticated', async () => {
        Project.findById.mockResolvedValue(makeProject());

        const response = await request(app)
            .get('/api/projects/project-1')
            .set('Authorization', `Bearer ${token('student-1')}`);

        expect(response.status).toBe(200);
        expect(response.body.joinRequests).toHaveLength(1);
    });

    test('show-interest request is saved to project join requests', async () => {
        const project = makeProject({ joinRequests: [] });
        Project.findById.mockResolvedValue(project);

        const response = await request(app)
            .post('/api/projects/project-1/interest')
            .set('Authorization', `Bearer ${token('applicant-1')}`)
            .send({
                name: 'Applicant',
                cgpa: '9.1',
                skills: 'Node.js',
                inspiration: 'Interested in this project'
            });

        expect(response.status).toBe(200);
        expect(project.joinRequests).toHaveLength(1);
        expect(project.save).toHaveBeenCalledTimes(1);
    });
});

describe('project input and task logic', () => {
    test('project creation rejects unsupported fields including client-supplied ownership', async () => {
        const response = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${token('student-1')}`)
            .send({ title: 'New project', author: 'Team', ownerId: 'admin-1' });

        expect(response.status).toBe(400);
        expect(Project.create).not.toHaveBeenCalled();
    });

    test('project owners can save valid task deadlines', async () => {
        const project = makeProject();
        Project.findById.mockResolvedValue(project);

        const response = await request(app)
            .put('/api/projects/project-1')
            .set('Authorization', `Bearer ${token('student-1')}`)
            .send({
                tasks: [{
                    name: 'Submit report',
                    status: 'In Progress',
                    assignee: 'Asha',
                    dueDate: '2026-10-30'
                }]
            });

        expect(response.status).toBe(200);
        expect(project.tasks[0].name).toBe('Submit report');
        expect(project.tasks[0].dueDate.toISOString()).toBe('2026-10-30T23:59:59.999Z');
    });

    test('task updates reject unsupported fields and invalid statuses', async () => {
        const project = makeProject();
        Project.findById.mockResolvedValue(project);

        const response = await request(app)
            .put('/api/projects/project-1')
            .set('Authorization', `Bearer ${token('student-1')}`)
            .send({ tasks: [{ name: 'Bad task', status: 'admin', isAdmin: true }] });

        expect(response.status).toBe(400);
        expect(project.save).not.toHaveBeenCalled();
    });
});
