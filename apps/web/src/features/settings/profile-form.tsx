import type { UpdateProfileInput } from "@postroom/shared";
import { useMutation } from "@tanstack/react-query";
import { User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { Panel } from "@/components/panel";
import { useToast } from "@/components/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useSession } from "@/lib/use-session";

export function ProfileForm() {
  const { user } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const isNewEmail = email.trim().toLowerCase() !== user.email;

  const save = useMutation({
    mutationFn: () =>
      api("/auth/me", "PUT", {
        name,
        email,
        currentPassword: isNewEmail ? password : undefined,
      } satisfies UpdateProfileInput),
    onSuccess: () => {
      setPassword("");
      toast(isNewEmail ? "Saved. Confirm your new address from the email we sent." : "Profile saved");
      // The session is read on the server.
      router.refresh();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });
  const fields = save.error instanceof ApiError ? save.error.fields : {};

  return (
    <Panel title="Profile" icon={User} className="animate-rise">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <div className="flex items-center gap-4">
          <Avatar name={user.name} size="large" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="text-muted truncate text-sm">@{user.handle}</p>
          </div>
        </div>
        <Field label="Name" error={fields.name}>
          {(control) => (
            <input
              {...control}
              autoComplete="name"
              maxLength={80}
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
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
        {isNewEmail && (
          <Field
            label="Current password"
            hint="Needed to change your email. You will confirm the new address by email."
            error={fields.currentPassword}
          >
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
        )}
        <Button type="submit" disabled={save.isPending || (!isNewEmail && name.trim() === user.name)}>
          Save Changes
        </Button>
      </form>
    </Panel>
  );
}
