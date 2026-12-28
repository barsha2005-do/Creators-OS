"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { Field } from "@/components/field";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useLinkToken } from "./use-link-token";

export function ResetPasswordForm() {
  const token = useLinkToken();
  const [password, setPassword] = useState("");
  const reset = useMutation({ mutationFn: () => api("/auth/reset-password", "POST", { token, password }) });

  if (reset.isSuccess) {
    return (
      <>
        <h1 className="text-2xl">Password changed</h1>
        <p className="text-muted mt-2 mb-6">You were signed out everywhere. Sign in with your new password.</p>
        <ButtonLink href="/login">Sign in</ButtonLink>
      </>
    );
  }
  const fieldError = reset.error instanceof ApiError ? reset.error.fields.password : undefined;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        reset.mutate();
      }}
    >
      <h1 className="text-2xl">Choose a new password</h1>
      {token === "" && <p className="text-danger">This link is incomplete. Open it again from the email.</p>}
      {reset.isError && !fieldError && (
        <p role="alert" className="text-danger">
          {errorMessage(reset.error)}{" "}
          <Link href="/forgot-password" className="font-semibold underline">
            Send a new link
          </Link>
        </p>
      )}
      <Field label="New password" hint="At least 10 characters" error={fieldError}>
        {(control) => (
          <input
            {...control}
            type="password"
            autoComplete="new-password"
            className="input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        )}
      </Field>
      <Button type="submit" disabled={!token || reset.isPending} className="w-full">
        Change password
      </Button>
    </form>
  );
}
