const { getProjectMetrics } = require('../src/services/taskMetrics');

describe('project schedule metrics', () => {
    const now = new Date('2026-10-20T00:00:00.000Z');

    test('reports progress, schedule variance, and overdue risk', () => {
        const result = getProjectMetrics({
            tasks: [
                { status: 'Done', createdAt: '2026-10-10T00:00:00.000Z', dueDate: '2026-10-30T00:00:00.000Z' },
                { status: 'To Do', createdAt: '2026-10-10T00:00:00.000Z', dueDate: '2026-10-15T00:00:00.000Z' }
            ]
        }, now);

        expect(result).toEqual({
            progress: 50,
            scheduleVariance: -25,
            overdueTasks: 1,
            atRisk: true
        });
    });

    test('leaves schedule variance undefined when tasks have no due dates', () => {
        const result = getProjectMetrics({ tasks: [{ status: 'To Do' }] }, now);

        expect(result.scheduleVariance).toBeNull();
        expect(result.atRisk).toBe(false);
    });
});
