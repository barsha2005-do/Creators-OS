import { PLATFORMS, type ChannelDto, type PlatformId } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { useToast } from "@/components/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { keys } from "@/lib/queries";

/** Practice mode has no sign-in, so an account is just a name. */
export function PracticeConnectForm({ platform, onDone }: { platform: PlatformId; onDone: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [handle, setHandle] = useState("");
  const connect = useMutation({
    mutationFn: () => api<ChannelDto>("/channels", "PUT", { platform, handle }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.channels });
      toast(`${PLATFORMS[platform].name} connected`);
      onDone();
    },
  });
  const error = connect.isError
    ? (connect.error instanceof ApiError && connect.error.fields.handle) || errorMessage(connect.error)
    : undefined;

  return (
    <form
      className="mt-3 space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        connect.mutate();
      }}
    >
      <Field label={`${PLATFORMS[platform].name} account name`} error={error}>
        {(control) => (
          <input
            {...control}
            autoFocus
            className="input"
            value={handle}
            onChange={(event) => setHandle(event.target.value)}
          />
        )}
      </Field>
      <div className="flex gap-2">
        <Button type="submit" disabled={connect.isPending}>
          Connect
        </Button>
        <Button variant="quiet" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
