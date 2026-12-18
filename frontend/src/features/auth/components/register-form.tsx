"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { errorMessage } from "@/lib/http";

import { authApi } from "../api";
import { rememberPendingEmail } from "../pending-email";
import { PASSWORD_MIN_LENGTH, registerSchema, type RegisterValues } from "../schemas";
import { FormTextField } from "./form-text-field";

export function RegisterForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { full_name: "", email: "", password: "", confirm_password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit({ email, password, full_name }: RegisterValues) {
    setFormError(null);
    try {
      const result = await authApi.register({
        email,
        password,
        full_name: full_name || undefined,
      });
      if ("user" in result) {
        router.replace("/");
        router.refresh();
      } else {
        rememberPendingEmail(email);
        router.replace("/verify-email");
      }
    } catch (err) {
      setFormError(errorMessage(err, "Could not create your account"));
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormTextField
          label="Full name (optional)"
          autoComplete="name"
          registration={form.register("full_name")}
          error={errors.full_name}
        />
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
          autoComplete="new-password"
          description={`At least ${PASSWORD_MIN_LENGTH} characters. A passphrase works well.`}
          registration={form.register("password")}
          error={errors.password}
        />
        <FormTextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          registration={form.register("confirm_password")}
          error={errors.confirm_password}
        />
        {formError && <FieldError>{formError}</FieldError>}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </FieldGroup>
    </form>
  );
}
