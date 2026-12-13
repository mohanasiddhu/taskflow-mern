import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApiApp } from '../app.ts';
import { resetTestStore } from '../repositories/dataStore.ts';

process.env.NODE_ENV = 'test';

const app = createApiApp();

describe('TaskFlow REST API Integration Suite', () => {
  beforeEach(() => {
    resetTestStore();
  });

  async function registerUser(
    name: string,
    email: string,
    password = 'StrongPassword123!'
  ): Promise<{ token: string; userId: string }> {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name, email, password })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTypeOf('string');
    expect(res.body.data.user.email).toBe(email.toLowerCase());
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.user.passwordHash).toBeUndefined();

    return {
      token: res.body.data.token as string,
      userId: res.body.data.user.id as string,
    };
  }

  it('1 & 2. Registers a new user and prevents duplicate email registration', async () => {
    await registerUser('Priya Sharma', 'priya@taskflow.dev');

    const duplicate = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Priya Duplicate',
        email: 'PRIYA@taskflow.dev',
        password: 'AnotherPassword123!',
      })
      .expect(409);

    expect(duplicate.body.success).toBe(false);
    expect(duplicate.body.message).toMatch(/already exists/i);
  });

  it('3 & 4. Logs in with valid credentials and rejects invalid credentials', async () => {
    await registerUser('Rohan Mehta', 'rohan@taskflow.dev', 'SecurePass99!');

    const validLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rohan@taskflow.dev', password: 'SecurePass99!' })
      .expect(200);

    expect(validLogin.body.success).toBe(true);
    expect(validLogin.body.data.token).toBeTruthy();

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rohan@taskflow.dev', password: 'WrongPassword!' })
      .expect(401);

    expect(wrongPassword.body.success).toBe(false);

    const unknownUser = await request(app)
      .post('/api/auth/login')
      .send({ email: 'missing@taskflow.dev', password: 'SecurePass99!' })
      .expect(401);

    expect(unknownUser.body.success).toBe(false);
  });

  it('5. Blocks unauthenticated requests to protected routes', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/tasks').expect(401);
    await request(app).get('/api/dashboard/stats').expect(401);
    await request(app).get('/api/users/profile').expect(401);

    await request(app)
      .get('/api/tasks')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .expect(401);
  });

  it('6, 7, 8 & 9. Supports complete task CRUD lifecycle', async () => {
    const { token } = await registerUser('Ananya Iyer', 'ananya@taskflow.dev');

    // Create task
    const createdRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Build MongoDB indexes',
        description: 'Add compound indexes for user and status fields',
        priority: 'High',
        status: 'Pending',
        category: 'Backend',
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      })
      .expect(201);

    const taskId = createdRes.body.data.task.id as string;
    expect(createdRes.body.data.task.title).toBe('Build MongoDB indexes');

    // Read single task
    const readRes = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(readRes.body.data.task.id).toBe(taskId);

    // Update task (including Kanban status transition)
    const updateRes = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        status: 'In Progress',
        priority: 'Medium',
      })
      .expect(200);
    expect(updateRes.body.data.task.status).toBe('In Progress');
    expect(updateRes.body.data.task.priority).toBe('Medium');

    // Delete task
    await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('10. Supports backend search, status/priority/category filtering, and sorting', async () => {
    const { token } = await registerUser('Kabir Verma', 'kabir@taskflow.dev');

    const tasksToSeed = [
      {
        title: 'Configure Express rate limiter',
        priority: 'High',
        status: 'In Progress',
        category: 'Security',
        dueDate: new Date(Date.now() + 2 * 86400000).toISOString(),
      },
      {
        title: 'Design sidebar responsive drawer',
        priority: 'Medium',
        status: 'Pending',
        category: 'Frontend',
        dueDate: new Date(Date.now() + 5 * 86400000).toISOString(),
      },
      {
        title: 'Write API documentation',
        priority: 'Low',
        status: 'Completed',
        category: 'Documentation',
        dueDate: new Date(Date.now() + 1 * 86400000).toISOString(),
      },
    ];

    for (const payload of tasksToSeed) {
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(201);
    }

    // Search by title
    const searchRes = await request(app)
      .get('/api/tasks?search=rate%20limiter')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(searchRes.body.data.tasks).toHaveLength(1);
    expect(searchRes.body.data.tasks[0].title).toBe('Configure Express rate limiter');

    // Filter by status & priority
    const filterRes = await request(app)
      .get('/api/tasks?status=Pending&priority=Medium')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(filterRes.body.data.tasks).toHaveLength(1);
    expect(filterRes.body.data.tasks[0].category).toBe('Frontend');

    // Sort by dueDate ascending
    const sortedRes = await request(app)
      .get('/api/tasks?sortBy=dueDate&sortOrder=asc')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(sortedRes.body.data.tasks[0].title).toBe('Write API documentation');
  });

  it('11. Prevents users from accessing, editing, or deleting another user’s tasks', async () => {
    const userA = await registerUser('Alice Owner', 'alice@taskflow.dev');
    const userB = await registerUser('Bob Outsider', 'bob@taskflow.dev');

    const created = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Alice Private Roadmap', priority: 'High' })
      .expect(201);

    const taskId = created.body.data.task.id as string;

    // User B cannot see Alice's task in list
    const bobList = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(200);
    expect(bobList.body.data.tasks).toHaveLength(0);

    // User B cannot read, update, or delete Alice's task
    await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(404);

    await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ title: 'Tampered Title' })
      .expect(404);

    await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(404);
  });

  it('12. Computes accurate real-time dashboard statistics and supports profile/password updates', async () => {
    const { token } = await registerUser('Meera Nair', 'meera@taskflow.dev', 'InitialPass123!');

    const pastDate = new Date(Date.now() - 3 * 86400000).toISOString();
    const futureDate = new Date(Date.now() + 3 * 86400000).toISOString();

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Finished API', status: 'Completed', priority: 'High', dueDate: pastDate })
      .expect(201);

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Overdue Audit', status: 'Pending', priority: 'High', dueDate: pastDate })
      .expect(201);

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Active UI', status: 'In Progress', priority: 'Medium', dueDate: futureDate })
      .expect(201);

    const statsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const { summary, weeklyProductivity, priorityDistribution } = statsRes.body.data;
    expect(summary.totalTasks).toBe(3);
    expect(summary.completedTasks).toBe(1);
    expect(summary.pendingTasks).toBe(1);
    expect(summary.inProgressTasks).toBe(1);
    expect(summary.overdueTasks).toBe(1);
    expect(summary.completionRate).toBe(33);
    expect(weeklyProductivity).toHaveLength(7);
    expect(priorityDistribution.find((p: { priority: string }) => p.priority === 'High').count).toBe(2);

    // Update profile & change password
    const profileRes = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Meera N.', roleTitle: 'Full-Stack Intern' })
      .expect(200);
    expect(profileRes.body.data.user.name).toBe('Meera N.');

    await request(app)
      .put('/api/users/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'InitialPass123!', newPassword: 'UpdatedPass456!' })
      .expect(200);

    // Verify login works with new password and fails with old
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'meera@taskflow.dev', password: 'InitialPass123!' })
      .expect(401);

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'meera@taskflow.dev', password: 'UpdatedPass456!' })
      .expect(200);
  });
});
