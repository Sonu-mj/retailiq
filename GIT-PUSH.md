# RetailIQ - git push guide

## Status (30 Nov 2026, v9 sync)

The pack in `your_files/retailiq-git/` now carries the current Muse artifact
source (v9): the outlet tab fix, the AI Operations Agent (Ask RetailIQ chat
with owner alerts, confirm-first write proposals, custom date ranges), the
light-only monochrome UI, the Command Center redesign, and the scroll /
chat-page fix. This folder is a git repo on branch `main`; the sync is
committed here. GitHub sign-in only exists on your PC, so the push itself
runs there. No password or token is stored in this repo: the only embedded
key is the public Supabase anon key (same as the previous export); the
service-role key is read from the environment only.

What changed versus the Oct 20 pack:

- `client/src/**` - copied verbatim from the artifact, including the new
  `AgentChat.tsx` (Ask RetailIQ), the redesigned `CommandCenter.tsx`,
  the light-only `theme.css`, and the pinned-light `client/index.html`.
  Two files keep their repo tweaks: `api.ts` and `supabaseAuth.ts` use
  `import type { Actions }` and `endpoint:"/api/actions"`.
- `server/src/actions.ts`, `schema.ts`, `profitability.ts`, `safeUuid.ts` -
  copied verbatim (65 actions, including `askOperationsAgent`,
  `planAgentWrite`/`executeAgentWrite`/`cancelAgentProposal`,
  `getOwnerAlerts`/`runOwnerAlertCheck`/`dispatchOwnerAlerts`).
- `server/src/privileged.ts` - **repo variant, kept**: sql.js adapter
  instead of `bun:sqlite`, no local Python runners, 45-second remote
  forecast budget. Ported in from the artifact: the new `scanOwnerAlerts`
  and `alertScanStatus` contracts and handlers (verbatim). The data
  bridge keeps the repo's ISO-text date handling, paired with the repo
  `supabaseDb.ts` (unchanged).
- `server/.generated/privileged.contract.ts` - regenerated from the new
  contracts, with the repo's 30-second `startDemandForecastJob` timeout.
- `drizzle/` - new migrations `0012_owner_alert_dispatches.sql` and
  `0013_agent_write_proposals.sql` added; journal updated.
- `vendor/space-sdk` - two additions so the new source builds on Vercel:
  (1) `description` support on action definitions, mirroring the current
  SDK's `server-contract` (types + runtime passthrough);
  (2) a `./fields` export whose `actionFields()` returns the form-input
  attributes generated from the current `server/src/actions.ts` request
  schemas with the SDK's own `describeRequest` logic - the same expansion
  the Muse build performs for the `actionFields` macro. Regenerate it
  when request schemas change.
- `api/actions.js` - rebuilt bundle from the sources above.
- `supabase/`, `ml-service/`, `space.json`, `tsconfig.base.json`,
  `README.md`, `retailiq_supabase_cutover.sql` - copied verbatim.

Verified before commit: repo typecheck passes; repo build
(`npm run vercel-build`) passes; the bundle contains the new alert-scan
contracts and the agent actions; the client bundle contains the generated
field attributes; both ML fixture tests pass (`forecast fixture pipeline:
ok`; anomaly demo `PASS`). On Vercel there is no Muse runtime, so the
agent chat and alert dispatch return their explicit "AI service
unavailable" responses there instead of answers; everything else works
as in the previous deployment.

## Push steps (on your PC)

1. Copy the `retailiq-git` folder to your PC.
2. Open a terminal inside it.
3. Add your RetailIQ repo and push:

   git remote add origin https://github.com/Sonu-mj/retailiq.git
   git push -u origin main

   If the repo already has commits, first run:
   `git pull --allow-unrelated-histories origin main`
4. Vercel rebuilds from the repo on push (see `vercel.json` buildCommand),
   which regenerates `api/actions.js` from the fixed server source.
