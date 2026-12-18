"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { errorMessage } from "@/lib/http";

import { authApi } from "../../api";
import { profileSchema, type ProfileValues } from "../../schemas";
import type { User } from "../../types";
import { FormTextField } from "../form-text-field";

type ProfileSectionProps = {
  user: User;
  onUpdated: (user: User) => void;
};

export function ProfileSection({ user, onUpdated }: ProfileSectionProps) {
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: user.full_name ?? "" },
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  async function onSubmit({ full_name }: ProfileValues) {
    try {
      const updated = await authApi.updateMe({ full_name: full_name || null });
      onUpdated(updated);
      form.reset({ full_name: updated.full_name ?? "" });
      toast.success("Profile updated");
    } catch (err) {
      toast.error(errorMessage(err, "Could not update your profile"));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-2">
          <span>{user.email}</span>
          <Badge variant={user.email_verified ? "secondary" : "outline"}>
            {user.email_verified ? "Verified" : "Not verified"}
          </Badge>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <FormTextField
              label="Full name"
              autoComplete="name"
              registration={form.register("full_name")}
              error={errors.full_name}
            />
            <Button type="submit" disabled={isSubmitting || !isDirty} className="w-fit">
              Save
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
