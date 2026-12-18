import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { normalizeTime } from "./timetable";

export type ClassEntry = {
  id: string;
  subjectId: string;
  subject: string;
  code: string | null;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string | null;
  teacher: string | null;
  reminderId: string | null;
  reminderMinutes: number;
  reminderEnabled: boolean;
};

export const timetableQuery = queryOptions({
  queryKey: ["timetable"],
  queryFn: async (): Promise<ClassEntry[]> => {
    const { data, error } = await supabase
      .from("timetable_entries")
      .select("id, subject_id, day_of_week, start_time, end_time, room, teacher, subjects(name, code), reminders(id, minutes_before, enabled)")
      .order("day_of_week")
      .order("start_time");
    if (error) throw error;
    return (data ?? []).map((e) => {
      const r = Array.isArray(e.reminders) ? e.reminders[0] : e.reminders;
      return {
        id: e.id,
        subjectId: e.subject_id,
        subject: e.subjects?.name ?? "",
        code: e.subjects?.code ?? null,
        dayOfWeek: e.day_of_week,
        startTime: normalizeTime(e.start_time),
        endTime: normalizeTime(e.end_time),
        room: e.room,
        teacher: e.teacher,
        reminderId: r?.id ?? null,
        reminderMinutes: r?.minutes_before ?? 15,
        reminderEnabled: r?.enabled ?? false,
      };
    });
  },
});

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const { data, error } = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
    if (error) throw error;
    return data ?? { id: u.user.id, full_name: "Student", email: u.user.email ?? "", student_id: null, department: null, semester: null, profile_image_url: null, created_at: "", updated_at: "" };
  },
});

export const conversationsQuery = queryOptions({
  queryKey: ["conversations"],
  queryFn: async () => {
    const { data, error } = await supabase.from("ai_conversations").select("id, title, updated_at").order("updated_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export const messagesQuery = (conversationId: string | null) =>
  queryOptions({
    queryKey: ["messages", conversationId],
    queryFn: async () => {
      if (!conversationId) return [];
      const { data, error } = await supabase.from("ai_messages").select("id, role, content, created_at").eq("conversation_id", conversationId).order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });

export const mcqHistoryQuery = queryOptions({
  queryKey: ["mcq-history"],
  queryFn: async () => {
    const { data, error } = await supabase.from("mcq_history").select("id, question, answer, explanation, created_at").order("created_at", { ascending: false }).limit(50);
    if (error) throw error;
    return data ?? [];
  },
});

export type NewClass = { subject: string; code?: string | null; teacher?: string | null; room?: string | null; dayOfWeek: number; startTime: string; endTime: string; reminderMinutes?: number };

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Please sign in again.");
  return data.user.id;
}

export async function addClass(input: NewClass): Promise<void> {
  const userId = await currentUserId();
  const name = input.subject.trim();
  if (!name) throw new Error("Subject name is required.");
  if (input.endTime <= input.startTime) throw new Error("End time must be after the start time.");
  const { data: existing } = await supabase.from("subjects").select("id").eq("user_id", userId).ilike("name", name).maybeSingle();
  let subjectId = existing?.id;
  if (!subjectId) {
    const { data: created, error } = await supabase
      .from("subjects")
      .insert({ user_id: userId, name, code: input.code || null, teacher: input.teacher || null, default_room: input.room || null })
      .select("id")
      .single();
    if (error) throw error;
    subjectId = created.id;
  }
  const { data: entry, error } = await supabase
    .from("timetable_entries")
    .insert({ user_id: userId, subject_id: subjectId, day_of_week: input.dayOfWeek, start_time: input.startTime, end_time: input.endTime, room: input.room || null, teacher: input.teacher || null })
    .select("id")
    .single();
  if (error) throw error;
  await supabase.from("reminders").insert({ user_id: userId, timetable_entry_id: entry.id, minutes_before: input.reminderMinutes ?? 15, enabled: true });
}

export async function deleteClass(id: string) {
  const { error } = await supabase.from("timetable_entries").delete().eq("id", id);
  if (error) throw error;
}

export async function setReminder(entry: ClassEntry, enabled: boolean) {
  const userId = await currentUserId();
  if (entry.reminderId) {
    const { error } = await supabase.from("reminders").update({ enabled }).eq("id", entry.reminderId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("reminders").insert({ user_id: userId, timetable_entry_id: entry.id, minutes_before: 15, enabled });
    if (error) throw error;
  }
}

export function fileToAttachment(file: File): Promise<{ mimeType: string; dataBase64: string; filename: string }> {
  return new Promise((resolve, reject) => {
    if (file.size > 8 * 1024 * 1024) return reject(new Error("Files must be 8 MB or smaller."));
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve({ mimeType: file.type || "application/octet-stream", dataBase64: result.slice(result.indexOf(",") + 1), filename: file.name });
    };
    reader.onerror = () => reject(new Error("The selected file could not be opened."));
    reader.readAsDataURL(file);
  });
}
