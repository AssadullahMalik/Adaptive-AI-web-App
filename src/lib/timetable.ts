export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** "09:00:00" -> "09:00" */
export function normalizeTime(value: string): string {
  const [h = "00", m = "00"] = value.split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
}

export function dayIndex(day: string): number | null {
  const idx = DAY_NAMES.findIndex((d) => d.toLowerCase().startsWith(day.trim().toLowerCase().slice(0, 3)));
  return idx >= 0 ? idx : null;
}

function atDayTime(now: Date, dayOfWeek: number, time: string): Date {
  const [h = 0, m = 0] = normalizeTime(time).split(":").map(Number);
  const d = new Date(now);
  d.setDate(now.getDate() + ((dayOfWeek - now.getDay() + 7) % 7));
  d.setHours(h, m, 0, 0);
  return d;
}

/** The class happening now, or the soonest upcoming one within the next week. */
export function getNextClass<T extends { dayOfWeek: number; startTime: string; endTime: string }>(
  entries: T[],
  now = new Date(),
): T | null {
  const ranked = entries
    .map((entry) => {
      const start = atDayTime(now, entry.dayOfWeek, entry.startTime);
      const end = atDayTime(now, entry.dayOfWeek, entry.endTime);
      if (end <= now) start.setDate(start.getDate() + 7);
      return { entry, start };
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  return ranked[0]?.entry ?? null;
}

export function formatTime(time: string): string {
  const [h = 0, m = 0] = normalizeTime(time).split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function isScheduleQuestion(message: string): boolean {
  return /\b(class|classes|schedule|timetable|next class|tomorrow|today|where is my|what do i have)\b/i.test(message);
}
