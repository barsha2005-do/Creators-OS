import { Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { ChoiceTabs } from "@/components/choice-tabs";
import { applyTheme, type Theme } from "@/lib/preferences";

const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
];

export function ThemeChoice({ start }: { start: Theme }) {
  // A theme picked earlier in this visit is newer than what the server sent.
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme) ?? start);
  return (
    <ChoiceTabs
      label="Theme"
      value={theme}
      onChange={(next) => {
        setTheme(next);
        applyTheme(next);
      }}
      options={OPTIONS.map(({ value, label, icon: Icon }) => ({
        value,
        label: (
          <span className="flex items-center gap-1.5">
            <Icon aria-hidden className="size-3.5" />
            {label}
          </span>
        ),
      }))}
    />
  );
}
