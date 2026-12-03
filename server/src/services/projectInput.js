const PROJECT_CREATE_FIELDS = new Set([
    'title',
    'author',
    'description',
    'minCriteria',
    'status',
    'skills'
]);
const PROJECT_UPDATE_FIELDS = new Set([
    ...PROJECT_CREATE_FIELDS,
    'members',
    'tasks',
    'joinRequests'
]);

const MEMBER_FIELDS = new Set([
    'name',
    'skill',
    'semester',
    'branch',
    'skills',
    'experience',
    'cgpa'
]);
const REQUEST_FIELDS = new Set([
    'name',
    'cgpa',
    'skills',
    'semester',
    'branch',
    'experience',
    'inspiration',
    'date'
]);
const TASK_FIELDS = new Set(['name', 'status', 'assignee', 'dueDate']);
const TASK_STATUSES = new Set(['To Do', 'In Progress', 'Done']);

function getUnexpectedFields(value, allowedFields) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return Object.keys(value).filter(field => !allowedFields.has(field));
}

function isStringRecordArray(value, allowedFields) {
    return Array.isArray(value) && value.every(item =>
        item &&
        typeof item === 'object' &&
        !Array.isArray(item) &&
        getUnexpectedFields(item, allowedFields).length === 0 &&
        Object.values(item).every(field => typeof field === 'string')
    );
}

function sanitizeTasks(tasks, existingTasks = []) {
    if (!Array.isArray(tasks)) return null;
    const now = new Date();
    const sanitized = [];

    for (let index = 0; index < tasks.length; index += 1) {
        const task = tasks[index];
        if (!task || typeof task !== 'object' || Array.isArray(task) ||
            getUnexpectedFields(task, TASK_FIELDS).length > 0 ||
            typeof task.name !== 'string' || !task.name.trim() ||
            task.name.length > 200 ||
            (task.status !== undefined && !TASK_STATUSES.has(task.status)) ||
            (task.assignee !== undefined && typeof task.assignee !== 'string')) {
            return null;
        }

        let dueDate = null;
        if (task.dueDate !== undefined && task.dueDate !== null && task.dueDate !== '') {
            const dueDateValue = typeof task.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
                ? `${task.dueDate}T23:59:59.999Z`
                : task.dueDate;
            dueDate = new Date(dueDateValue);
            if (Number.isNaN(dueDate.getTime())) return null;
        }

        sanitized.push({
            name: task.name.trim(),
            status: task.status || 'To Do',
            assignee: task.assignee || 'Unassigned',
            dueDate,
            createdAt: existingTasks[index]?.createdAt || now
        });
    }

    return sanitized;
}

function validateProjectInput(body, { creating = false, existingTasks = [] } = {}) {
    const fields = creating ? PROJECT_CREATE_FIELDS : PROJECT_UPDATE_FIELDS;
    const unexpectedFields = getUnexpectedFields(body, fields);
    if (!body || typeof body !== 'object' || Array.isArray(body) || unexpectedFields === null) {
        return { error: 'Request body must be an object.' };
    }
    if (unexpectedFields.length > 0) {
        return { error: `Unsupported project field(s): ${unexpectedFields.join(', ')}.` };
    }

    const input = {};
    for (const field of fields) {
        if (body[field] !== undefined) input[field] = body[field];
    }

    if (creating && (!input.title || typeof input.title !== 'string' ||
        !input.author || typeof input.author !== 'string')) {
        return { error: 'Project title and team name are required.' };
    }
    if (input.skills !== undefined &&
        (!Array.isArray(input.skills) || !input.skills.every(skill => typeof skill === 'string'))) {
        return { error: 'Project skills must be an array of text values.' };
    }
    if (input.members !== undefined && !isStringRecordArray(input.members, MEMBER_FIELDS)) {
        return { error: 'Members contain invalid or unsupported fields.' };
    }
    if (input.joinRequests !== undefined && !isStringRecordArray(input.joinRequests, REQUEST_FIELDS)) {
        return { error: 'Join requests contain invalid or unsupported fields.' };
    }
    if (input.tasks !== undefined) {
        input.tasks = sanitizeTasks(input.tasks, existingTasks);
        if (!input.tasks) return { error: 'Tasks contain invalid or unsupported fields.' };
    }

    return { value: input };
}

module.exports = { validateProjectInput };
