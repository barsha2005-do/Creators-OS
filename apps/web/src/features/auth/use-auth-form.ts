import type { LoginInput, RegisterInput, SessionDto } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api, ApiError, errorMessage } from "@/lib/api";
import { homeFor } from "@/lib/home";

/** Submits a sign-in or sign-up form, then opens the right start page. */
export function useAuthForm(path: "/auth/login" | "/auth/register") {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: LoginInput | RegisterInput) => api<SessionDto>(path, "POST", input),
    onSuccess: (session) => {
      queryClient.clear();
      router.replace(homeFor(session));
      router.refresh();
    },
  });
  return {
    submit: mutation.mutate,
    // Stays busy while the next page loads.
    busy: mutation.isPending || mutation.isSuccess,
    message: mutation.isError ? errorMessage(mutation.error) : null,
    fields: mutation.error instanceof ApiError ? mutation.error.fields : {},
  };
}
