import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { CreateTaskBody, MoveBody, PatchTaskBody } from '../../../shared/schemas';
import { db, type Tx } from '../db/client';
import { withListChange } from '../db/versioning';
import { requireUser } from '../auth/guard';
import { parseIfMatch } from '../http';
import { loadTaskList } from '../services/taskList';
import { moveTask } from '../services/rankingService';
import { createTask, deleteTask, setStatus, updateFields } from '../services/taskService';

const TaskParams = z.object({ taskId: z.string().uuid() });

export const taskRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', requireUser);

  app.get('/api/tasks', async (req) => db.transaction((tx) => loadTaskList(tx, req.userId)));

  app.post('/api/tasks', async (req, reply) => {
    const body = CreateTaskBody.parse(req.body);
    const list = await withListChange(db, req.userId, parseIfMatch(req.headers['if-match']), (tx) =>
      createTask(tx, req.userId, body),
    );
    return reply.code(201).send(list);
  });

  app.patch('/api/tasks/:taskId', async (req) => {
    const { taskId } = TaskParams.parse(req.params);
    const body = PatchTaskBody.parse(req.body);

    // Notes and subject do not change ranking: no version check, no version bump.
    if (body.status === undefined) {
      await db.transaction((tx) => updateFields(tx, req.userId, taskId, body));
      return db.transaction((tx) => loadTaskList(tx, req.userId));
    }

    return withListChange(db, req.userId, parseIfMatch(req.headers['if-match']), async (tx: Tx) => {
      await updateFields(tx, req.userId, taskId, body);
      await setStatus(tx, req.userId, taskId, body.status!);
    });
  });

  app.delete('/api/tasks/:taskId', async (req) => {
    const { taskId } = TaskParams.parse(req.params);
    return withListChange(db, req.userId, parseIfMatch(req.headers['if-match']), (tx) =>
      deleteTask(tx, req.userId, taskId),
    );
  });

  app.post('/api/tasks/:taskId/move', async (req) => {
    const { taskId } = TaskParams.parse(req.params);
    const body = MoveBody.parse(req.body);
    return withListChange(db, req.userId, parseIfMatch(req.headers['if-match']), (tx) =>
      moveTask(tx, req.userId, taskId, body.targetPosition),
    );
  });
};
