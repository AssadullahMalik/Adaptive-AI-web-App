import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { runTextTool } from "@/lib/ai.functions";
import { AnswerCard, ErrorBanner, Loading, PageHeader, errorText } from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/translate")({
  head: () => ({
    meta: [
      { title: "Translate text — Adaptive AI" },
      { name: "description", content: "Translate study notes into the language you choose." },
      { property: "og:title", content: "Translate text — Adaptive AI" },
      { property: "og:description", content: "Translate study notes into the language you choose." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Translate,
});

function Translate() {
  const run = useServerFn(runTextTool);
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("English");
  const [out, setOut] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!text.trim() || !language.trim() || busy) return;
    setBusy(true); setError(""); setOut("");
    try { setOut((await run({ data: { tool: "translate", text, language } })).answer); }
    catch (e) { setError(errorText(e, "Unable to translate this text right now.")); }
    finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader title="Translate text" subtitle="Translate study notes into the language you choose." />
      <Textarea aria-label="Text to translate" placeholder="Enter text to translate" value={text} onChange={(e) => setText(e.target.value)} className="min-h-40 bg-card" />
      <div className="mt-4 grid gap-1.5"><Label htmlFor="lang">Translate into</Label><Input id="lang" value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="Target language" className="bg-card" /></div>
      <Button className="mt-4" onClick={go} disabled={busy || !text.trim()}>Translate</Button>
      {busy ? <Loading label="Translating…" /> : null}
      <ErrorBanner message={error} />
      {out ? <AnswerCard title="Translation" text={out} /> : null}
    </div>
  );
}
