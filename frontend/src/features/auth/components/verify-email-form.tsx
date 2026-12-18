"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { errorMessage } from "@/lib/http";

import { authApi } from "../api";
import { forgetPendingEmail, recallPendingEmail } from "../pending-email";
import { verifyEmailSchema, type VerifyEmailValues } from "../schemas";
import { CodeField } from "./code-field";
import { FormTextField } from "./form-text-field";

export function VerifyEmailForm() {
  const router = useRouter();
  const [info, setInfo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<VerifyEmailValues>({
    resolver: zodResolver(verifyEmailSchema),
    defaultValues: { email: "", code: "" },
  });

  // Prefill after mount (sessionStorage exists only in the browser; no hydration mismatch).
  useEffect(() => {
    const pending = recallPendingEmail();
    if (pending) form.setValue("email", pending);
  }, [form]);
  const { errors, isSubmitting } = form.formState;

  async function onSubmit({ email, code }: VerifyEmailValues) {
    setFormError(null);
    try {
      await authApi.verifyEmail(email, code);
    } catch (err) {
      form.resetField("code");
      setFormError(errorMessage(err, "Could not verify your email"));
      return;
    }
    forgetPendingEmail();
    router.replace("/login?verified=1");
  }

  async function resend() {
    setFormError(null);
    const isEmailValid = await form.trigger("email");
    if (!isEmailValid) return;
    try {
      setInfo((await authApi.resendVerification(form.getValues("email"))).message);
    } catch (err) {
      setFormError(errorMessage(err, "Could not send a new code"));
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {info && (
          <p role="status" className="text-sm text-muted-foreground">
            {info}
          </p>
        )}
        <FormTextField
          label="Email"
          type="email"
          autoComplete="email"
          registration={form.register("email")}
          error={errors.email}
        />
        <CodeField
          control={form.control}
          name="code"
          description="Check your inbox (and spam folder). The code expires in 10 minutes."
        />
        {formError && <FieldError>{formError}</FieldError>}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Verifying…" : "Verify email"}
        </Button>
        <div className="flex items-center justify-between text-sm">
          <Button type="button" variant="link" className="h-auto p-0" onClick={resend}>
            Send a new code
          </Button>
          <Link
            href="/login"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      </FieldGroup>
    </form>
  );
}
