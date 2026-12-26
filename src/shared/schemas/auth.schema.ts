import { z } from "zod";

export const userRoleSchema = z.enum(["admin", "creator", "respondent"]);
export type UserRole = z.infer<typeof userRoleSchema>;

export const userSchema = z.object({
  id: z.string(),
  email: z.email(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  role: userRoleSchema,
  createdAt: z.number(),
});
export type User = z.infer<typeof userSchema>;

export const authMeResponseSchema = z.object({
  user: userSchema.nullable(),
  hosted: z.boolean().optional(),
  devAuthEnabled: z.boolean(),
  googleOAuthConfigured: z.boolean(),
});
export type AuthMeResponse = z.infer<typeof authMeResponseSchema>;

export const devLoginSchema = z.object({
  email: z.email("Please enter a valid email address"),
  name: z.string().trim().min(1, "Name is required").max(100),
  role: userRoleSchema.optional(),
});
export type DevLoginInput = z.infer<typeof devLoginSchema>;

/** Explicit confirmation required before an account and all of its forms are deleted. */
export const deleteAccountSchema = z.object({
  confirm: z.literal("DELETE"),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
