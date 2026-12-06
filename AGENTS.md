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
- Roles live in `user_roles`; staff management edits use the authorized atomic `edit_staff_profile` RPC, with no direct authenticated role writes, no own-role changes, and last-coordinator protection. Why: prevents partial changes and privilege escalation from editable profiles.
- Youth edits share `EditYouth` and an allowlisted payload; staff edits share `EditStaff` and invalidate me/servants/youth caches. Why: preserves QR/attendance identity and keeps display names consistent.
- Youth reads are stage-scoped by RLS and `canViewStage`; regular-servant edits remain assigned-youth-only; QR door check-in goes through the `check_in_by_qr` RPC with stage authorization enforced inside the RPC. Why: strict RLS with fast door scanning.
- Mass and meeting percentages use independent session denominators via `attendancePctByKind`; attendance math and color thresholds live in `src/lib/attendance.ts` and are covered by `src/test/attendance.test.ts`. Why: one tested source for report rules.
- Shared branding renders the ministry, church, and diocese from separate CDN asset pointers. Why: keeps uploaded identity consistent across entry, sign-in, and home views.

- Reuse `AttendanceSummary` across reports and youth profiles, and the same percentage helper in yearly exports. Why: prevents divergent attendance totals.
- Staff attendance is a coordinator-only management tab backed by session-scoped records and RLS. Why: supervisors and servants cannot record or read staff attendance.

- Use `collectRows` for complete bounded Data API reads and query freshness defaults for shared caches; invalidate on successful writes. Why: reduces repeat requests without hiding large result sets or successful edits.
- Index attendance records once by person before report/export calculations and paginate mounted cards with `PagedList`. Why: avoids scanning every record for every card and reduces offscreen rendering.
- Load QR generation and workbook modules on demand; full historical attendance is fetched only when opening a person profile. Why: keeps ordinary navigation light.
- Youth name uniqueness uses a normalized name plus grade unique index and a friendly validation trigger; import preflight mirrors it. Why: prevents duplicate submissions including concurrent requests without removing existing youth.
- Resolve assigned staff names through scoped `youth_servant_names` when profile privacy hides joins. Why: keeps staff contact and role data private while preserving youth assignments.
- Individual avatars render initials only; forms never upload or request personal photos. Why: reduces storage/network work while preserving previously stored data.
