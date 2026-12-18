import { createFileRoute } from "@tanstack/react-router";
import { FileTool } from "@/components/file-tool";

export const Route = createFileRoute("/_authenticated/read-text")({
  head: () => ({
    meta: [
      { title: "Read text — Adaptive AI" },
      { name: "description", content: "Read a text file and get it explained." },
      { property: "og:title", content: "Read text — Adaptive AI" },
      { property: "og:description", content: "Read a text file and get it explained." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <FileTool kind="text" title="Read text" subtitle="Choose a text file to read and explain. Supports .txt, .md, .csv, .tsv, and .json files up to 2 MB." />,
});
