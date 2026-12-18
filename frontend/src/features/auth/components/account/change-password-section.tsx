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
  PASSWORD_MIN_LENGTH,
  changePasswordSchema,
  type ChangePasswordValues,
} from "../../schemas";
import { FormTextField } from "../form-text-field";

type ChangePasswordSectionProps = {
  /** Called after success: other sessions were signed out, so the list should reload. */
  onChanged: () => void;
};

export function ChangePasswordSection({ onChanged }: ChangePasswordSectionProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: "", password: "", confirm_password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit({ current_password, password }: ChangePasswordValues) {
    setFormError(null);
    try {
      await authApi.changePassword(current_password, password);
    } catch (err) {
      setFormError(errorMessage(err, "Could not change your password"));
      return;
    }
    form.reset();
    toast.success("Password changed", { description: "Your other devices were signed out." });
    onChanged();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>Changing it signs you out on every other device.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <FormTextField
              label="Current password"
              type="password"
              autoComplete="current-password"
              registration={form.register("current_password")}
              error={errors.current_password}
            />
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
            <Button type="submit" disabled={isSubmitting} className="w-fit">
              {isSubmitting ? "Saving…" : "Change password"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
