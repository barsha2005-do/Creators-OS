const SIZES = { small: "size-8 text-xs", medium: "size-9 text-xs", large: "size-16 text-lg" };

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0]!, words.at(-1)!] : [words[0]!];
  return letters.map((word) => [...word][0] ?? "").join("");
}

/** Decorative: always place it next to the person's name. */
export function Avatar({ name, size = "medium" }: { name: string; size?: keyof typeof SIZES }) {
  return (
    <span
      aria-hidden
      className={`bg-primary text-on-primary grid shrink-0 place-items-center rounded-full font-semibold uppercase ${SIZES[size]}`}
    >
      {initials(name)}
    </span>
  );
}
