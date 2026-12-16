import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { CreateDependencyBody } from '../../../shared/schemas';
import { requireUser } from '../auth/guard';
import { db } from '../db/client';
import { withListChange } from '../db/versioning';
import { parseIfMatch } from '../http';
import { createLink, removeLink } from '../services/dependencyService';

const DependencyParams = z.object({ dependencyId: z.string().uuid() });

export const dependencyRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', requireUser);

  app.post('/api/dependencies', async (req, reply) => {
    const body = CreateDependencyBody.parse(req.body);
    const list = await withListChange(db, req.userId, parseIfMatch(req.headers['if-match']), (tx) =>
      createLink(tx, req.userId, body.predecessorId, body.followerId),
    );
    return reply.code(201).send(list);
  });

  app.delete('/api/dependencies/:dependencyId', async (req) => {
    const { dependencyId } = DependencyParams.parse(req.params);
    return withListChange(db, req.userId, parseIfMatch(req.headers['if-match']), (tx) =>
      removeLink(tx, req.userId, dependencyId),
    );
  });
};
