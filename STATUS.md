# Scope and verification boundary

| Area | Working in this demonstration | Simulation or remaining work |
| --- | --- | --- |
| ERP | PostgreSQL storage, isolated visitor workspaces, audit trail, role-checked operations, live dashboard and CSV registers | Public demo identities, one mill, sample data. Production needs authenticated identities, tenant controls, backups, retention and performance testing. |
| Rice mill | Procurement, lab, settlement, balanced milling, stock movements and transfers | Weight capture is simulated. Mill owner must approve tolerances, outputs, costing and charges. Lot-level raw transfers are excluded. |
| Sales | Multi-product orders, availability and credit checks, reservations, cancellations, dispatch and payment posting | One shipment per order. Returns, partial fulfilment and reconciliation need further work. |
| Mobile | Same database and order service, buyer-only data, cart, tracking and embedded phone | Browser proof of concept with simulated login. No APK, offline sync or device distribution. Staff can book for any buyer in responsive ERP Sales. |
| Billing | Taxable values, configurable rates, state split, downloadable invoice and gate pass, accounting and JSON previews | Illustrative GST only. Validate against applicable schemas and actual tax treatment. No IRN or official e-Way bill. |
| TallyPrime | Mapped, balanced XML examples, queue, token-scoped local connector and response parsing | Mock by default. Actual import, ledger setup and version compatibility require an isolated client test company. No live success is seeded. |
| WhatsApp | Editable templates, logged order, invoice, dispatch and reminder events, conversation preview and separate Meta adapter | Simulated only. Approved templates, recipient opt-in, real delivery and webhooks are unverified. |
| Deployment | Next.js build configuration, Prisma migrations, Docker and Vercel instructions | No external deployment, credentials or third-party submissions included. |
