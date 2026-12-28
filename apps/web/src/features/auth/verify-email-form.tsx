"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/button";
import { api, errorMessage } from "@/lib/api";
import { useLinkToken } from "./use-link-token";

/** Asks for a click, because mail scanners open links on their own. */
export function VerifyEmailForm() {
  const token = useLinkToken();
  const verify = useMutation({ mutationFn: () => api("/auth/verify-email", "POST", { token }) });

  if (verify.isSuccess) {
    return (
      <>
        <h1 className="text-2xl">Email confirmed</h1>
        <p className="text-muted mt-2 mb-6">You can send messages now.</p>
        {/* A full load, so the app picks up the change. */}
        <Button onClick={() => window.location.assign("/")}>Open Postroom</Button>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl">Confirm your email</h1>
      {token === "" ? (
        <p className="text-danger mt-2">This link is incomplete. Open it again from the email.</p>
      ) : (
        <>
          <p className="text-muted mt-2 mb-6">One click and you are done.</p>
          {verify.isError && (
            <p role="alert" className="text-danger mb-4">
              {errorMessage(verify.error)}
            </p>
          )}
          <Button disabled={!token || verify.isPending} onClick={() => verify.mutate()}>
            Confirm email
          </Button>
        </>
      )}
    </>
  );
}
