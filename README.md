# QA Work Dashboard

A local, read-only dashboard for Azure DevOps work items in the `Committed` state that do not yet have a QA member tag.

## Run locally

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env` and set `ADO_PAT` to a read-only Azure DevOps PAT.
3. Run `npm install`, then `npm run dev`.
4. Open `http://localhost:5173`.

The PAT is read only by the local backend and is never returned to the browser. Do not commit `.env`.

## Data rules

- Organization: `cisidevelopment`; project: `CISI`.
- State: `Committed` and `Microsoft.VSTS.CMMI.UserAcceptanceTest` (Testing status) is `Ready`.
- Server: `Custom.Server`, one of Staging, Staging2, Staging3, Staging4, Staging5, Staging6, Staging7, or Regression.
- QA ownership: an item is treated as assigned if any exact semicolon-delimited tag matches a configured QA tag, case-insensitively.
- Tracked types: Small Work Request (SWR), Medium Work Request (MWR), Bug, Technical Debt, Additional Work, and UX.
- Developer: `System.AssignedTo`.
- The dashboard refreshes every 60 seconds and sorts each server list by `System.ChangedDate`, newest first.

The first phase has no sign-in or editable configuration. Settings live in `server/config.js`. Keep PATs in an environment variable or deployment secret store. Before shared hosting, add Entra ID authentication and authorize configuration updates for a QA lead or superuser only. Prefer managed identity for the Azure DevOps connection if the hosting environment supports it; otherwise use a service-owned, project-scoped read-only PAT with an owner and rotation schedule.

## Read-only integration spike

`GET /api/work-items` runs a WIQL query, fetches work item fields in batches, and filters by configured type/server and QA tags. `GET /api/health` reports whether the PAT is configured without exposing it. This is the integration spike and the data API used by the UI.

## Requirements and architecture

See [docs/requirements-architecture.md](docs/requirements-architecture.md).

## Follow-up decisions

- Verify the `Custom.Server` allowed values in the process field metadata. `Staging3` is confirmed in use by current work items; it is included in the dashboard settings.
- Confirm the exact Azure DevOps names for the Additional Work and UX types if the process uses aliases beyond those configured here.
- Choose a notification destination (Teams or email) before designing tag-added/tag-removed alerts. The current app shows a live snapshot only and does not retain history.
