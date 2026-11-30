# Decision log

Add a new entry at the top for every decision that changes how the system is built, and link the pull request or client answer.

| No. | Date | Decision | Why | By |
|---|---|---|---|---|
| D-004 | 2026-11-30 | The design document lives at `docs/Design.md`. | Keeps all project documents in `docs/`. | Aditya |
| D-003 | 2026-11-30 | TypeScript is pinned to 5.9 and will be set in the foundation pull request. | The starter pulled in TypeScript 7, which typescript-eslint does not support yet. | Aditya |
| D-002 | 2026-11-27 | Stock on hand is never edited. Every change is a new row in the `movements` table, and balances are summed from those rows. A database trigger blocks UPDATE and DELETE. | The client needs to see who changed stock, when and why. | Team (Design.md) |
| D-001 | 2026-11-26 | Two folders in one repository: `backend/` (Node 22, Express 5, TypeScript) and `frontend/` (React 18, Vite). | Matches the starter kit's stack. | Aditya |
