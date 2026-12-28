"use client";

import type { Role } from "@postroom/shared";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { useAuthForm } from "./use-auth-form";

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "creator", label: "Creator" },
  { value: "brand", label: "Brand" },
  { value: "collaborator", label: "Collaborator" },
];

const TEXT_FIELDS = [
  { name: "name", label: "Name", type: "text", autoComplete: "name", hint: undefined },
  {
    name: "handle",
    label: "Handle",
    type: "text",
    autoComplete: "username",
    hint: "How people find you, such as @maya.makes",
  },
  { name: "email", label: "Email", type: "email", autoComplete: "email", hint: undefined },
  {
    name: "password",
    label: "Password",
    type: "password",
    autoComplete: "new-password",
    hint: "At least 10 characters",
  },
] as const;

export function RegisterForm() {
  const { submit, busy, message, fields } = useAuthForm("/auth/register");
  const [role, setRole] = useState<Role>("creator");
  const [values, setValues] = useState({ name: "", handle: "", email: "", password: "" });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    submit({ ...values, role });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <h1 className="text-2xl">Create your account</h1>
      {message && (
        <p role="alert" className="text-danger">
          {message}
        </p>
      )}
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">I am a</legend>
        <div className="grid grid-cols-3 gap-2">
          {ROLE_OPTIONS.map(({ value, label }) => (
            <label
              key={value}
              className="border-line has-checked:border-primary has-checked:bg-primary-wash has-focus-visible:outline-primary rounded-lg border px-2 py-2 text-center text-sm font-semibold has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="role"
                className="sr-only"
                checked={role === value}
                onChange={() => setRole(value)}
              />
              {label}
            </label>
          ))}
        </div>
        <p className="text-muted mt-1 text-sm">
          {role === "creator" ? "Schedule posts and receive messages." : "Find creators and send them messages."}
        </p>
      </fieldset>
      {TEXT_FIELDS.map(({ name, label, type, autoComplete, hint }) => (
        <Field key={name} label={label} hint={hint} error={fields[name]}>
          {(control) => (
            <input
              {...control}
              type={type}
              autoComplete={autoComplete}
              className="input"
              value={values[name]}
              onChange={(event) => setValues({ ...values, [name]: event.target.value })}
            />
          )}
        </Field>
      ))}
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-muted text-sm">
        Already registered?{" "}
        <Link href="/login" className="text-primary font-semibold underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
