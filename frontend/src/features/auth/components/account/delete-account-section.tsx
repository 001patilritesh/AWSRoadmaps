"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { errorMessage } from "@/lib/http";

import { authApi } from "../../api";
import { passwordOnlySchema, type PasswordOnlyValues } from "../../schemas";
import { FormTextField } from "../form-text-field";

export function DeleteAccountSection() {
  const router = useRouter();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const form = useForm<PasswordOnlyValues>({
    resolver: zodResolver(passwordOnlySchema),
    defaultValues: { password: "" },
  });
  const { errors } = form.formState;

  async function deleteAccount() {
    setFormError(null);
    setIsDeleting(true);
    try {
      await authApi.deleteAccount(form.getValues("password"));
    } catch (err) {
      setIsDeleting(false);
      setIsConfirmOpen(false);
      setFormError(errorMessage(err, "Could not delete your account"));
      return;
    }
    router.replace("/login?deleted=1");
    router.refresh();
  }

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle>Delete account</CardTitle>
        <CardDescription>
          Permanently removes your personal data and signs you out everywhere. This can&apos;t be
          undone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(() => setIsConfirmOpen(true))} noValidate>
          <FieldGroup>
            <FormTextField
              label="Current password"
              type="password"
              autoComplete="current-password"
              registration={form.register("password")}
              error={errors.password}
            />
            {formError && <FieldError>{formError}</FieldError>}
            <Button type="submit" variant="destructive" className="w-fit">
              Delete my account
            </Button>
          </FieldGroup>
        </form>
        <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                Your profile and sign-in will be removed and every device signed out. This
                can&apos;t be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep my account</AlertDialogCancel>
              <Button variant="destructive" onClick={deleteAccount} disabled={isDeleting}>
                {isDeleting ? "Deleting…" : "Delete account"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
