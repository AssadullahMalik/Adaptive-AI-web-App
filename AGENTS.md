<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Migrated from an Expo + Express + Supabase + Gemini repo; this web app replaces both. Why: one TanStack Start app on Lovable Cloud.
- All AI calls go through `src/lib/ai.server.ts` (`runAI`, Lovable AI Gateway, model `openai/gpt-6.1-sol`), invoked only from auth-protected server functions in `src/lib/ai.functions.ts`. Why: keeps prompts and the key server-side.
- Plain CRUD (timetable, profile, conversations list) uses the browser Supabase client under RLS in `src/lib/data.ts`; only AI work uses server functions. Why: RLS already scopes rows to the owner.
- Timetable logic (next class, time parsing, schedule-question detection) lives in `src/lib/timetable.ts` with tests in `src/test/timetable.test.ts`. Why: shared by UI and server prompts.
- The schedule assistant must answer only from saved timetable facts and never invent classes. Why: carried over product rule.
- UI preferences (text size, contrast, read-aloud, reminders) live in localStorage; reminders are browser notifications while the app is open. Why: per-device settings, no push service.
