"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ApiRequestError } from "@/lib/api/client";
import { login, register, safeReturnTo } from "./api";
import { authenticatedUserQueryKey } from "./use-authenticated-user";

const loginSchema = z.object({
  email: z.email("Enter a valid email address").trim(),
  password: z.string().min(1, "Enter your password"),
});

const registrationSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1, "Enter your first name")
      .max(120, "First name must be 120 characters or fewer"),
    middleNames: z
      .string()
      .trim()
      .max(120, "Middle name(s) must be 120 characters or fewer"),
    lastName: z
      .string()
      .trim()
      .min(1, "Enter your last name")
      .max(120, "Last name must be 120 characters or fewer"),
    email: z.email("Enter a valid email address").trim(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type LoginValues = z.infer<typeof loginSchema>;
type RegistrationValues = z.infer<typeof registrationSchema>;

function AuthFrame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="bg-muted/30 flex min-h-dvh items-center justify-center px-4 py-10">
      <section className="bg-card w-full max-w-md space-y-6 rounded-xl border p-6 shadow-sm sm:p-8">
        <div>
          <Link
            href="/"
            className="text-brand-navy text-sm font-semibold tracking-wide"
          >
            RealBalance
          </Link>
          <h1 className="text-brand-navy mt-6 text-2xl font-semibold tracking-tight">
            {title}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm leading-6">
            {description}
          </p>
        </div>
        {children}
      </section>
    </main>
  );
}

function errorMessage(error: unknown) {
  if (error instanceof ApiRequestError) {
    if (error.code === "invalid_credentials") {
      return "Email or password is incorrect.";
    }
    if (error.code === "login_rate_limited") {
      return "Too many unsuccessful attempts. Try again in 15 minutes.";
    }
    if (error.code === "email_already_registered") {
      return "An account with this email already exists.";
    }
    return error.message;
  }
  return "We could not complete your request. Please try again.";
}

function returnToAfterAuth() {
  const value = new URLSearchParams(window.location.search).get("returnTo");
  return safeReturnTo(value) ?? "/home";
}

function FormField({
  id,
  label,
  type = "text",
  autoComplete,
  error,
  optional = false,
  ...inputProps
}: {
  id: string;
  label: string;
  type?: string;
  autoComplete?: string;
  error?: string;
  optional?: boolean;
} & ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id}>
        <FormFieldLabel required={!optional} optional={optional}>
          {label}
        </FormFieldLabel>
      </label>
      <Input
        id={id}
        type={type}
        autoComplete={autoComplete}
        required={!optional}
        aria-label={optional ? `${label} (optional)` : label}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...inputProps}
      />
      <FormFieldError id={`${id}-error`}>{error}</FormFieldError>
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [requestError, setRequestError] = useState<string | null>(null);
  const {
    register: bind,
    handleSubmit,
    formState: { errors, touchedFields, isValid, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: "all",
  });

  async function onSubmit(values: LoginValues) {
    setRequestError(null);
    try {
      await login(values.email, values.password);
      queryClient.removeQueries({ queryKey: authenticatedUserQueryKey });
      router.replace(returnToAfterAuth());
    } catch (error) {
      setRequestError(errorMessage(error));
    }
  }

  return (
    <AuthFrame
      title="Sign in"
      description="Sign in to manage your property portfolio and tax returns."
    >
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          error={touchedFields.email ? errors.email?.message : undefined}
          {...bind("email")}
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          error={touchedFields.password ? errors.password?.message : undefined}
          {...bind("password")}
        />
        {requestError && (
          <p role="alert" className="text-destructive text-sm">
            {requestError}
          </p>
        )}
        <Button
          type="submit"
          className="w-full"
          disabled={!isValid || isSubmitting}
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>
      <p className="text-muted-foreground text-center text-sm">
        Don&apos;t have an account?{" "}
        <Link
          className="text-foreground underline underline-offset-4"
          href="/register"
        >
          Create one
        </Link>
      </p>
    </AuthFrame>
  );
}

export function RegistrationForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [requestError, setRequestError] = useState<string | null>(null);
  const {
    register: bind,
    handleSubmit,
    formState: { errors, touchedFields, isValid, isSubmitting },
  } = useForm<RegistrationValues>({
    resolver: zodResolver(registrationSchema),
    mode: "all",
    defaultValues: { firstName: "", middleNames: "", lastName: "" },
  });

  async function onSubmit(values: RegistrationValues) {
    setRequestError(null);
    try {
      const registration = await register(
        values.email,
        values.password,
        values,
      );
      await login(values.email, values.password);
      queryClient.removeQueries({ queryKey: authenticatedUserQueryKey });
      router.replace(
        `/workspace/setup?workspaceId=${registration.workspace_id}`,
      );
    } catch (error) {
      setRequestError(errorMessage(error));
    }
  }

  return (
    <AuthFrame
      title="Create your account"
      description="Create an account to manage your property portfolio securely."
    >
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField
          id="first-name"
          label="First name"
          autoComplete="given-name"
          error={
            touchedFields.firstName ? errors.firstName?.message : undefined
          }
          {...bind("firstName")}
        />
        <FormField
          id="middle-names"
          label="Middle name(s)"
          optional
          autoComplete="additional-name"
          error={
            touchedFields.middleNames ? errors.middleNames?.message : undefined
          }
          {...bind("middleNames")}
        />
        <FormField
          id="last-name"
          label="Last name"
          autoComplete="family-name"
          error={touchedFields.lastName ? errors.lastName?.message : undefined}
          {...bind("lastName")}
        />
        <FormField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          error={touchedFields.email ? errors.email?.message : undefined}
          {...bind("email")}
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          error={touchedFields.password ? errors.password?.message : undefined}
          {...bind("password")}
        />
        <FormField
          id="confirm-password"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={
            touchedFields.confirmPassword
              ? errors.confirmPassword?.message
              : undefined
          }
          {...bind("confirmPassword")}
        />
        {requestError && (
          <p role="alert" className="text-destructive text-sm">
            {requestError}
          </p>
        )}
        <Button
          type="submit"
          className="w-full"
          disabled={!isValid || isSubmitting}
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
      <p className="text-muted-foreground text-center text-sm">
        Already have an account?{" "}
        <Link
          className="text-foreground underline underline-offset-4"
          href="/login"
        >
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
