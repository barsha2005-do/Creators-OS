export function Switch({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="bg-edge aria-checked:bg-primary relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-55"
    >
      <span
        aria-hidden
        className={`bg-surface absolute top-0.5 left-0.5 size-5 rounded-full transition-transform ${checked ? "translate-x-5" : ""}`}
      />
    </button>
  );
}
