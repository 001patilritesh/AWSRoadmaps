"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { ApiError, errorMessage } from "@/lib/http";

import { authApi } from "../api";
import { rememberPendingEmail } from "../pending-email";
import { loginSchema, safeNextPath, type LoginValues } from "../schemas";
import { FormTextField } from "./form-text-field";

const EMAIL_NOT_VERIFIED = "email_not_verified";

type LoginFormProps = {
  /** Shown above the form, e.g. after registration or a password reset. */
  notice?: string;
};

export function LoginForm({ notice }: LoginFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [isUnverified, setIsUnverified] = useState(false);
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    setIsUnverified(false);
    try {
      await authApi.login(values);
    } catch (err) {
      setIsUnverified(err instanceof ApiError && err.code === EMAIL_NOT_VERIFIED);
      setFormError(errorMessage(err, "Could not sign in"));
      return;
    }
    const next = new URLSearchParams(window.location.search).get("next");
    router.replace(safeNextPath(next));
    router.refresh();
  }

  /** Send a fresh code and continue on the verification page. */
  async function verifyEmail() {
    const email = form.getValues("email");
    try {
      await authApi.resendVerification(email);
    } catch (err) {
      setFormError(errorMessage(err, "Could not send a verification code"));
      return;
    }
    rememberPendingEmail(email);
    router.push("/verify-email");
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {notice && (
          <p role="status" className="text-sm text-muted-foreground">
            {notice}
          </p>
        )}
        <FormTextField
          label="Email"
          type="email"
          autoComplete="email"
          registration={form.register("email")}
          error={errors.email}
        />
        <FormTextField
          label="Password"
          type="password"
          autoComplete="current-password"
          registration={form.register("password")}
          error={errors.password}
        />
        <div className="-mt-3 text-right text-sm">
          <Link
            href="/forgot-password"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        {formError && <FieldError>{formError}</FieldError>}
        {isUnverified && (
          <Button type="button" variant="outline" onClick={verifyEmail}>
            Email me a verification code
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          No account?{" "}
          <Link
            href="/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create one
          </Link>
        </p>
      </FieldGroup>
    </form>
  );
}
