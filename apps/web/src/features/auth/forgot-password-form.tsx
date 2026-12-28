"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { api, ApiError, errorMessage } from "@/lib/api";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const request = useMutation({ mutationFn: () => api("/auth/forgot-password", "POST", { email }) });

  if (request.isSuccess) {
    return (
      <div role="status">
        <h1 className="text-2xl">Check your email</h1>
        <p className="text-muted mt-2">
          If {email} has an account, a link to choose a new password is on its way. It works for one hour.
        </p>
      </div>
    );
  }
  const fieldError = request.error instanceof ApiError ? request.error.fields.email : undefined;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        request.mutate();
      }}
    >
      <h1 className="text-2xl">Reset your password</h1>
      {request.isError && !fieldError && (
        <p role="alert" className="text-danger">
          {errorMessage(request.error)}
        </p>
      )}
      <Field label="Email" hint="We will send a link to this address" error={fieldError}>
        {(control) => (
          <input
            {...control}
            type="email"
            autoComplete="email"
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        )}
      </Field>
      <Button type="submit" disabled={request.isPending} className="w-full">
        Send reset link
      </Button>
      <p className="text-sm">
        <Link href="/login" className="text-primary font-semibold underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
