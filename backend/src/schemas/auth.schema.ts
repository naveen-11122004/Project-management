import { z } from 'zod';
import { emailSchema } from './common.schema';

/**
 * POST /api/auth/token - exchanges an existing account for a bearer token.
 * This is the integration point for the current frontend login flow; it does
 * not replace the login UI or the Microsoft Entra / SSO screens.
 */
export const issueTokenSchema = z.object({
  body: z.object({
    email: emailSchema,
    password: z.string().min(1, 'password is required').max(200, 'password is too long'),
  }),
});

export type IssueTokenInput = z.infer<typeof issueTokenSchema>['body'];

export const microsoftAuthSchema = z.object({
  body: z.object({
    accessToken: z.string().min(1, 'accessToken is required'),
    requestedEmail: z.string().email().optional(),
  }),
});

export type MicrosoftAuthInput = z.infer<typeof microsoftAuthSchema>['body'];
