# Team and module owners

StockRoom Phase 1: Inventory Core, for Kashvi Apparel Retail (Indore). Release 1.0 is due on 25 December 2026.

Each module has exactly one owner. The owner writes its code and tests, opens its pull requests, and presents it at the review. Others may help, but the owner's account makes the commits.

## Team

| Name | Role in the team |
|---|---|
| Aditya Srivastava | Foundation, stock ledger, transfers |
| Punam Shinde | Organisation and sign-in, receiving, counts |
| Anosike Anthony | Item master, hold and tailor, data loader |
| Pujit Rajdev | Live updates and all screens |

Mentor: Shaurya Pandey.

## Module owners

| # | Module | Owner | Also covers | Week |
|---|---|---|---|---|
| 1 | Organisation: companies, sites, locations, staff, roles, sign-in | Punam | `POST /api/v1/auth/login`; one company can never read another's data | 2 |
| 2 | Item master: styles, variants, size normalisation, set ratios | Anosike | `GET /api/v1/products?search=`; `Free`, `F/S` and `Free Size` become `Free Size`; 38 stays separate from M | 2 |
| 3 | Stock ledger: append-only movements, stock on hand | Aditya | `GET /api/v1/stock?productId=`; never below zero; 50 parallel entries stay correct | 2 |
| 4 | Receiving: purchase orders, partial set receipts | Punam | `POST /api/v1/receipts`; over-receipt refused | 3 |
| 5 | Transfers: dispatch, in transit, receive | Aditya | `POST /api/v1/transfers`, `POST /api/v1/transfers/{id}/receive`; cannot be received twice | 3 |
| 6 | Hold and tailor: `ON_HOLD` and `AT_TAILOR` stock | Anosike | Held stock cannot be sold or transferred; pieces per tailor | 3 |
| 7 | Counts: physical counts and approved adjustments | Punam | `POST /api/v1/counts`, `POST /api/v1/counts/{id}/approve` | 3 |
| 8 | Data loader: opening-stock file as a background job | Anosike | BullMQ job; row-by-row report; loading twice gives the same result | 3 |
| 9 | Live updates and screens: stock changes without a refresh | Pujit | Socket.io events from the ledger; Dashboard, Ledger, POs, Transfers, Counts and Imports pages | 2-4 |

Foundation work (CI, Prisma setup, README, decision log) is Aditya's, in week 2, before modules 1 to 3 start.

## Reviews

Every pull request is reviewed by one teammate before it is merged. Never commit straight to `main`.
