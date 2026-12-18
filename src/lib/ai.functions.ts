import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { runAI, parseJson } from "./ai.server";
import { DAY_NAMES, getNextClass, isScheduleQuestion, normalizeTime } from "./timetable";

const attachment = z.object({
  mimeType: z.string().max(100),
  dataBase64: z.string().min(1).max(11_000_000),
  filename: z.string().max(200).optional(),
});

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ conversationId: z.string().uuid().nullable(), message: z.string().trim().min(1).max(4000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let conversationId = data.conversationId;
    if (!conversationId) {
      const { data: created, error } = await supabase
        .from("ai_conversations")
        .insert({ user_id: userId, title: data.message.slice(0, 80) })
        .select("id")
        .single();
      if (error) throw new Error("Unable to start a conversation.");
      conversationId = created.id;
    }
    const { error: insErr } = await supabase
      .from("ai_messages")
      .insert({ conversation_id: conversationId, role: "user", content: data.message });
    if (insErr) throw new Error("Conversation not found.");

    const { data: rows } = await supabase
      .from("ai_messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(12);
    const transcript = (rows ?? []).reverse().map((r) => `${r.role}: ${r.content}`).join("\n").slice(-6000);

    let prompt: string;
    if (isScheduleQuestion(data.message)) {
      const { data: entries } = await supabase
        .from("timetable_entries")
        .select("day_of_week, start_time, end_time, room, teacher, subjects(name, code)");
      const list = (entries ?? []).map((e) => ({
        subject: e.subjects?.name ?? "",
        code: e.subjects?.code ?? null,
        day: DAY_NAMES[e.day_of_week],
        dayOfWeek: e.day_of_week,
        startTime: normalizeTime(e.start_time),
        endTime: normalizeTime(e.end_time),
        room: e.room,
        teacher: e.teacher,
      }));
      const now = new Date();
      const facts = JSON.stringify({
        now: now.toISOString(),
        todayName: DAY_NAMES[now.getDay()],
        today: list.filter((x) => x.dayOfWeek === now.getDay()),
        tomorrow: list.filter((x) => x.dayOfWeek === (now.getDay() + 1) % 7),
        nextClass: getNextClass(list, now),
        week: list,
      });
      prompt = `You are Adaptive AI, a student assistant.
Answer using ONLY the timetable facts below. Never invent classes, rooms, or times.
If the facts do not contain the answer, say you do not have that class in the saved timetable.

TIMETABLE FACTS:
${facts}

Recent conversation:
${transcript}

Student: ${data.message}`;
    } else {
      prompt = `You are Adaptive AI, a helpful university study assistant.
Keep answers clear and practical. Do not invent the student's timetable.

Recent conversation:
${transcript}

Student: ${data.message}`;
    }

    let answer: string;
    try {
      answer = await runAI(prompt);
    } catch (e) {
      answer = e instanceof Error ? e.message : "The AI service is temporarily unavailable.";
    }
    await supabase.from("ai_messages").insert({ conversation_id: conversationId, role: "assistant", content: answer });
    await supabase.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    return { conversationId, answer };
  });

const toolSchema = z.object({
  tool: z.enum(["ask", "explain", "summarize", "translate"]),
  text: z.string().trim().min(1).max(60_000),
  language: z.string().trim().max(60).optional(),
});

export const runTextTool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => toolSchema.parse(d))
  .handler(async ({ data }) => {
    const prompts = {
      ask: `You are Adaptive AI, a helpful university study assistant. Answer clearly and practically:\n\n${data.text}`,
      explain: `Explain this for a university student in clear language:\n\n${data.text}`,
      summarize: `Summarize this study material for a university student. Give a short overview, then the key points as a bulleted list:\n\n${data.text}`,
      translate: `Translate the following text into ${data.language || "English"}. Return only the translation:\n\n${data.text}`,
    } as const;
    return { answer: await runAI(prompts[data.tool]) };
  });

export const explainFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ file: attachment, mode: z.enum(["explain", "summarize"]) }).parse(d))
  .handler(async ({ data }) => {
    const prompt =
      data.mode === "explain"
        ? "Explain the visible study material clearly for a university student. Describe relevant text, diagrams, or concepts. If the image is unclear, say what cannot be read rather than guessing."
        : "Summarize this study document for a university student: a short overview, then the key points as a bulleted list. If it cannot be read, say so instead of guessing.";
    return { answer: await runAI(prompt, data.file) };
  });

const mcqResult = z.object({
  readable: z.boolean(),
  question: z.string().nullable().optional(),
  options: z.array(z.string()).default([]),
  answer: z.string().nullable().optional(),
  explanation: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1).nullable().optional(),
});

export const solveMcq = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ file: attachment }).parse(d))
  .handler(async ({ data, context }) => {
    if (!data.file.mimeType.startsWith("image/")) throw new Error("Upload an image of the question.");
    const raw = await runAI(
      `Analyze this exam/MCQ image.
Return JSON only:
{"readable":true,"question":"","options":["A) ..."],"answer":"","explanation":"","confidence":0.0}
If the image is blurry, cropped, or unreadable, return:
{"readable":false,"question":null,"options":[],"answer":null,"explanation":"Unable to clearly read the question. Please capture a clearer image.","confidence":0}
Never guess when the question cannot be read clearly.`,
      data.file,
    );
    const parsed = mcqResult.parse(parseJson(raw));
    const result = {
      question: parsed.question ?? null,
      options: parsed.options,
      answer: parsed.readable ? (parsed.answer ?? null) : null,
      explanation: parsed.readable
        ? (parsed.explanation ?? null)
        : "Unable to clearly read the question. Please capture a clearer image.",
      confidence: parsed.readable ? (parsed.confidence ?? null) : 0,
    };
    await context.supabase.from("mcq_history").insert({ user_id: context.userId, ...result });
    return result;
  });

const extracted = z.object({
  entries: z
    .array(
      z.object({
        subject: z.string(),
        code: z.string().nullable().optional(),
        teacher: z.string().nullable().optional(),
        day: z.string(),
        startTime: z.string(),
        endTime: z.string(),
        room: z.string().nullable().optional(),
      }),
    )
    .default([]),
});

export const extractTimetable = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ file: attachment }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: upload } = await context.supabase
      .from("timetable_uploads")
      .insert({ user_id: context.userId, file_type: data.file.mimeType, processing_status: "processing" })
      .select("id")
      .single();
    try {
      const raw = await runAI(
        `Extract a university class timetable from this file.
Return JSON only in this exact shape:
{"entries":[{"subject":"","code":"","teacher":"","day":"Monday","startTime":"09:00","endTime":"10:00","room":""}]}
Rules:
- Use 24-hour HH:MM times.
- day must be a weekday name.
- Do not invent classes that are not visible.
- If nothing can be read, return {"entries":[]}.`,
        data.file,
      );
      const result = extracted.parse(parseJson(raw));
      if (upload) await context.supabase.from("timetable_uploads").update({ processing_status: "completed", extracted_data: result }).eq("id", upload.id);
      return result;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Extraction failed";
      if (upload) await context.supabase.from("timetable_uploads").update({ processing_status: "failed", error_message: msg }).eq("id", upload.id);
      throw new Error("We couldn't read a timetable from that file. Try a clearer image.");
    }
  });
