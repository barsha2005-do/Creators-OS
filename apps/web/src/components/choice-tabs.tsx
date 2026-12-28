import type { ReactNode } from "react";

/** A row of filters where one is always chosen. Scrolls sideways when it does not fit. */
export function ChoiceTabs<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="bg-sunken flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className="text-muted hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-card min-h-8 shrink-0 rounded-lg px-3 text-sm font-medium -outline-offset-2"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
