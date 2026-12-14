# MillFlow ERP

A client demonstration for Shree Lakshmi Rice Mills, Raichur. Every company, person, tax identity, balance and transport record here is fictional. Use a dedicated demo database only.

## Run locally

Use Node 22, npm and PostgreSQL. For a clean Docker setup run these commands from the project folder in PowerShell.

```powershell
Copy-Item .env.example .env
# Edit .env, replacing BOTH replace_me values with the same random alphanumeric password.
docker compose up -d
npm ci
npm run db
npm run seed
npm run dev
```

Open [the landing page](http://localhost:3000), [Overview](http://localhost:3000/overview) or [the buyer portal](http://localhost:3000/mobile). Without Docker, set DATABASE_URL in .env to a dedicated empty PostgreSQL database. Run the same npm commands. Never copy a development .env over an existing database configuration.

**Neon and Vercel.** Set DATABASE_URL to the pooled Neon connection and DATABASE_URL_UNPOOLED to its direct connection for the same branch and database. The application and standalone ERP scripts use DATABASE_URL. The migration command uses DATABASE_URL_UNPOOLED when set and falls back to DATABASE_URL for local development. Environment variables supplied by Vercel take precedence over local files. For local overrides, use .env.local. Keep both values server-side.

**Optional local PostgreSQL.** This workstation also has an independent PostgreSQL 18 cluster in the ignored .millpg folder, bound to 127.0.0.1 port 55439. The following commands are for a deliberately configured local database.

```powershell
pg_ctl status -D .millpg
pg_ctl start -D .millpg -o "-h 127.0.0.1 -p 55439" -l .millpg/server.log
npm run dev -- --hostname 127.0.0.1 --port 3100
```

Stop that cluster with `pg_ctl stop -D .millpg`. Keep .millpg, .pgpw, .env and connector logs private. Share the source archive only.

## How the demo works

- A first visit creates a workspace with its own random HTTP-only cookie and PostgreSQL rows. Use the same browser profile for mobile and ERP. A different browser profile gets independent data. Admin reset assigns a fresh workspace without deleting any records. Expired workspaces, tests and concurrency fixtures remain in the demo DB. Plan retention, cleanup, rate limits and access restrictions before public traffic.
- The seed command creates a separate sample workspace and writes five XML examples to output and two documents to output/pdf. The app calls the same seed logic per visitor. The migration adds the database constraint on physical and reserved stock. Use migrations, not db push.
- Next.js App Router serves page routes and /api. The small dataset is loaded as a workspace snapshot. Prisma and parameterized PostgreSQL queries run on the server. Role changes affect the workspace, while /mobile always uses the designated buyer. The role switcher is intentionally public within a sandbox. It is unsuitable for authenticating real buyers. Operations enforce permissions server-side. Staff share read access. Buyer snapshots are scoped by party.
- Use [the client script](DEMO.md) and [implementation notes](STATUS.md). The mobile web manifest supports standalone presentation where supported. Online access is required.
- Stock units are kg or pieces. Production and sales use kg. Physical net paddy is stored by lot and godown. Commercial deductions only affect settlement. The example charges all excess moisture and foreign matter plus damaged, discolored, other and extra percentages against original net kg. Each deduction rounds half up to a gram. Purchase value rounds half up to one paise before freight and brokerage are added. Settings only change future calculations.
- Declared outputs include loss and must total input exactly on completion. In-progress estimates consume nothing. Current stock value uses illustrative catalog rates. The demo permits transfers of non-lot products. Supplier balances are positive amounts owed. Customer balances are positive receivables. Demonstration payments apply to account balances. Full dispatch only. Billed orders cannot be cancelled.
- Credit exposure is outstanding plus unbilled commitments, including dispatched unbilled orders. Order totals include tax fixed at order confirmation. The buyer's state determines the illustrative split against Karnataka. Per-line taxable value and each tax component round half up to paise. No official classification or tax determination is implied. The FY selector opens the selected year's sales register. The dashboard uses current operations and IST dates. There is one configured mill.
- The audit key and transaction commit together. Reuse a request UUID for an identical retry. All inventory rows in an order are locked by ascending ID before locking the customer. Read Committed rechecks the latest stock and customer exposure. Conflicts are retried in bounded transactions. The concurrency page creates a new hidden stock row per run, submits two HTTP calls, uses the order reservation path with credit excluded for the isolated fixture and reads the committed balance.

## Verify

```powershell
npm run lint
npm run check
npm test
npm run build
npm start -- --hostname 127.0.0.1 --port 3100
```

In another terminal run `node tests/browser.mjs` with Chrome installed. Run `node tests/isolation.mjs` to verify payment, buyer access, protected reset and visitor isolation. Both tests target port 3100 and accept ERP_URL and BROWSER_CHANNEL overrides. The walkthrough saves screenshots under output. Integration tests use actual PostgreSQL and create new isolated workspaces. On Windows, stop the dev server before regenerating Prisma if the engine file is locked.

## Deploy a private demo on Vercel

1. Provision a separate Neon or Supabase PostgreSQL database with TLS. Configure the pooled and direct URLs as described above. Run npm ci and npm run db once per target database, and apply subsequent migrations before release.
2. Import the project as Next.js. Set Node 22, npm ci and npm run build. Configure DATABASE_URL for each environment using the provider's Prisma-compatible pooled URL with a small connection limit. Keep preview and production demo databases separate. Do not expose variables via NEXT_PUBLIC. The client initializes its own records on first visit.
3. Use restricted preview access for the pitch. Keep connector and Meta variables unset. Exclude local files via .gitignore and .vercelignore. Smoke-test /overview, /mobile, reset and /concurrency on the deployed origin. A hosted deployment, domain and third-party services are outside the local setup.

## Local Tally connector

For the prototype use only an isolated local demo. In the dedicated ERP environment set CONNECTOR_WORKSPACE to the selected demo workspace UUID (the millflow cookie in that local browser) and CONNECTOR_TOKEN to an independent random secret of at least 32 characters. Restart the app. Configure that token and ERP_URL on the connector machine. Do not share the workspace identifier or token. This connector is for a trusted development machine.

Queue an export in TallyPrime and run `npm run connector` from a terminal with the same configuration. The default mock starts an ephemeral loopback XML server, drains just that workspace's jobs and exits. Refresh the log. A simulated sync is labelled as such. The standalone prototype polls once per invocation. For future use schedule it locally. Never publish port 9000.

For a controlled compatibility test only, isolate the ERP from public access, use a disposable Tally test company with matching ledger names, and explicitly set TALLY_MODE=live-test, TALLY_COMPANY to the exact demo company name and TALLY_URL to its loopback XML endpoint. Never use production books. Queue one reviewed export. A clean CREATED=1 response with zero errors is the connector's acceptance signal. Inspect and reconcile the imported voucher manually. Refused connections retry up to three attempts. Duplicate job keys, locked job claims and a local success journal limit repeats. Ambiguous responses or interrupted processing need manual reconciliation. There is no cross-system exactly-once guarantee.

## WhatsApp

All application actions create simulated events only. The separate server adapter in lib/meta.ts accepts an approved static template, requires explicit consent and authorization flags and reads META_GRAPH_VERSION, META_PHONE_ID, META_TOKEN and META_AUTHORIZED. No public demo action calls it. Real template parameters, account setup, attachment hosting, opt-in evidence and delivery callbacks need a separate production implementation.
