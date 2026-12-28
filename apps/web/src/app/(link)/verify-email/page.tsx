import type { Metadata } from "next";
import { VerifyEmailForm } from "@/features/auth/verify-email-form";

export const metadata: Metadata = { title: "Confirm email" };

export default function VerifyEmailPage() {
  return <VerifyEmailForm />;
}
