import type { NotificationDto } from "@postroom/shared";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";

/* Alerts from the browser itself, shown while Postroom is open in a background tab. */

const STORAGE_KEY = "postroom_alerts";
const CHANGED = "postroom-alerts-changed";

const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
};
const isOn = () =>
  "Notification" in window && Notification.permission === "granted" && localStorage.getItem(STORAGE_KEY) === "on";

export const useAlertsOn = () => useSyncExternalStore(subscribe, isOn, () => false);

/** Returns why it could not be turned on, if so. */
export async function setAlerts(on: boolean): Promise<string | null> {
  if (on) {
    if (!("Notification" in window)) return "This browser does not support notifications";
    if ((await Notification.requestPermission()) !== "granted") {
      return "Your browser blocks notifications from Postroom. Allow them in its site settings.";
    }
  }
  localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  window.dispatchEvent(new Event(CHANGED));
  return null;
}

export function BrowserAlerts() {
  const router = useRouter();
  const enabled = useAlertsOn();
  const newestSeen = useRef<string | null>(null);
  const { data } = useQuery({
    queryKey: [...keys.notifications, "alerts"],
    queryFn: () => api<NotificationDto[]>("/notifications?limit=10"),
    enabled,
    refetchInterval: 30_000,
    refetchIntervalInBackground: true,
  });

  useEffect(() => {
    if (!data) return;
    const since = newestSeen.current;
    newestSeen.current = data[0]?.createdAt ?? new Date().toISOString();
    // The first answer only sets the starting point, and a visible page has its own bell.
    if (since === null || !document.hidden) return;
    for (const { id, title, body, href } of data.filter((item) => !item.read && item.createdAt > since)) {
      // The tag keeps several open tabs from showing the same alert twice.
      const alert = new Notification(title, { body, tag: id });
      alert.onclick = () => {
        window.focus();
        router.push(href);
        alert.close();
      };
    }
  }, [data, router]);
  return null;
}
