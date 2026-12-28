import { useMutation } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { Panel } from "@/components/panel";
import { Switch } from "@/components/switch";
import { useToast } from "@/components/toast";
import { setAlerts, useAlertsOn } from "@/features/notifications/browser-alerts";
import { api, errorMessage } from "@/lib/api";
import { useSession } from "@/lib/use-session";

function Setting({
  title,
  detail,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  detail: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <div>
        <h3 className="font-medium tracking-normal">{title}</h3>
        <p className="text-muted">{detail}</p>
      </div>
      <Switch label={title} checked={checked} disabled={disabled ?? false} onChange={onChange} />
    </div>
  );
}

export function NotificationSettings() {
  const { user } = useSession();
  const router = useRouter();
  const toast = useToast();
  const alertsOn = useAlertsOn();
  const onError = (error: Error) => toast(errorMessage(error), "error");
  const email = useMutation({
    mutationFn: (emailNotifications: boolean) => api("/auth/preferences", "PUT", { emailNotifications }),
    onSuccess: () => router.refresh(),
    onError,
  });
  const alerts = useMutation({
    mutationFn: setAlerts,
    onSuccess: (problem) => {
      if (problem) toast(problem, "error");
    },
    onError,
  });

  return (
    <Panel title="Notifications" icon={Bell} className="animate-rise">
      <div className="space-y-5">
        <Setting
          title="Email notifications"
          detail={
            user.emailVerified
              ? "Failed posts, expired accounts, messages and team news you have not read after two minutes."
              : "Starts once you confirm your email address."
          }
          checked={email.isPending ? email.variables : user.emailNotifications}
          disabled={email.isPending}
          onChange={(on) => email.mutate(on)}
        />
        <Setting
          title="Push notifications"
          detail="Shown by this browser while Postroom is open in another tab."
          checked={alertsOn}
          disabled={alerts.isPending}
          onChange={(on) => alerts.mutate(on)}
        />
      </div>
    </Panel>
  );
}
