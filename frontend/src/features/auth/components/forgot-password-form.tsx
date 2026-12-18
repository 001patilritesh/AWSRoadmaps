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
import {
  PASSWORD_MIN_LENGTH,
  emailOnlySchema,
  resetPasswordSchema,
  type EmailOnlyValues,
  type ResetPasswordValues,
} from "../schemas";
import { CodeField } from "./code-field";
import { FormTextField } from "./form-text-field";

/** Step 1: ask for a code. Step 2: enter the code with the new password. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  async function requestCode(address: string): Promise<void> {
    setSentMessage((await authApi.forgotPassword(address)).message);
    setEmail(address);
  }

  return email ? (
    <ResetStep email={email} sentMessage={sentMessage} onResend={() => requestCode(email)} />
  ) : (
    <EmailStep onSubmit={requestCode} />
  );
}

function EmailStep({ onSubmit }: { onSubmit: (email: string) => Promise<void> }) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<EmailOnlyValues>({
    resolver: zodResolver(emailOnlySchema),
    defaultValues: { email: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function submit({ email }: EmailOnlyValues) {
    setFormError(null);
    try {
      await onSubmit(email);
    } catch (err) {
      setFormError(errorMessage(err, "Could not send the code"));
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate>
      <FieldGroup>
        <FormTextField
          label="Email"
          type="email"
          autoComplete="email"
          registration={form.register("email")}
          error={errors.email}
        />
        {formError && <FieldError>{formError}</FieldError>}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Sending…" : "Send reset code"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Remembered it?{" "}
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

type ResetStepProps = {
  email: string;
  sentMessage: string | null;
  onResend: () => Promise<void>;
};

function ResetStep({ email, sentMessage, onResend }: ResetStepProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: "", password: "", confirm_password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function submit({ code, password }: ResetPasswordValues) {
    setFormError(null);
    try {
      await authApi.resetPassword(email, code, password);
    } catch (err) {
      form.resetField("code");
      setFormError(errorMessage(err, "Could not reset your password"));
      return;
    }
    router.replace("/login?reset=1");
  }

  async function resend() {
    setFormError(null);
    try {
      await onResend();
    } catch (err) {
      setFormError(errorMessage(err, "Could not send a new code"));
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate>
      <FieldGroup>
        {sentMessage && (
          <p role="status" className="text-sm text-muted-foreground">
            {sentMessage} It expires in 10 minutes.
          </p>
        )}
        <CodeField control={form.control} name="code" />
        <FormTextField
          label="New password"
          type="password"
          autoComplete="new-password"
          description={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          registration={form.register("password")}
          error={errors.password}
        />
        <FormTextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          registration={form.register("confirm_password")}
          error={errors.confirm_password}
        />
        {formError && <FieldError>{formError}</FieldError>}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Saving…" : "Set new password"}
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
