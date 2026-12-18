import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Mic, Plus, Send, Trash2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { conversationsQuery, messagesQuery } from "@/lib/data";
import { sendChatMessage } from "@/lib/ai.functions";
import { supabase } from "@/integrations/supabase/client";
import { ErrorBanner, Markdown, errorText } from "@/components/app-ui";
import { usePreferences } from "@/hooks/use-preferences";
import { speak, useDictation } from "@/hooks/use-speech";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/assistant")({
  validateSearch: (s: Record<string, unknown>): { c?: string } => (typeof s["c"] === "string" ? { c: s["c"] } : {}),
  head: () => ({
    meta: [
      { title: "Ask Adaptive AI" },
      { name: "description", content: "Chat with your AI study assistant." },
      { property: "og:title", content: "Ask Adaptive AI" },
      { property: "og:description", content: "Chat with your AI study assistant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(conversationsQuery),
  component: Assistant,
});

const suggestions = ["What is my next class?", "What do I have tomorrow?", "Explain recursion with an example", "Make me a study plan for exams"];

function Assistant() {
  const { c } = Route.useSearch();
  const conversationId = c ?? null;
  const navigate = useNavigate({ from: Route.fullPath });
  const qc = useQueryClient();
  const { prefs } = usePreferences();
  const send = useServerFn(sendChatMessage);
  const { data: conversations } = useSuspenseQuery(conversationsQuery);
  const { data: messages = [] } = useQuery(messagesQuery(conversationId));
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [lastFailed, setLastFailed] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const dictation = useDictation((t) => setInput((v) => (v ? `${v} ${t}` : t)));

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending]);

  const submit = async (text: string) => {
    const message = text.trim();
    if (!message || pending) return;
    setInput("");
    setError("");
    setPending(message);
    try {
      const res = await send({ data: { conversationId, message } });
      await qc.invalidateQueries({ queryKey: ["messages", res.conversationId] });
      await qc.invalidateQueries({ queryKey: ["conversations"] });
      if (res.conversationId !== conversationId) navigate({ search: { c: res.conversationId } });
      if (prefs.autoRead) speak(res.answer);
    } catch (err) {
      setLastFailed(message);
      setError(errorText(err, "Unable to send your message."));
    } finally {
      setPending(null);
    }
  };

  const remove = async (id: string) => {
    const { error: e } = await supabase.from("ai_conversations").delete().eq("id", id);
    if (e) { toast.error("Couldn't delete the conversation."); return; }
    await qc.invalidateQueries({ queryKey: ["conversations"] });
    if (id === conversationId) navigate({ search: {} });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <Button variant="outline" className="w-full" onClick={() => navigate({ search: {} })}><Plus className="h-4 w-4" /> New chat</Button>
        <div className="mt-3 grid gap-1">
          {conversations.map((cv) => (
            <div key={cv.id} className={`group grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-lg ${cv.id === conversationId ? "bg-secondary" : "hover:bg-muted"}`}>
              <button className="truncate px-3 py-2 text-left text-sm" onClick={() => navigate({ search: { c: cv.id } })}>{cv.title || "Conversation"}</button>
              <button aria-label="Delete conversation" className="px-2 text-muted-foreground hover:text-destructive" onClick={() => remove(cv.id)}><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
      </aside>

      <div className="flex min-h-[calc(100vh-10rem)] flex-col">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold tracking-tight">Ask Adaptive AI</h1>
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => navigate({ search: {} })}><Plus className="h-4 w-4" /> New</Button>
        </div>

        <div className="mt-4 flex-1 space-y-3">
          {messages.length === 0 && !pending ? (
            <div className="rounded-[var(--radius)] border border-dashed p-6 text-center">
              <p className="font-bold">Ask about your classes or anything you're studying.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {suggestions.map((s) => <button key={s} onClick={() => submit(s)} className="rounded-full bg-secondary px-3 py-1.5 text-sm font-semibold text-secondary-foreground">{s}</button>)}
              </div>
            </div>
          ) : null}
          {messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">{m.content}</div>
            ) : (
              <div key={m.id} className="max-w-[90%] rounded-2xl rounded-bl-md border bg-card px-4 py-2">
                <Markdown>{m.content}</Markdown>
                <button onClick={() => speak(m.content)} aria-label="Read aloud" className="mb-1 text-muted-foreground hover:text-primary"><Volume2 className="h-4 w-4" /></button>
              </div>
            ),
          )}
          {pending ? (
            <>
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">{pending}</div>
              <div className="w-fit rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">Sending to Adaptive AI…</div>
            </>
          ) : null}
          <ErrorBanner message={error} />
          {error && lastFailed ? <button className="text-sm font-bold text-primary" onClick={() => submit(lastFailed)}>Try again</button> : null}
          <div ref={endRef} />
        </div>

        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void submit(input); }} className="sticky bottom-20 mt-4 flex items-end gap-2 rounded-2xl border bg-card p-2 md:bottom-4">
          <Textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void submit(input); } }} placeholder="Ask a question..." aria-label="Message" rows={1} className="min-h-11 resize-none border-0 shadow-none focus-visible:ring-0" />
          {dictation.supported ? (
            <Button type="button" size="icon" variant={dictation.listening ? "default" : "ghost"} onClick={dictation.toggle} aria-label={dictation.listening ? "Stop listening" : "Speak your question"}><Mic className="h-5 w-5" /></Button>
          ) : null}
          <Button type="submit" size="icon" disabled={!input.trim() || !!pending} aria-label="Send"><Send className="h-5 w-5" /></Button>
        </form>
      </div>
    </div>
  );
}
