import { createFileRoute } from "@tanstack/react-router";
import { FileTool } from "@/components/file-tool";

export const Route = createFileRoute("/_authenticated/explain-image")({
  head: () => ({
    meta: [
      { title: "Explain an image — Adaptive AI" },
      { name: "description", content: "Get a clear explanation of notes, diagrams or slides from a photo." },
      { property: "og:title", content: "Explain an image — Adaptive AI" },
      { property: "og:description", content: "Get a clear explanation of notes, diagrams or slides from a photo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <FileTool kind="image" title="Explain a study image" subtitle="Upload or snap a photo of notes, a diagram or a slide." />,
});
