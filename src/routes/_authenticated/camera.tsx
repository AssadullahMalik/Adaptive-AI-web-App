import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { Camera, ImageUp } from "lucide-react";
import { solveMcq } from "@/lib/ai.functions";
import { fileToAttachment } from "@/lib/data";
import { Card, ErrorBanner, Loading, Markdown, PageHeader, errorText } from "@/components/app-ui";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/camera")({
  head: () => ({
    meta: [
      { title: "Solve an MCQ — Adaptive AI" },
      { name: "description", content: "Snap a multiple-choice question and get the answer with an explanation." },
      { property: "og:title", content: "Solve an MCQ — Adaptive AI" },
      { property: "og:description", content: "Snap a multiple-choice question and get the answer with an explanation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: McqPage,
});

type Result = { question: string | null; options: string[]; answer: string | null; explanation: string | null; confidence: number | null };

function McqPage() {
  const solve = useServerFn(solveMcq);
  const qc = useQueryClient();
  const camRef = useRef<HTMLInputElement>(null);
  const libRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (file: File) => {
    setError("");
    setResult(null);
    setPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      setResult(await solve({ data: { file: await fileToAttachment(file) } }));
      void qc.invalidateQueries({ queryKey: ["mcq-history"] });
    } catch (e) {
      setError(errorText(e, "Unable to analyze this image."));
    } finally {
      setBusy(false);
    }
  };
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(f); };

  return (
    <div>
      <PageHeader eyebrow="LIVE AI CAMERA" title="Solve an MCQ" subtitle="Capture or upload a photo of a multiple-choice question. Adaptive AI never guesses when it can't read the question." />
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} />
      <input ref={libRef} type="file" accept="image/*" className="hidden" onChange={pick} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => camRef.current?.click()} disabled={busy}><Camera className="h-4 w-4" /> Take a photo</Button>
        <Button variant="outline" onClick={() => libRef.current?.click()} disabled={busy}><ImageUp className="h-4 w-4" /> Choose from library</Button>
      </div>
      {preview ? <img src={preview} alt="Selected question" className="mt-5 max-h-80 rounded-[var(--radius)] border object-contain" /> : null}
      {busy ? <Loading label="Reading the question…" /> : null}
      <ErrorBanner message={error} />
      {result ? (
        <Card className="mt-4">
          {result.question ? <p className="font-bold">{result.question}</p> : null}
          {result.options.length ? <ul className="mt-2 grid gap-1 text-sm">{result.options.map((o) => <li key={o} className={`rounded-lg px-3 py-1.5 ${result.answer && o.startsWith(result.answer.slice(0, 2)) ? "bg-secondary font-bold text-secondary-foreground" : "bg-muted"}`}>{o}</li>)}</ul> : null}
          {result.answer ? <p className="mt-4 text-lg font-extrabold text-primary">Answer: {result.answer}</p> : null}
          {result.explanation ? <div className="mt-2"><Markdown>{result.explanation}</Markdown></div> : null}
          {result.confidence != null && result.answer ? <p className="mt-2 text-xs text-muted-foreground">Confidence: {Math.round(result.confidence * 100)}%</p> : null}
        </Card>
      ) : null}
    </div>
  );
}
