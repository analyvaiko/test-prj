import cookie from '@fastify/cookie';
import Fastify, { type FastifyError } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from './errors';
import { sessionRoutes } from './routes/session';
import { taskRoutes } from './routes/tasks';
import { dependencyRoutes } from './routes/dependencies';

export async function buildApp() {
  const app = Fastify({ logger: true });
  await app.register(cookie);

  app.setErrorHandler((error: FastifyError, req, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.status).send({
        code: error.code,
        message: error.message,
        details: error.details,
      });
    }
    if (error instanceof ZodError) {
      const message = error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
      return reply.code(400).send({ code: 'INVALID_REQUEST', message });
    }
    if (error.statusCode && error.statusCode < 500) {
      return reply.code(400).send({ code: 'INVALID_REQUEST', message: error.message });
    }
    req.log.error(error);
    return reply.code(500).send({ code: 'INTERNAL_ERROR', message: 'Unexpected error' });
  });

  await app.register(sessionRoutes);
  await app.register(taskRoutes);
  await app.register(dependencyRoutes);
  return app;
}
