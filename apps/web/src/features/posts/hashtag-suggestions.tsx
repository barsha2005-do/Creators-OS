import { Hash } from "lucide-react";
import { Panel } from "@/components/panel";
import { useInsights } from "@/lib/queries";

const hasTag = (body: string, tag: string) =>
  new Set<string>(body.toLowerCase().match(/#[\p{L}\p{N}_]+/gu)).has(tag.toLowerCase());

/** Tags from an AI answer first, then the ones that worked in earlier posts. */
export function HashtagSuggestions({
  body,
  extra,
  onAdd,
}: {
  body: string;
  extra: string[];
  onAdd: (tag: string) => void;
}) {
  const used = useInsights().data?.hashtags.map(({ tag }) => tag) ?? [];
  const tags = [...new Set([...extra, ...used])].filter((tag) => !hasTag(body, tag));
  return (
    <Panel title="Hashtag Suggestions" icon={Hash}>
      {tags.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                onClick={() => onAdd(tag)}
                aria-label={`Add ${tag} to the caption`}
                className="bg-sunken hover:bg-primary hover:text-on-primary min-h-8 rounded-full px-3 text-xs font-medium transition-colors"
              >
                {tag}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted text-sm">
          {used.length > 0
            ? "You have added every suggestion."
            : "Hashtags that work in your posts will be suggested here."}
        </p>
      )}
    </Panel>
  );
}
