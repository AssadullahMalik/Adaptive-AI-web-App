import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ListChecks, MessageCircle } from "lucide-react";
import { conversationsQuery, mcqHistoryQuery } from "@/lib/data";
import { Card, PageHeader } from "@/components/app-ui";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "History — Adaptive AI" },
      { name: "description", content: "Your past conversations and solved questions." },
      { property: "og:title", content: "History — Adaptive AI" },
      { property: "og:description", content: "Your past conversations and solved questions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(conversationsQuery), context.queryClient.ensureQueryData(mcqHistoryQuery)]),
  component: History,
});

const when = (d: string) => new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function History() {
  const { data: chats } = useSuspenseQuery(conversationsQuery);
  const { data: mcqs } = useSuspenseQuery(mcqHistoryQuery);
  const items = [
    ...chats.map((c) => ({ id: c.id, kind: "chat" as const, title: c.title || "Conversation", preview: "AI conversation", at: c.updated_at })),
    ...mcqs.map((m) => ({ id: m.id, kind: "mcq" as const, title: m.question || "Unreadable question", preview: m.answer ? `Answer: ${m.answer}` : (m.explanation ?? ""), at: m.created_at })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div>
      <PageHeader title="History" subtitle="Your conversations and solved questions." />
      {items.length === 0 ? <Card className="text-center text-muted-foreground">Nothing here yet. Ask Adaptive AI a question to get started.</Card> : null}
      <div className="grid gap-2">
        {items.map((it) => {
          const body = (
            <Card className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 p-4">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-secondary text-primary">{it.kind === "chat" ? <MessageCircle className="h-4 w-4" /> : <ListChecks className="h-4 w-4" />}</span>
              <div className="min-w-0">
                <p className="truncate font-bold">{it.title}</p>
                <p className="truncate text-sm text-muted-foreground">{it.preview}</p>
                <p className="mt-1 text-xs text-muted-foreground">{when(it.at)}</p>
              </div>
            </Card>
          );
          return it.kind === "chat" ? <Link key={it.id} to="/assistant" search={{ c: it.id }}>{body}</Link> : <div key={it.id}>{body}</div>;
        })}
      </div>
    </div>
  );
}
