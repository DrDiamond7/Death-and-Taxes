import { z } from 'zod';
import { insertModelSchema, insertStudentWorkContentSchema } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  models: {
    list: {
      method: 'GET' as const,
      path: '/api/models' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/models/:id' as const,
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/models' as const,
      input: insertModelSchema,
      responses: {
        201: z.any(),
        400: errorSchemas.validation,
        401: errorSchemas.notFound,
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/models/:id' as const,
      input: insertModelSchema.partial(),
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/models/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  studentWork: {
    get: {
      method: 'GET' as const,
      path: '/api/student-work/:modelId' as const,
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
      },
    },
    upsert: {
      method: 'PUT' as const,
      path: '/api/student-work/:modelId' as const,
      input: insertStudentWorkContentSchema.omit({ modelId: true }),
      responses: {
        200: z.any(),
        400: errorSchemas.validation,
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type ModelResponse = z.infer<typeof api.models.create.responses[201]>;
export type InsertModel = z.infer<typeof api.models.create.input>;
