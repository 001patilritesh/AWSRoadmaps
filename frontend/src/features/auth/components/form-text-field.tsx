"use client";

import { useId } from "react";
import type { FieldError as FormFieldError, UseFormRegisterReturn } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type FormTextFieldProps = {
  label: string;
  registration: UseFormRegisterReturn;
  error?: FormFieldError;
  type?: "text" | "email" | "password";
  autoComplete: string;
  description?: string;
};

/** A labelled input wired to react-hook-form, with its validation message. */
export function FormTextField({
  label,
  registration,
  error,
  type = "text",
  autoComplete,
  description,
}: FormTextFieldProps) {
  // Unique per instance: several forms on one page may each have a "password" field.
  const id = useId();
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={!!error}
        {...registration}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={[error]} />
    </Field>
  );
}
