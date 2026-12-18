import { createFileRoute } from "@tanstack/react-router";
import { FileTool } from "@/components/file-tool";

export const Route = createFileRoute("/_authenticated/summarize")({
  head: () => ({
    meta: [
      { title: "Summarize a file — Adaptive AI" },
      { name: "description", content: "Summarize a PDF or text document into key points." },
      { property: "og:title", content: "Summarize a file — Adaptive AI" },
      { property: "og:description", content: "Summarize a PDF or text document into key points." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <FileTool kind="summarize" title="Summarize a file" subtitle="Choose a PDF or text file (.txt, .md, .csv, .json) up to 8 MB." />,
});
