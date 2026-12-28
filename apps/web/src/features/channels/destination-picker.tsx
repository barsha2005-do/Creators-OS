import type { ChannelDto, DestinationDto } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Field } from "@/components/field";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import { keys, useDestinations } from "@/lib/queries";

/** Chooses which Facebook Page or Pinterest board receives posts. */
export function DestinationPicker({ channel, current }: { channel: ChannelDto; current: DestinationDto }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const destinations = useDestinations(channel.id, true);
  // Until the list arrives, the current choice is the only one known.
  const options = destinations.data?.some(({ id }) => id === current.id)
    ? destinations.data
    : [current, ...(destinations.data ?? [])];

  const choose = useMutation({
    mutationFn: (destinationId: string) =>
      api<ChannelDto>(`/channels/${channel.id}/destination`, "PUT", { destinationId }),
    onSuccess: async ({ destination }) => {
      await queryClient.invalidateQueries({ queryKey: [...keys.channels, "list"] });
      toast(`Posts now go to ${destination?.name}`);
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  return (
    <div className="mt-3">
      <Field
        label={channel.platform === "facebook" ? "Page to post to" : "Board to post to"}
        error={destinations.isError ? errorMessage(destinations.error) : undefined}
      >
        {(control) => (
          <select
            {...control}
            className="input"
            value={choose.isPending ? choose.variables : current.id}
            disabled={choose.isPending}
            onChange={(event) => choose.mutate(event.target.value)}
          >
            {options.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </Field>
    </div>
  );
}
