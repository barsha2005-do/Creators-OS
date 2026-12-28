"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { useAuthForm } from "./use-auth-form";

export function LoginForm() {
  const { submit, busy, message, fields } = useAuthForm("/auth/login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    submit({ email, password });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <h1 className="text-2xl">Sign in</h1>
      {message && (
        <p role="alert" className="text-danger">
          {message}
        </p>
      )}
      <Field label="Email" error={fields.email}>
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
      <Field label="Password" error={fields.password}>
        {(control) => (
          <input
            {...control}
            type="password"
            autoComplete="current-password"
            className="input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        )}
      </Field>
      <p className="text-sm">
        <Link href="/forgot-password" className="text-primary font-semibold underline">
          Forgot your password?
        </Link>
      </p>
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-muted text-sm">
        New here?{" "}
        <Link href="/register" className="text-primary font-semibold underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
