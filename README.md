# Flareo

**Multi-cloud cost management for Indian teams.** Flareo connects to your AWS, Azure, GCP, and DigitalOcean accounts and surfaces where your money is going — daily or in real time — with anomaly detection, AI recommendations, and budget alerts.

---

## Features

- **Multi-cloud cost tracking** — AWS, Azure, Google Cloud, DigitalOcean in one dashboard
- **Secure cloud connections** — AWS via IAM Role + CloudFormation (no long-lived keys); Azure, GCP, and DigitalOcean via OAuth
- **Anomaly detection & AI recommendations** — catch unexpected cost spikes before they hurt
- **Budget management** — set budgets per account and get alerts before you breach them
- **Team seats & roles** — invite team members with ADMIN or FINANCE roles
- **Subscription tiers** — Starter, Professional, and Enterprise plans billed in INR via Razorpay

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15, TypeScript, Tailwind CSS, React Query |
| Backend | NestJS, TypeScript, Prisma ORM |
| Database | PostgreSQL |
| Cache / Queue | Redis |
| Monorepo | pnpm workspaces + Turborepo |
| Payments | Razorpay |
| Email | SendGrid |
| Deploy | Heroku |

---

## Repository Structure

```
flareo/
├── frontend/          # Next.js app (src/app)
├── backend/           # NestJS API
│   ├── src/
│   │   ├── modules/   # billing, cloud-accounts, auth, orgs, …
│   │   └── prisma/    # Prisma client + schema
│   └── prisma/
│       └── schema.prisma
├── packages/
│   └── shared/        # Shared TypeScript types, enums, plan configs
├── cfn/
│   └── flareo-readonly-role.yaml  # CloudFormation template for AWS IAM Role
└── docker-compose.yml # Redis + MailHog for local dev
```

---

## Plans

| Plan | Price | Cloud Accounts | Seats | Trial | Cost Sync |
|---|---|---|---|---|---|
| **Starter** | ₹2,099/mo | 3 | 5 | 60 days | Daily |
| **Professional** | ₹5,999/mo | 10 | 20 | 30 days | Hourly |
| **Enterprise** | ₹12,999/mo | Unlimited | Unlimited | — | Real-time |

---

## Cloud Account Connection

### AWS — IAM Role (recommended)

Flareo uses a read-only IAM Role. No access keys are stored.

1. Go to **Cloud Accounts → Connect → Amazon Web Services**.
2. Copy the unique **External ID** shown on screen.
3. Click **Launch Stack in AWS Console** — this opens the pre-filled CloudFormation template (`cfn/flareo-readonly-role.yaml`) which creates a `FlareoReadOnlyRole` with `ReadOnlyAccess` + `Billing` policies.
4. After the stack finishes (~30 s), open its **Outputs** tab, copy the **RoleArn**, and paste it back into Flareo.

Flareo assumes the role at sync time for temporary STS credentials — no long-lived keys ever leave your account.

### Azure — OAuth

1. Go to **Cloud Accounts → Connect → Microsoft Azure**.
2. Enter your **Azure Subscription ID** (UUID format).
3. Click **Continue with Microsoft** and authorize read-only access via the Microsoft OAuth consent screen.
4. Flareo stores the OAuth tokens (encrypted at rest with AES-256-GCM) and auto-refreshes them before each sync.

### Google Cloud — OAuth

Same OAuth flow as Azure. You'll need your **GCP Project ID** and must have [billing export to BigQuery](https://cloud.google.com/billing/docs/how-to/export-data-bigquery) enabled in your project.

### DigitalOcean — OAuth

Click **Continue with DigitalOcean** — no extra IDs needed.

---

## Local Development

### Prerequisites

- Node.js 20+
- pnpm (`npm i -g pnpm`)
- PostgreSQL 15+
- Docker (for Redis + MailHog — optional but easiest)

### Setup

```bash
# 1. Clone
git clone https://github.com/Bharath-970/Flareo.git
cd Flareo

# 2. Install dependencies
pnpm install

# 3. Start Redis and MailHog
docker-compose up -d

# 4. Configure environment variables
cp backend/.env.example backend/.env
# → edit backend/.env (see section below)

# 5. Run database migrations
pnpm db:migrate

# 6. Start dev servers (frontend + backend in parallel)
pnpm dev
```

The API runs on `http://localhost:3000` and the frontend on `http://localhost:3001`.

---

## Environment Variables

Create `backend/.env` with the following:

```env
# ── App ──────────────────────────────────────────────────────────────────────
NODE_ENV=development
PORT=3000
API_BASE_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3001
LOG_LEVEL=info

# ── Database ─────────────────────────────────────────────────────────────────
DATABASE_URL=postgresql://postgres:password@localhost:5432/flareo

# ── Redis ────────────────────────────────────────────────────────────────────
REDIS_URL=redis://localhost:6379

# ── Auth ─────────────────────────────────────────────────────────────────────
JWT_SECRET=<min-32-char-random-string>
JWT_EXPIRY=3600
REFRESH_TOKEN_EXPIRY=604800

# ── Encryption (AES-256-GCM) — 64 hex chars ──────────────────────────────────
ENCRYPTION_KEY=<64-hex-characters>

# ── Razorpay ─────────────────────────────────────────────────────────────────
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
RAZORPAY_PLAN_STARTER_ID=plan_...
RAZORPAY_PLAN_PROFESSIONAL_ID=plan_...
RAZORPAY_PLAN_ENTERPRISE_ID=plan_...

# ── AWS (Flareo's own account ID — used in CloudFormation trust policy) ───────
FLAREO_AWS_ACCOUNT_ID=123456789012

# ── OAuth state signing ───────────────────────────────────────────────────────
OAUTH_STATE_SECRET=<random-secret>

# ── GCP OAuth ────────────────────────────────────────────────────────────────
GCP_OAUTH_CLIENT_ID=
GCP_OAUTH_CLIENT_SECRET=

# ── Azure OAuth ───────────────────────────────────────────────────────────────
AZURE_OAUTH_CLIENT_ID=
AZURE_OAUTH_CLIENT_SECRET=

# ── DigitalOcean OAuth ────────────────────────────────────────────────────────
DO_OAUTH_CLIENT_ID=
DO_OAUTH_CLIENT_SECRET=

# ── SendGrid ─────────────────────────────────────────────────────────────────
SENDGRID_API_KEY=SG....
```

> **Tip:** Generate `ENCRYPTION_KEY` with `openssl rand -hex 32`.

---

## Useful Scripts

```bash
pnpm dev              # Start frontend + backend in parallel
pnpm build            # Production build (all packages)
pnpm test             # Run all tests
pnpm lint             # Lint all packages

pnpm db:migrate       # Run Prisma migrations
pnpm db:push          # Push schema changes without migrations (dev)
pnpm db:seed          # Seed the database
pnpm db:studio        # Open Prisma Studio
```

---

## Contributing

1. Fork the repo and create a branch off `main`.
2. Make your changes and ensure `pnpm lint` and `pnpm test` pass.
3. Open a pull request with a clear description of what changed and why.

---

## License

MIT
