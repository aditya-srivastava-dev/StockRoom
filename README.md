# StockRoom Phase 1: Inventory Core

Stock control system for **Kashvi Apparel Retail**, Indore (LogicVeda internship, Web Development, Month 1).
Release 1.0 is due on 25 December 2026.

Every change to stock is recorded as a movement that cannot be edited, and stock on hand is
worked out from those movements. Every garment is tracked as Style + Colour + Size. Stock
that is on hold for a customer or at the tailor cannot be sold or transferred.

The full design is in [docs/Design.md](docs/Design.md).

## Stack

| Part | Technology |
|---|---|
| Web app (`frontend/`) | React 18, TypeScript, Vite |
| API (`backend/`) | Node.js 22, TypeScript, Express 5 |
| Database | PostgreSQL with Prisma (being added) |
| Background jobs | Redis with BullMQ (being added) |
| Live updates | Socket.io (being added) |
| Tooling | Docker Compose, GitHub Actions, Render |

## Run it locally

You need Node.js 22, Docker Desktop and Git.

```bash
git clone https://github.com/aditya-srivastava-dev/StockRoom.git
cd StockRoom
nvm use                      # switches to Node 22 from .nvmrc
cp backend/.env.example backend/.env
docker compose up -d         # starts PostgreSQL and Redis
```

Then start the API and the web app, each in its own terminal:

```bash
cd backend && npm install && npm run dev     # http://localhost:4000/health
cd frontend && npm install && npm run dev    # http://localhost:5173
```

## Folder structure

```
backend/
  src/index.ts             Express app (routes and modules are added here)
frontend/
  src/                     React app
docs/
  Design.md                system design document
  team.md                  who owns which module
  decisions.md             decision log
docker-compose.yml         PostgreSQL and Redis for local development
```

## How we work

- Never commit straight to `main`. Make a branch for each task, for example `task/ledger-engine`.
- Open a pull request and ask one teammate to review it before merging.
- Each module has one owner who writes its code and tests, and presents it. See [docs/team.md](docs/team.md).
- Commit from your own GitHub account, in small commits with clear messages.
- Never commit passwords or keys. Only `backend/.env.example` is committed.
- Record design decisions in [docs/decisions.md](docs/decisions.md).

## Fixed API addresses

The LogicVeda platform tests these automatically. Do not rename them.

| Address | Use |
|---|---|
| `POST /api/v1/auth/login` | Sign in |
| `GET /api/v1/products?search=` | Item search |
| `GET /api/v1/stock?productId=` | Stock by site, with in-transit |
| `POST /api/v1/receipts` | Receive against a PO line |
| `POST /api/v1/transfers` | Dispatch |
| `POST /api/v1/transfers/{id}/receive` | Receive a transfer |
| `POST /api/v1/counts`, `POST /api/v1/counts/{id}/approve` | Counts |
| `GET /api/v1/health` | Health check |

## Team

Aditya Srivastava, Punam Shinde, Anosike Anthony and Pujit Rajdev. Mentor: Shaurya Pandey.
