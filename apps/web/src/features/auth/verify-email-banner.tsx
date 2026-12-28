"use client";

import { useMutation } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";

export function VerifyEmailBanner({ email }: { email: string }) {
  const resend = useMutation({ mutationFn: () => api("/auth/verify-email/resend", "POST") });
  return (
    <div className="border-line bg-surface flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-2.5 text-sm md:px-8">
      <p>
        <strong>Confirm your email to send messages.</strong> We sent a link to {email}.
      </p>
      {resend.isSuccess ? (
        <p role="status" className="text-primary font-semibold">
          Sent again
        </p>
      ) : (
        <button
          type="button"
          onClick={() => resend.mutate()}
          disabled={resend.isPending}
          className="text-primary font-semibold underline"
        >
          Send it again
        </button>
      )}
      {resend.isError && (
        <p role="alert" className="text-danger">
          {errorMessage(resend.error)}
        </p>
      )}
    </div>
  );
}
