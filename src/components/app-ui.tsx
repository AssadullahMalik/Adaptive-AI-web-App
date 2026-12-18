import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { CalendarDays, Clock, Home, MessageCircle, UserRound, Volume2, AlertCircle, Loader2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { speak } from "@/hooks/use-speech";
import { Button } from "@/components/ui/button";

const NAV: { to: "/home" | "/schedule" | "/assistant" | "/history" | "/profile"; label: string; icon: LucideIcon }[] = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/schedule", label: "Schedule", icon: CalendarDays },
  { to: "/assistant", label: "AI", icon: MessageCircle },
  { to: "/history", label: "History", icon: Clock },
  { to: "/profile", label: "Profile", icon: UserRound },
];

export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-card px-4 py-6 md:flex">
        <Link to="/home" className="mb-8 flex items-center gap-2 px-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-sm font-extrabold text-primary-foreground">A</span>
          <span className="text-lg font-extrabold tracking-tight">Adaptive AI</span>
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground"
              activeProps={{ className: "bg-secondary text-secondary-foreground" }}
            >
              <Icon className="h-5 w-5" /> {label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="mx-auto max-w-3xl px-5 pb-28 pt-6 md:ml-60 md:pb-12 lg:mx-auto lg:pl-60">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card/95 backdrop-blur md:hidden">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold text-muted-foreground" activeProps={{ className: "text-primary" }}>
            <Icon className="h-5 w-5" /> {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0">
        {eyebrow ? <p className="text-xs font-bold tracking-[0.14em] text-primary">{eyebrow}</p> : null}
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[var(--radius)] border bg-card p-5 shadow-xs ${className}`}>{children}</div>;
}

export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-answer text-[15px] leading-relaxed">
      <ReactMarkdown>{children}</ReactMarkdown>
    </div>
  );
}

export function AnswerCard({ title = "Adaptive AI", text }: { title?: string; text: string }) {
  return (
    <Card className="mt-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-bold tracking-[0.12em] text-primary">{title.toUpperCase()}</p>
        <Button variant="ghost" size="sm" onClick={() => speak(text)} aria-label="Read answer aloud">
          <Volume2 className="h-4 w-4" />
        </Button>
      </div>
      <Markdown>{text}</Markdown>
    </Card>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {message}
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin text-primary" /> {label}
    </div>
  );
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

export function errorText(e: unknown, fallback: string) {
  return e instanceof Error && e.message ? e.message : fallback;
}
