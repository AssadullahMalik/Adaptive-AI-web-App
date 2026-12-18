import { describe, expect, it } from "vitest";
import { dayIndex, getNextClass, isScheduleQuestion, normalizeTime } from "@/lib/timetable";

// Wednesday 2026-12-09 10:30 local
const now = new Date(2026, 11, 9, 10, 30);
const e = (id: string, dayOfWeek: number, startTime: string, endTime: string) => ({ id, dayOfWeek, startTime, endTime });

describe("getNextClass", () => {
  it("returns a class in progress before later ones", () => {
    const next = getNextClass([e("later", 3, "13:00", "14:00"), e("now", 3, "10:00", "11:00")], now);
    expect(next?.id).toBe("now");
  });
  it("skips classes that already ended today and wraps to next week", () => {
    const next = getNextClass([e("ended", 3, "08:00", "09:00"), e("fri", 5, "09:00", "10:00")], now);
    expect(next?.id).toBe("fri");
    expect(getNextClass([e("ended", 3, "08:00", "09:00")], now)?.id).toBe("ended");
  });
  it("returns null with no classes", () => {
    expect(getNextClass([], now)).toBeNull();
  });
});

describe("helpers", () => {
  it("normalizes times and days", () => {
    expect(normalizeTime("9:5:00")).toBe("09:05");
    expect(dayIndex("Monday")).toBe(1);
    expect(dayIndex("xyz")).toBeNull();
  });
  it("detects schedule questions", () => {
    expect(isScheduleQuestion("What is my next class?")).toBe(true);
    expect(isScheduleQuestion("Explain photosynthesis")).toBe(false);
  });
});
