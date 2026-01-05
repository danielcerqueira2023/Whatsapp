import { z } from 'zod';
import { insertUserSchema, insertMessageSchema, users, whatsappSessions, contacts, conversations, messages } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    register: {
      method: 'POST' as const,
      path: '/api/auth/register',
      input: insertUserSchema,
      responses: {
        201: z.object({ user: z.custom<typeof users.$inferSelect>(), token: z.string() }),
        400: errorSchemas.validation,
      },
    },
    login: {
      method: 'POST' as const,
      path: '/api/auth/login',
      input: z.object({ email: z.string().email(), password: z.string() }),
      responses: {
        200: z.object({ user: z.custom<typeof users.$inferSelect>(), token: z.string() }),
        401: errorSchemas.unauthorized,
      },
    },
    me: {
      method: 'GET' as const,
      path: '/api/auth/me',
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
  users: {
    update: {
      method: 'PATCH' as const,
      path: '/api/users/me',
      input: insertUserSchema.pick({ 
        aiPrompt: true, 
        aiBio: true, 
        name: true,
        autoResponseEnabled: true,
        autoResponseMessage: true,
        autoResponseStartTime: true,
        autoResponseEndTime: true,
      }).partial(),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
  whatsapp: {
    status: {
      method: 'GET' as const,
      path: '/api/whatsapp/status',
      responses: {
        200: z.object({ status: z.string(), qrCode: z.string().optional() }),
        401: errorSchemas.unauthorized,
      },
    },
    connect: {
      method: 'POST' as const,
      path: '/api/whatsapp/connect',
      responses: {
        200: z.object({ status: z.string() }),
        401: errorSchemas.unauthorized,
      },
    },
    disconnect: {
      method: 'POST' as const,
      path: '/api/whatsapp/disconnect',
      responses: {
        200: z.object({ success: z.boolean() }),
        401: errorSchemas.unauthorized,
      },
    },
  },
  dashboard: {
    stats: {
      method: 'GET' as const,
      path: '/api/dashboard/stats',
      responses: {
        200: z.object({
          activeChats: z.number(),
          totalMessages: z.number(),
          aiPaused: z.number(),
        }),
        401: errorSchemas.unauthorized,
      },
    },
    customerSegments: {
      method: 'GET' as const,
      path: '/api/dashboard/customer-segments',
      responses: {
        200: z.object({
          active: z.array(z.custom<typeof contacts.$inferSelect & { lastMessageAt: Date | null }>()),
          new: z.array(z.custom<typeof contacts.$inferSelect & { lastMessageAt: Date | null }>()),
          inactive: z.array(z.custom<typeof contacts.$inferSelect & { lastMessageAt: Date | null }>()),
        }),
        401: errorSchemas.unauthorized,
      },
    },
  },
  conversations: {
    list: {
      method: 'GET' as const,
      path: '/api/conversations',
      responses: {
        200: z.array(z.custom<typeof conversations.$inferSelect & { contact: typeof contacts.$inferSelect, lastMessage: typeof messages.$inferSelect | null }>()),
        401: errorSchemas.unauthorized,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/conversations/:id',
      responses: {
        200: z.custom<typeof conversations.$inferSelect & { contact: typeof contacts.$inferSelect }>(),
        404: errorSchemas.notFound,
      },
    },
    messages: {
      method: 'GET' as const,
      path: '/api/conversations/:id/messages',
      responses: {
        200: z.array(z.custom<typeof messages.$inferSelect>()),
        404: errorSchemas.notFound,
      },
    },
    sendMessage: {
      method: 'POST' as const,
      path: '/api/conversations/:id/messages',
      input: z.object({ content: z.string() }),
      responses: {
        201: z.custom<typeof messages.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    pauseAi: {
      method: 'POST' as const,
      path: '/api/conversations/:id/pause-ai',
      input: z.object({ durationMinutes: z.number().optional() }),
      responses: {
        200: z.custom<typeof conversations.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    resumeAi: {
      method: 'POST' as const,
      path: '/api/conversations/:id/resume-ai',
      responses: {
        200: z.custom<typeof conversations.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    markAsRead: {
      method: 'POST' as const,
      path: '/api/conversations/:id/read',
      responses: {
        200: z.custom<typeof conversations.$inferSelect>(),
        404: errorSchemas.notFound,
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
