import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { timetableQuery } from "@/lib/data";
import { usePreferences } from "@/hooks/use-preferences";
import { formatTime } from "@/lib/timetable";

/** Shows a browser notification before each class with a reminder on, while the app is open. */
export function ReminderWatcher() {
  const { prefs } = usePreferences();
  const { data } = useQuery({ ...timetableQuery, enabled: prefs.reminders });
  const fired = useRef(new Set<string>());
  useEffect(() => {
    if (!prefs.reminders || !data || !("Notification" in window) || Notification.permission !== "granted") return;
    const check = () => {
      const now = new Date();
      for (const c of data) {
        if (!c.reminderEnabled || c.dayOfWeek !== now.getDay()) continue;
        const [h = 0, m = 0] = c.startTime.split(":").map(Number);
        const start = new Date(now);
        start.setHours(h, m, 0, 0);
        const mins = (start.getTime() - now.getTime()) / 60000;
        const key = `${c.id}-${now.toDateString()}`;
        if (mins > 0 && mins <= c.reminderMinutes && !fired.current.has(key)) {
          fired.current.add(key);
          new Notification(`${c.subject} starts at ${formatTime(c.startTime)}`, { body: c.room ? `Room ${c.room}` : "Time to head to class." });
        }
      }
    };
    check();
    const t = setInterval(check, 60_000);
    return () => clearInterval(t);
  }, [data, prefs.reminders]);
  return null;
}
