import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { BookOpen, Camera, FileText, Languages, ListChecks, Mic, Send, ScanText, type LucideIcon } from "lucide-react";
import { profileQuery, timetableQuery } from "@/lib/data";
import { DAY_NAMES, formatTime, getNextClass } from "@/lib/timetable";
import { runTextTool } from "@/lib/ai.functions";
import { AnswerCard, Card, ErrorBanner, Loading, errorText } from "@/components/app-ui";
import { usePreferences } from "@/hooks/use-preferences";
import { speak, useDictation } from "@/hooks/use-speech";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "Home — Adaptive AI" },
      { name: "description", content: "Your day at a glance: next class and quick AI help." },
      { property: "og:title", content: "Home — Adaptive AI" },
      { property: "og:description", content: "Your day at a glance: next class and quick AI help." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(timetableQuery), context.queryClient.ensureQueryData(profileQuery)]),
  component: Home,
});

const tools: { to: "/camera" | "/explain-image" | "/read-text" | "/summarize" | "/translate" | "/assistant"; label: string; icon: LucideIcon; desc: string }[] = [
  { to: "/camera", label: "Solve MCQ", icon: ListChecks, desc: "Snap a question" },
  { to: "/explain-image", label: "Explain image", icon: Camera, desc: "Notes & diagrams" },
  { to: "/read-text", label: "Read text", icon: ScanText, desc: "Explain a text file" },
  { to: "/summarize", label: "Summarize file", icon: FileText, desc: "PDF or text" },
  { to: "/translate", label: "Translate", icon: Languages, desc: "Any language" },
  { to: "/assistant", label: "Study chat", icon: BookOpen, desc: "Ask anything" },
];

function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function Home() {
  const { data: classes } = useSuspenseQuery(timetableQuery);
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { prefs } = usePreferences();
  const ask = useServerFn(runTextTool);
  const [now, setNow] = useState(() => new Date());
  const [input, setInput] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dictation = useDictation((t) => setInput((v) => (v ? `${v} ${t}` : t)));

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const name = profile?.full_name && profile.full_name !== "Student" ? profile.full_name : titleCase(profile?.email.split("@")[0] ?? "Student");
  const first = name.split(/\s+/)[0] ?? name;
  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";
  const today = classes.filter((c) => c.dayOfWeek === now.getDay());
  const next = getNextClass(classes, now);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt || busy) return;
    setBusy(true);
    setError("");
    setAnswer("");
    try {
      const res = await ask({ data: { tool: "ask", text: prompt } });
      setAnswer(res.answer);
      setInput("");
      if (prefs.autoRead) speak(res.answer);
    } catch (err) {
      setError(errorText(err, "Unable to send your question. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold tracking-[0.14em] text-primary">ADAPTIVE AI</p>
        <Link to="/profile" aria-label="Open profile" className="grid h-10 w-10 place-items-center rounded-full bg-secondary font-bold text-primary">
          {name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
        </Link>
      </div>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{greeting}, {first} 👋</h1>
      <p className="mt-2 text-muted-foreground">
        {today.length === 0 ? "You have no classes today. Great time to catch up!" : `You have ${today.length} ${today.length === 1 ? "class" : "classes"} today.`}
      </p>

      <div className="mt-6 rounded-[1.5rem] bg-ink p-6 text-ink-foreground">
        {next ? (
          <>
            <p className="text-[11px] font-bold tracking-[0.16em] text-glow">NEXT CLASS · {DAY_NAMES[next.dayOfWeek]?.toUpperCase()}</p>
            <p className="mt-3 text-2xl font-extrabold">{next.subject}</p>
            <p className="mt-1 opacity-80">
              {formatTime(next.startTime)} – {formatTime(next.endTime)}
              {next.room ? ` · ${next.room}` : ""}
              {next.teacher ? ` · ${next.teacher}` : ""}
            </p>
          </>
        ) : (
          <>
            <p className="text-[11px] font-bold tracking-[0.16em] text-glow">YOUR TIMETABLE</p>
            <p className="mt-3 text-xl font-bold">No classes saved yet</p>
            <Button asChild variant="secondary" className="mt-4"><Link to="/schedule">Add your timetable</Link></Button>
          </>
        )}
      </div>

      <form onSubmit={submit} className="mt-6 flex gap-2">
        <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask Adaptive AI anything…" aria-label="Ask a question" className="h-12 rounded-full px-5" />
        {dictation.supported ? (
          <Button type="button" variant={dictation.listening ? "default" : "outline"} size="icon" className="h-12 w-12 shrink-0 rounded-full" onClick={dictation.toggle} aria-label={dictation.listening ? "Stop listening" : "Speak your question"}>
            <Mic className="h-5 w-5" />
          </Button>
        ) : null}
        <Button type="submit" size="icon" className="h-12 w-12 shrink-0 rounded-full" disabled={busy || !input.trim()} aria-label="Send question">
          <Send className="h-5 w-5" />
        </Button>
      </form>
      {busy ? <Loading label="Adaptive AI is thinking…" /> : null}
      <ErrorBanner message={error} />
      {answer ? <AnswerCard text={answer} /> : null}

      <h2 className="mt-8 text-lg font-bold">Study tools</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tools.map(({ to, label, icon: Icon, desc }) => (
          <Link key={to} to={to} className="rounded-[var(--radius)] border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-secondary/50">
            <Icon className="h-6 w-6 text-primary" />
            <p className="mt-3 font-bold">{label}</p>
            <p className="text-xs text-muted-foreground">{desc}</p>
          </Link>
        ))}
      </div>

      {today.length > 0 ? (
        <>
          <h2 className="mt-8 text-lg font-bold">Today</h2>
          <div className="mt-3 grid gap-2">
            {today.map((c) => (
              <Card key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-bold">{c.subject}</p>
                  <p className="text-sm text-muted-foreground">{c.room ?? "No room"}{c.teacher ? ` · ${c.teacher}` : ""}</p>
                </div>
                <p className="text-sm font-semibold text-primary">{formatTime(c.startTime)}</p>
              </Card>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
