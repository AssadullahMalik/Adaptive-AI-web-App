import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Camera, MessageCircle, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Adaptive AI — Your AI study companion" },
      { name: "description", content: "Organize your timetable, never miss a class, and get AI help with questions, images, notes and MCQs." },
      { property: "og:title", content: "Adaptive AI — Your AI study companion" },
      { property: "og:description", content: "Timetable, reminders and an AI assistant built for university students." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: CalendarDays, title: "Smart timetable", text: "Snap a photo of your timetable and Adaptive AI organizes every class." },
  { icon: MessageCircle, title: "Study assistant", text: "Ask anything — it knows your schedule and never invents classes." },
  { icon: Camera, title: "Image & MCQ help", text: "Explain diagrams and notes, or get a reasoned answer to a multiple-choice question." },
  { icon: Mic, title: "Voice friendly", text: "Speak your question and hear the answer read back to you." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-sm text-primary-foreground">A</span>
          Adaptive AI
        </span>
        <Button asChild variant="outline"><Link to="/auth">Sign in</Link></Button>
      </header>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-16 pt-10 md:grid-cols-2 md:pt-20">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-primary">FOR UNIVERSITY STUDENTS</p>
          <h1 className="mt-3 text-5xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">Never miss your next class.</h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
            Adaptive AI keeps your timetable, reminds you before class, and helps you understand anything you study — by text, voice or camera.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full px-7"><Link to="/auth">Get started free</Link></Button>
          </div>
        </div>
        <div className="rounded-[2rem] bg-ink p-7 text-ink-foreground shadow-2xl">
          <p className="text-[11px] font-bold tracking-[0.16em] text-glow">NEXT CLASS · MONDAY</p>
          <p className="mt-4 text-3xl font-extrabold">Data Structures</p>
          <p className="mt-2 opacity-80">9:00 AM – 10:30 AM · Room B-204</p>
          <div className="mt-6 rounded-2xl bg-white/10 p-4 text-sm leading-relaxed">
            <span className="font-bold text-glow">You:</span> Where is my class tomorrow?
            <br />
            <span className="font-bold text-glow">Adaptive AI:</span> Data Structures at 9:00 AM in Room B-204, with Dr. Khan.
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-20 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-[var(--radius)] border bg-card p-5">
            <Icon className="h-6 w-6 text-primary" />
            <h2 className="mt-3 font-bold">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
