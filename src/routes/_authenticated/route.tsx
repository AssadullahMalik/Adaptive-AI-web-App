import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppFrame } from "@/components/app-ui";
import { ReminderWatcher } from "@/components/reminder-watcher";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: () => (
    <AppFrame>
      <Outlet />
      <ReminderWatcher />
    </AppFrame>
  ),
});
