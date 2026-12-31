# QA Work Dashboard

A local, read-only dashboard for Azure DevOps work items in the `Committed` state that do not yet have a QA member tag.

## Run locally

1. Install Node.js 20 or newer.
2. Set `ADO_PAT` in your local `.env` file.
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

Keep the Azure DevOps PAT in the ignored `.env` file. For local testing, sign-in users and roles are stored in the ignored `data/users.json` file. This local JSON login is a development stand-in; replace it with Microsoft Entra ID and a persistent secure session store before shared hosting. Prefer managed identity for the Azure DevOps connection if the hosting environment supports it; otherwise use a service-owned, project-scoped read-only PAT with an owner and rotation schedule.

## Dashboard settings

Open `/settings` to edit servers, tracked work item types, QA tags, required work item state, and required Testing status. Changes are stored in the ignored local `data/settings.json` file and take effect on the next dashboard refresh. Lists use one value per line and reject blanks, duplicates, and empty lists.

Only signed-in QA leads can open and save settings. Local test users are in `data/users.json` (created with two demo accounts: `qa-member` and `qa-lead`, both using `qa-demo`). Change these demo credentials before sharing the local app. User records currently contain plaintext passwords, so this file is ignored by Git and is only suitable for local testing. The backend role checks remain in place when the login provider is later replaced with Entra ID.

## Read-only integration spike

`GET /api/work-items` runs a WIQL query, fetches work item fields in batches, and filters by configured type/server and QA tags. `GET /api/health` reports whether the PAT is configured without exposing it. This is the integration spike and the data API used by the UI.

## Requirements and architecture

See [docs/requirements-architecture.md](docs/requirements-architecture.md).

## Follow-up decisions

- Verify the `Custom.Server` allowed values in the process field metadata. `Staging3` is confirmed in use by current work items; it is included in the dashboard settings.
- Confirm the exact Azure DevOps names for the Additional Work and UX types if the process uses aliases beyond those configured here.
- Choose a notification destination (Teams or email) before designing tag-added/tag-removed alerts. The current app shows a live snapshot only and does not retain history.
