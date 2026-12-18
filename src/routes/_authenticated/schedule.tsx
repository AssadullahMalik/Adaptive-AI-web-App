import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Bell, Plus, Trash2, Upload } from "lucide-react";
import { addClass, deleteClass, fileToAttachment, setReminder, timetableQuery, type NewClass } from "@/lib/data";
import { DAY_NAMES, dayIndex, formatTime, getNextClass, normalizeTime } from "@/lib/timetable";
import { extractTimetable } from "@/lib/ai.functions";
import { Card, ErrorBanner, Loading, PageHeader, errorText } from "@/components/app-ui";
import { usePreferences } from "@/hooks/use-preferences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/schedule")({
  head: () => ({
    meta: [
      { title: "My Schedule — Adaptive AI" },
      { name: "description", content: "Your weekly timetable and class reminders." },
      { property: "og:title", content: "My Schedule — Adaptive AI" },
      { property: "og:description", content: "Your weekly timetable and class reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(timetableQuery),
  component: Schedule,
});

type Draft = NewClass & { key: string };
const emptyDraft = (): Draft => ({ key: crypto.randomUUID(), subject: "", code: "", teacher: "", room: "", dayOfWeek: 1, startTime: "09:00", endTime: "10:00" });

function ClassForm({ value, onChange }: { value: Draft; onChange: (d: Draft) => void }) {
  const set = (p: Partial<Draft>) => onChange({ ...value, ...p });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="grid gap-1.5 sm:col-span-2"><Label>Subject</Label><Input placeholder="Subject name" value={value.subject} onChange={(e) => set({ subject: e.target.value })} required /></div>
      <div className="grid gap-1.5">
        <Label>Day</Label>
        <Select value={String(value.dayOfWeek)} onValueChange={(v) => set({ dayOfWeek: Number(v) })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{DAY_NAMES.map((d, i) => <SelectItem key={d} value={String(i)}>{d}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5"><Label>Room</Label><Input value={value.room ?? ""} onChange={(e) => set({ room: e.target.value })} /></div>
      <div className="grid gap-1.5"><Label>Starts</Label><Input type="time" value={value.startTime} onChange={(e) => set({ startTime: e.target.value })} required /></div>
      <div className="grid gap-1.5"><Label>Ends</Label><Input type="time" value={value.endTime} onChange={(e) => set({ endTime: e.target.value })} required /></div>
      <div className="grid gap-1.5"><Label>Teacher</Label><Input value={value.teacher ?? ""} onChange={(e) => set({ teacher: e.target.value })} /></div>
      <div className="grid gap-1.5"><Label>Code</Label><Input value={value.code ?? ""} onChange={(e) => set({ code: e.target.value })} /></div>
    </div>
  );
}

function Schedule() {
  const qc = useQueryClient();
  const { data: classes } = useSuspenseQuery(timetableQuery);
  const { prefs, update } = usePreferences();
  const extract = useServerFn(extractTimetable);
  const fileRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<"today" | "week">("week");
  const [adding, setAdding] = useState<Draft | null>(null);
  const [review, setReview] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const now = new Date();
  const next = getNextClass(classes, now);
  const refresh = () => qc.invalidateQueries({ queryKey: ["timetable"] });

  const saveOne = async (e: FormEvent) => {
    e.preventDefault();
    if (!adding) return;
    try {
      await addClass(adding);
      setAdding(null);
      toast.success("Class added");
      refresh();
    } catch (err) {
      toast.error(errorText(err, "Couldn't save the class."));
    }
  };

  const importFile = async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const res = await extract({ data: { file: await fileToAttachment(file) } });
      const drafts = res.entries
        .map((x) => ({ ...emptyDraft(), subject: x.subject, code: x.code ?? "", teacher: x.teacher ?? "", room: x.room ?? "", dayOfWeek: dayIndex(x.day) ?? 1, startTime: normalizeTime(x.startTime), endTime: normalizeTime(x.endTime) }));
      if (drafts.length === 0) setError("No classes could be read from that file. Try a clearer image or add classes manually.");
      else setReview(drafts);
    } catch (err) {
      setError(errorText(err, "We couldn't read that timetable."));
    } finally {
      setBusy(false);
    }
  };

  const saveReview = async () => {
    if (!review) return;
    setBusy(true);
    let saved = 0;
    for (const d of review) {
      try {
        await addClass(d);
        saved++;
      } catch {
        /* skip invalid row */
      }
    }
    setBusy(false);
    setReview(null);
    toast.success(`Saved ${saved} of ${review.length} classes`);
    refresh();
  };

  const enableReminders = async () => {
    if (!("Notification" in window)) { toast.error("This browser doesn't support notifications."); return; }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { toast.error("Notifications are blocked for this site."); return; }
    update({ reminders: true });
    toast.success("Reminders on — you'll be notified before class while Adaptive AI is open.");
  };

  if (review) {
    return (
      <div>
        <PageHeader title="Review your timetable" subtitle="Some information may have been extracted incorrectly. Please review before saving." />
        <div className="grid gap-3">
          {review.map((d, i) => (
            <Card key={d.key}>
              <ClassForm value={d} onChange={(nd) => setReview(review.map((x, j) => (j === i ? nd : x)))} />
              <Button variant="ghost" size="sm" className="mt-3 text-destructive" onClick={() => setReview(review.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /> Remove</Button>
            </Card>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setReview([...review, emptyDraft()])}><Plus className="h-4 w-4" /> Add missing class</Button>
          <Button onClick={saveReview} disabled={busy}>Save {review.length} classes</Button>
          <Button variant="ghost" onClick={() => setReview(null)}>Cancel</Button>
        </div>
      </div>
    );
  }

  const days = view === "today" ? [now.getDay()] : [1, 2, 3, 4, 5, 6, 0];
  return (
    <div>
      <PageHeader eyebrow="MY SCHEDULE" title="Never miss your next class." />
      <div className="inline-flex rounded-full bg-muted p-1">
        {(["today", "week"] as const).map((v) => (
          <button key={v} onClick={() => setView(v)} className={`rounded-full px-5 py-1.5 text-sm font-bold ${view === v ? "bg-card shadow-xs" : "text-muted-foreground"}`}>{v === "today" ? "Today" : "Week"}</button>
        ))}
      </div>

      {next ? (
        <div className="mt-5 rounded-[1.5rem] bg-ink p-6 text-ink-foreground">
          <p className="text-[11px] font-bold tracking-[0.16em] text-glow">NEXT CLASS · {DAY_NAMES[next.dayOfWeek]?.toUpperCase()}</p>
          <p className="mt-3 text-2xl font-extrabold">{next.subject}</p>
          <p className="mt-1 opacity-80">{formatTime(next.startTime)} – {formatTime(next.endTime)}{next.room ? ` · ${next.room}` : ""}</p>
        </div>
      ) : null}

      <div className="mt-6 grid gap-5">
        {days.map((d) => {
          const list = classes.filter((c) => c.dayOfWeek === d);
          if (view === "week" && list.length === 0) return null;
          return (
            <section key={d}>
              <h2 className="mb-2 text-sm font-bold text-muted-foreground">{DAY_NAMES[d]}</h2>
              {list.length === 0 ? (
                <Card className="text-center"><p className="font-bold">No classes today</p><p className="text-sm text-muted-foreground">A little room to breathe.</p></Card>
              ) : (
                <div className="grid gap-2">
                  {list.map((c) => (
                    <Card key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate font-bold">{c.subject}{c.code ? <span className="ml-2 text-xs font-semibold text-muted-foreground">{c.code}</span> : null}</p>
                        <p className="text-sm text-muted-foreground">{formatTime(c.startTime)} – {formatTime(c.endTime)}{c.room ? ` · ${c.room}` : ""}{c.teacher ? ` · ${c.teacher}` : ""}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Bell className="h-4 w-4 text-muted-foreground" />
                        <Switch aria-label={`Reminder for ${c.subject}`} checked={c.reminderEnabled} onCheckedChange={async (v) => { try { await setReminder(c, v); refresh(); } catch (err) { toast.error(errorText(err, "Couldn't update reminder")); } }} />
                        <Button variant="ghost" size="icon" aria-label={`Delete ${c.subject}`} onClick={async () => { await deleteClass(c.id); refresh(); }}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          );
        })}
        {view === "week" && classes.length === 0 ? <Card className="text-center text-muted-foreground">Your timetable is empty. Import a photo of it or add classes manually.</Card> : null}
      </div>

      <h2 className="mt-8 text-lg font-bold">Manage timetable</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} />
        <Button onClick={() => fileRef.current?.click()} disabled={busy}><Upload className="h-4 w-4" /> Import timetable</Button>
        <Button variant="outline" onClick={() => setAdding(emptyDraft())}><Plus className="h-4 w-4" /> Add class manually</Button>
        {!prefs.reminders ? <Button variant="outline" onClick={enableReminders}><Bell className="h-4 w-4" /> Enable class reminders</Button> : null}
      </div>
      {busy ? <Loading label="Analyzing timetable… Detecting subjects, days, times, and rooms" /> : null}
      <ErrorBanner message={error} />

      <Dialog open={!!adding} onOpenChange={(o) => !o && setAdding(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add a class</DialogTitle></DialogHeader>
          {adding ? (
            <form onSubmit={saveOne}>
              <ClassForm value={adding} onChange={setAdding} />
              <Button type="submit" className="mt-4 w-full">Save class</Button>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
