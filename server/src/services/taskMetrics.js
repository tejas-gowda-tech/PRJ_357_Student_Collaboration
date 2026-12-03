function getProjectMetrics(project, now = new Date()) {
    const tasks = project.tasks || [];
    const completed = tasks.filter(task => task.status === 'Done').length;
    const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
    const scheduledTasks = tasks.filter(task => task.dueDate && task.createdAt);
    let scheduleVariance = null;

    if (scheduledTasks.length > 0) {
        const scheduledCompleted = scheduledTasks.filter(task => task.status === 'Done').length;
        const expectedCompleted = scheduledTasks.reduce((total, task) => {
            const start = new Date(task.createdAt).getTime();
            const due = new Date(task.dueDate).getTime();
            if (!Number.isFinite(start) || !Number.isFinite(due) || due <= start) {
                return total + (now >= new Date(task.dueDate) ? 1 : 0);
            }
            return total + Math.max(0, Math.min(1, (now.getTime() - start) / (due - start)));
        }, 0);
        scheduleVariance = Math.round((scheduledCompleted / scheduledTasks.length - expectedCompleted / scheduledTasks.length) * 100);
    }

    const overdueTasks = tasks.filter(task =>
        task.status !== 'Done' &&
        task.dueDate &&
        new Date(task.dueDate) < now
    ).length;

    return {
        progress,
        scheduleVariance,
        overdueTasks,
        atRisk: overdueTasks > 0 || (scheduleVariance !== null && scheduleVariance < -10)
    };
}

module.exports = { getProjectMetrics };
