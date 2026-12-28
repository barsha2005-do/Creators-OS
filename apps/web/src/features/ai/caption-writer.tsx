import { CAPTION_TONES, type CaptionRequest, type CaptionsDto, type PlatformId } from "@postroom/shared";
import { useMutation } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceTabs } from "@/components/choice-tabs";
import { Field } from "@/components/field";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useSession } from "@/lib/use-session";

type Tone = (typeof CAPTION_TONES)[number];
const capitalize = (word: string) => word[0]!.toUpperCase() + word.slice(1);

/** Asks for three captions on a topic. Not a form, because the composer around it is one. */
export function CaptionWriter({
  startTopic = "",
  platforms = [],
  useLabel,
  onUse,
}: {
  startTopic?: string;
  platforms?: PlatformId[];
  useLabel: string;
  onUse: (caption: string, hashtags: string[]) => void;
}) {
  const { aiEnabled } = useSession();
  const [topic, setTopic] = useState(startTopic);
  const [tone, setTone] = useState<Tone>("friendly");
  const write = useMutation({
    mutationFn: () => api<CaptionsDto>("/ai/captions", "POST", { topic, tone, platforms } satisfies CaptionRequest),
  });

  if (!aiEnabled) {
    return (
      <p className="well text-muted text-sm">
        The caption writer is off. To turn it on, set <code>ANTHROPIC_API_KEY</code> in <code>apps/api/.env</code> and
        restart the API.
      </p>
    );
  }
  const error = write.error
    ? ((write.error instanceof ApiError && write.error.fields.topic) || errorMessage(write.error))
    : undefined;
  return (
    <div className="space-y-4">
      <Field label="What is the post about?" error={error}>
        {(control) => (
          <textarea
            {...control}
            rows={3}
            maxLength={4000}
            className="input resize-y"
            placeholder="A topic, a few notes, or a draft to improve"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChoiceTabs<Tone>
          label="Tone"
          value={tone}
          onChange={setTone}
          options={CAPTION_TONES.map((value) => ({ value, label: capitalize(value) }))}
        />
        <Button disabled={topic.trim().length < 3 || write.isPending} onClick={() => write.mutate()}>
          <Sparkles aria-hidden className="size-4" />
          {write.isPending ? "Writing…" : write.data ? "Write three more" : "Write captions"}
        </Button>
      </div>
      <div aria-live="polite" className={write.isPending ? "opacity-60" : ""}>
        {write.data && (
          <ul className="space-y-3">
            {write.data.captions.map((caption) => (
              <li key={caption} className="well flex flex-col items-start gap-2">
                <p className="text-sm wrap-anywhere whitespace-pre-wrap">{caption}</p>
                <Button
                  size="small"
                  variant="quiet"
                  className="-ml-3"
                  onClick={() => onUse(caption, write.data.hashtags)}
                >
                  {useLabel}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
