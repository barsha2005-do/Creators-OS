import { Field } from "@/components/field";
import { formatCountdown, toLocalInput } from "@/lib/format";
import { useNow } from "@/lib/use-now";

const MINUTE = 60_000;

const inMinutes = (minutes: number) => () => new Date(Date.now() + minutes * MINUTE);
function tomorrowMorning() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return date;
}

const TIMERS = [
  { label: "30 min", at: inMinutes(30) },
  { label: "1 hour", at: inMinutes(60) },
  { label: "3 hours", at: inMinutes(180) },
  { label: "Tomorrow, 9 AM", at: tomorrowMorning },
];

function Countdown({ to }: { to: string }) {
  const remaining = new Date(to).getTime() - useNow();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (remaining <= 0) return <span className="text-danger">That time has passed. Pick a later one.</span>;
  return (
    <span className="tabular-nums">
      Goes out in {formatCountdown(remaining)} ({zone} time)
    </span>
  );
}

export function SchedulePicker({
  localTime,
  error,
  onChange,
}: {
  /** A datetime-local value in the viewer's time zone. */
  localTime: string;
  error: string | undefined;
  onChange: (localTime: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Date and time" error={error} hint={localTime && <Countdown to={localTime} />}>
        {(control) => (
          <input
            {...control}
            type="datetime-local"
            className="input"
            value={localTime}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </Field>
      <div>
        <p id="timer-label" className="mb-1 text-sm font-medium">
          Or set a timer
        </p>
        <div role="group" aria-labelledby="timer-label" className="flex flex-wrap gap-2">
          {TIMERS.map(({ label, at }) => (
            <button
              key={label}
              type="button"
              onClick={() => onChange(toLocalInput(at()))}
              className="bg-sunken hover:bg-line min-h-10 rounded-lg px-3 text-sm"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
