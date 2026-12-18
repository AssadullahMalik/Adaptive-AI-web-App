import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { FileText, ImageUp } from "lucide-react";
import { explainFile, runTextTool } from "@/lib/ai.functions";
import { fileToAttachment } from "@/lib/data";
import { AnswerCard, Card, ErrorBanner, Loading, PageHeader, errorText } from "@/components/app-ui";
import { usePreferences } from "@/hooks/use-preferences";
import { speak } from "@/hooks/use-speech";
import { Button } from "@/components/ui/button";

const TEXT_EXT = /\.(txt|md|csv|tsv|json)$/i;

export function FileTool({ kind, title, subtitle }: { kind: "image" | "text" | "summarize"; title: string; subtitle: string }) {
  const explain = useServerFn(explainFile);
  const textTool = useServerFn(runTextTool);
  const { prefs } = usePreferences();
  const ref = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [preview, setPreview] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const accept = kind === "image" ? "image/*" : kind === "text" ? ".txt,.md,.csv,.tsv,.json,text/*" : ".pdf,.txt,.md,.csv,.tsv,.json,application/pdf,text/*";

  const run = async (file: File) => {
    setName(file.name); setAnswer(""); setError(""); setPreview(kind === "image" ? URL.createObjectURL(file) : "");
    setBusy(true);
    try {
      let res: { answer: string };
      if (kind === "image" || file.type === "application/pdf") {
        res = await explain({ data: { file: await fileToAttachment(file), mode: kind === "image" ? "explain" : "summarize" } });
      } else {
        if (!TEXT_EXT.test(file.name) && !file.type.startsWith("text/")) throw new Error("This file type isn't supported.");
        if (kind === "text" && file.size > 2 * 1024 * 1024) throw new Error("Text files must be 2 MB or smaller.");
        const text = (await file.text()).trim();
        if (!text) throw new Error("This file is empty.");
        res = await textTool({ data: { tool: kind === "text" ? "explain" : "summarize", text: text.slice(0, 60_000) } });
      }
      setAnswer(res.answer);
      if (prefs.autoRead) speak(res.answer);
    } catch (e) {
      setError(errorText(e, "Unable to read this file right now. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} />
      <Card>
        <p className="text-xs font-bold tracking-[0.12em] text-primary">SELECTED FILE</p>
        <p className="mt-2 font-bold">{name || "No file selected yet"}</p>
        {preview ? <img src={preview} alt="Selected" className="mt-3 max-h-72 rounded-xl object-contain" /> : null}
      </Card>
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(f); }} />
      <Button className="mt-4" onClick={() => ref.current?.click()} disabled={busy}>
        {kind === "image" ? <ImageUp className="h-4 w-4" /> : <FileText className="h-4 w-4" />} {name ? "Choose another file" : "Choose a file"}
      </Button>
      {busy ? <Loading label="Reading file…" /> : null}
      <ErrorBanner message={error} />
      {answer ? <AnswerCard title="Adaptive AI explanation" text={answer} /> : null}
    </div>
  );
}
