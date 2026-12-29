# QA Work Dashboard: requirements and architecture

## Requirements

The QA team needs a single page to find committed work awaiting QA pickup across eight environments. A work item is eligible when its state is `Committed`, its `Microsoft.VSTS.CMMI.UserAcceptanceTest` (Testing status) field is `Ready`, and it has none of the configured QA member tags: `pasindu`, `Dinithi`, `Sandani`, `Sillie`, or `Silvester`. The item's Azure DevOps `Assigned To` value is the developer and does not determine QA pickup status.

Show a section per server (Staging, Staging2, Staging3, Staging4, Staging5, Staging6, Staging7, Regression). Each section is a table with ID, type, title, developer, and a link to the Azure DevOps item. Support copying all item URLs in a section. If a section has more than five items, constrain its list height and allow scrolling within that section. Sort latest changed items first, refresh every minute, and show the last successful refresh.

Initial tracked types are Small Work Request (SWR), Medium Work Request (MWR), Bug, Technical Debt, Additional Work, and UX. Configuration must eventually allow a QA lead or superuser to change types, QA tags, and server values. First phase is local and single-user; role management and notifications are later work.

## Architecture

- React/Vite provides the single-page interface and a same-origin `/api` client.
- A Node/Express backend holds all Azure DevOps credentials, runs WIQL, batches item reads, normalizes fields, and applies the configured filters.
- `server/config.js` is the first-phase source of server names, item types, and QA tags. A later authenticated settings store can replace it.
- The browser refreshes the API every 60 seconds. The API returns the snapshot timestamp; no long-lived history is required.
- A read-only project-scoped PAT is loaded from `ADO_PAT` for local development. Store production credentials in the hosting platform's secret store, rotate them through a named owner, and move to Entra ID/managed identity when practical.

## API contract

`GET /api/work-items` returns `{ updatedAt, servers: [{ name, items }] }`. Each item has `id`, `type`, `title`, `developer`, `changedDate`, and `url`. Errors return a safe message without credentials.

`GET /api/health` returns service readiness and whether Azure DevOps credentials are configured.

## Integration spike findings

Read-only metadata and WIQL checks against `cisidevelopment/CISI` confirmed the `Committed` state and `Custom.Server` field. The process labels SWR and MWR as `Small Work Request` and `Medium Work Request`. Bug, Technical Debt, Additional Work, and UX are available work item types. A sample query returned 44 committed items across Staging (10), Staging2 (7), Staging3 (6), Staging4 (11), and Regression (10); none of those sampled items had Staging7 as their server. Applying exact QA-tag-token matching left 29 items without a configured QA tag. All 29 used one of the configured types. Counts are a point-in-time check and will change as the project changes.

The process metadata reports states `New`, `In Progress`, `Committed`, and `Done` for the representative configured types. The dashboard intentionally filters only `Committed`, per the requirement.

## Delivery plan

1. Scaffold and run the local UI/API.
2. Validate returned type/server/tag fields with the read-only Azure DevOps spike.
3. Add authenticated QA-lead configuration and choose hosting.
4. Add tag-change notifications after a destination and retention approach are agreed.
