import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/data";
import { Card, PageHeader, useSignOut } from "@/components/app-ui";
import { usePreferences, type Preferences } from "@/hooks/use-preferences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Adaptive AI" },
      { name: "description", content: "Manage your account and adaptive experience." },
      { property: "og:title", content: "Profile — Adaptive AI" },
      { property: "og:description", content: "Manage your account and adaptive experience." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery),
  component: Profile,
});

function Profile() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const qc = useQueryClient();
  const signOut = useSignOut();
  const { prefs, update } = usePreferences();
  const [form, setForm] = useState({
    full_name: profile?.full_name ?? "",
    student_id: profile?.student_id ?? "",
    department: profile?.department ?? "",
    semester: profile?.semester != null ? String(profile.semester) : "",
  });
  const [password, setPassword] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const semester = form.semester ? Number(form.semester) : null;
    const { error } = await supabase.from("profiles").upsert({
      id: profile.id,
      email: profile.email,
      full_name: form.full_name.trim() || "Student",
      student_id: form.student_id.trim() || null,
      department: form.department.trim() || null,
      semester: semester != null && Number.isFinite(semester) ? semester : null,
    });
    if (error) { toast.error("Couldn't save your profile."); return; }
    toast.success("Profile saved");
    void qc.invalidateQueries({ queryKey: ["profile"] });
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { toast.error(error.message); return; }
    setPassword("");
    toast.success("Password changed");
  };

  const toggle = (key: keyof Pick<Preferences, "highContrast" | "autoRead">, label: string, desc: string) => (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
      <div className="min-w-0"><p className="font-semibold">{label}</p><p className="text-sm text-muted-foreground">{desc}</p></div>
      <Switch aria-label={label} checked={prefs[key]} onCheckedChange={(v) => update({ [key]: v })} />
    </div>
  );

  return (
    <div>
      <PageHeader title="Profile" subtitle="Manage your account and adaptive experience." action={<Button variant="outline" onClick={signOut}><LogOut className="h-4 w-4" /> Sign out</Button>} />
      <Card>
        <h2 className="text-lg font-bold">Edit profile</h2>
        <p className="text-sm text-muted-foreground">{profile?.email}</p>
        <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2"><Label htmlFor="fn">Full name</Label><Input id="fn" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
          <div className="grid gap-1.5"><Label htmlFor="sid">Student ID</Label><Input id="sid" value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} /></div>
          <div className="grid gap-1.5"><Label htmlFor="sem">Semester</Label><Input id="sem" type="number" min={1} max={12} value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} /></div>
          <div className="grid gap-1.5 sm:col-span-2"><Label htmlFor="dep">Department</Label><Input id="dep" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
          <Button type="submit" className="w-fit">Save profile</Button>
        </form>
      </Card>

      <Card className="mt-4">
        <h2 className="text-lg font-bold">Accessibility & preferences</h2>
        <div className="mt-2 grid gap-1">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
            <div><p className="font-semibold">Text size</p><p className="text-sm text-muted-foreground">Make all text easier to read.</p></div>
            <Select value={prefs.textSize} onValueChange={(v) => update({ textSize: v === "large" ? "large" : "normal" })}>
              <SelectTrigger className="w-32" aria-label="Text size"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="normal">Normal</SelectItem><SelectItem value="large">Large</SelectItem></SelectContent>
            </Select>
          </div>
          {toggle("highContrast", "High contrast", "Stronger text and borders.")}
          {toggle("autoRead", "Read answers aloud", "Speak AI answers automatically.")}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
            <div><p className="font-semibold">Class reminders</p><p className="text-sm text-muted-foreground">Browser notifications before class while the app is open.</p></div>
            <Switch aria-label="Class reminders" checked={prefs.reminders} onCheckedChange={async (v) => { if (v && "Notification" in window && (await Notification.requestPermission()) !== "granted") { toast.error("Notifications are blocked for this site."); return; } update({ reminders: v }); }} />
          </div>
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="text-lg font-bold">Change password</h2>
        <form onSubmit={changePassword} className="mt-3 flex flex-wrap gap-2">
          <Input type="password" aria-label="New password" placeholder="New password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="max-w-xs" required />
          <Button type="submit" variant="outline">Update password</Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-xs text-muted-foreground">Adaptive AI · Your study companion</p>
    </div>
  );
}
