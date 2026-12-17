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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The app was migrated from a Next.js prototype: the whole experience is one client-state component (`src/components/discovery-experience.tsx`) rendered by `/`. Why: preserves the source behaviour; split into routes only when asked.
- Its styling is the ported plain-CSS class sheet at the bottom of `src/styles.css`, driven by the palette tokens in `:root` (`--paper`, `--ink`, `--green`, `--copper`, `--muted-ink`, `--line`). Why: `--muted` is reserved for the shadcn background token.
- Enquiry forms submit through a server function (`src/lib/enquiries.functions.ts`) that validates with the shared zod schema, inserts with the service-role client, then calls `notifyOwner`. Why: visitors have no database access; the table has no anon grants.
- Any button opens the advisor form via `useAdvisorForm()` from `src/components/advisor-form.tsx`. Why: one form, one provider, mounted in `src/routes/index.tsx`.
- Phone layout lives in the last `@media (max-width: 700px)` block of `src/styles.css`, which overrides the ported one: pages scroll naturally and text is at least ~12px. Why: the original crammed each screen into one viewport with 6–9px text.
