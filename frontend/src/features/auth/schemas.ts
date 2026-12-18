import { z } from "zod";

/** Mirrors the auth service's password policy (it re-validates; this is for fast feedback). */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

const email = z.email("Enter a valid email address").max(320);

export const CODE_LENGTH = 6;
const code = z.string().regex(/^\d{6}$/, `Enter the ${CODE_LENGTH}-digit code`);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters`);

const passwordsMatch = {
  check: (v: { password: string; confirm_password: string }) => v.password === v.confirm_password,
  issue: { message: "Passwords do not match", path: ["confirm_password"] },
};

export const registerSchema = z
  .object({
    full_name: z.string().trim().max(200).optional(),
    email,
    password: newPassword,
    confirm_password: z.string(),
  })
  .refine(passwordsMatch.check, passwordsMatch.issue);

export const emailOnlySchema = z.object({ email });

export const verifyEmailSchema = z.object({ email, code });

export const resetPasswordSchema = z
  .object({ code, password: newPassword, confirm_password: z.string() })
  .refine(passwordsMatch.check, passwordsMatch.issue);

export const codeOnlySchema = z.object({ code });

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    password: newPassword,
    confirm_password: z.string(),
  })
  .refine(passwordsMatch.check, passwordsMatch.issue);

export const changeEmailSchema = z.object({
  new_email: email,
  password: z.string().min(1, "Enter your password"),
});

export const passwordOnlySchema = z.object({
  password: z.string().min(1, "Enter your password"),
});

export const profileSchema = z.object({ full_name: z.string().trim().max(200) });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type EmailOnlyValues = z.infer<typeof emailOnlySchema>;
export type VerifyEmailValues = z.infer<typeof verifyEmailSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type CodeOnlyValues = z.infer<typeof codeOnlySchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type ChangeEmailValues = z.infer<typeof changeEmailSchema>;
export type PasswordOnlyValues = z.infer<typeof passwordOnlySchema>;
export type ProfileValues = z.infer<typeof profileSchema>;

/** Only same-site relative paths are allowed as post-login destinations (no open redirect). */
export function safeNextPath(next: string | null): string {
  if (!next?.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}
