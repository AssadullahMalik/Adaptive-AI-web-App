import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — Adaptive AI" },
      { name: "description", content: "Set a new password for your Adaptive AI account." },
      { property: "og:title", content: "Choose a new password — Adaptive AI" },
      { property: "og:description", content: "Set a new password for your Adaptive AI account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabase.auth.getSession().then(({ data: s }) => {
      if (s.session) setReady(true);
      else setTimeout(() => setReady((r) => r ?? false), 1500);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Password updated.");
    navigate({ to: "/home", replace: true });
  };
  if (ready === false) {
    return (
      <div className="grid min-h-screen place-items-center bg-background px-5">
        <div className="w-full max-w-sm rounded-[var(--radius)] border bg-card p-6 text-center">
          <h1 className="text-2xl font-extrabold">Link expired</h1>
          <p className="mt-2 text-sm text-muted-foreground">This reset link is invalid or has expired. Request a new one from the sign-in page.</p>
          <Button className="mt-4 h-11 w-full" onClick={() => navigate({ to: "/auth" })}>Back to sign in</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="grid min-h-screen place-items-center bg-background px-5">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[var(--radius)] border bg-card p-6">
        <h1 className="text-2xl font-extrabold">Choose a new password</h1>
        <div className="mt-4 grid gap-1.5"><Label htmlFor="pw">New password</Label><Input id="pw" type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        <Button type="submit" className="mt-4 h-11 w-full" disabled={busy || !ready}>Update password</Button>
      </form>
    </div>
  );
}
