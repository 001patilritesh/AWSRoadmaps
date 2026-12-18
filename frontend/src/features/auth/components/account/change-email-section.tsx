"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { errorMessage } from "@/lib/http";
import { toast } from "sonner";

import { authApi } from "../../api";
import {
  changeEmailSchema,
  codeOnlySchema,
  type ChangeEmailValues,
  type CodeOnlyValues,
} from "../../schemas";
import type { User } from "../../types";
import { CodeField } from "../code-field";
import { FormTextField } from "../form-text-field";

type ChangeEmailSectionProps = {
  onChanged: (user: User) => void;
};

/** Step 1: new address + password. Step 2: the code sent to the new address. */
export function ChangeEmailSection({ onChanged }: ChangeEmailSectionProps) {
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email address</CardTitle>
        <CardDescription>
          {pendingEmail
            ? `Enter the 6-digit code we sent to ${pendingEmail}.`
            : "We'll send a 6-digit code to the new address. Your email changes once you enter it."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {pendingEmail ? (
          <ConfirmStep
            onDone={(user) => {
              setPendingEmail(null);
              onChanged(user);
            }}
            onCancel={() => setPendingEmail(null)}
          />
        ) : (
          <RequestStep onSent={setPendingEmail} />
        )}
      </CardContent>
    </Card>
  );
}

function RequestStep({ onSent }: { onSent: (email: string) => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ChangeEmailValues>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { new_email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function submit({ new_email, password }: ChangeEmailValues) {
    setFormError(null);
    try {
      await authApi.requestEmailChange(password, new_email);
    } catch (err) {
      setFormError(errorMessage(err, "Could not start the email change"));
      return;
    }
    onSent(new_email);
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate>
      <FieldGroup>
        <FormTextField
          label="New email"
          type="email"
          autoComplete="email"
          registration={form.register("new_email")}
          error={errors.new_email}
        />
        <FormTextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          registration={form.register("password")}
          error={errors.password}
        />
        {formError && <FieldError>{formError}</FieldError>}
        <Button type="submit" disabled={isSubmitting} className="w-fit">
          {isSubmitting ? "Sending…" : "Send code"}
        </Button>
      </FieldGroup>
    </form>
  );
}

type ConfirmStepProps = {
  onDone: (user: User) => void;
  onCancel: () => void;
};

function ConfirmStep({ onDone, onCancel }: ConfirmStepProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<CodeOnlyValues>({
    resolver: zodResolver(codeOnlySchema),
    defaultValues: { code: "" },
  });
  const { isSubmitting } = form.formState;

  async function submit({ code }: CodeOnlyValues) {
    setFormError(null);
    try {
      const user = await authApi.confirmEmailChange(code);
      toast.success("Sign-in email changed", { description: `It is now ${user.email}.` });
      onDone(user);
    } catch (err) {
      form.resetField("code");
      setFormError(errorMessage(err, "Could not confirm the new email"));
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate>
      <FieldGroup>
        <CodeField control={form.control} name="code" />
        {formError && <FieldError>{formError}</FieldError>}
        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Confirming…" : "Confirm new email"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
