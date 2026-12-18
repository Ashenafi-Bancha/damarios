# Architecture and roadmap

Damario’s Apparel Hub is built as the **foundation of a digital ecosystem**, not only a company website: a public
website, a staff administration platform and one API over one database, designed so new business modules plug in
without rebuilding what exists.

This document explains how the system is put together, the rules every module follows, how to add a module, and the
phased roadmap with what is already built.


> **Platform update (December 2026).** The site is now multi-page with customer and student portals, and the admin
> covers the full manufacturing ERP: quotations, catalog and bill of materials, production orders, quality, procurement,
> dispatch, invoices and costing, assets, classroom and placement, reports, approvals and a demo center.
> The business rules live in `backend/src/lib/workflow.ts`. See **PLATFORM.md** for the modules, workflows, demo
> access, database changes, limitations and next phases.

---

## 1. The big picture

```
                        Browser (public visitors, staff)
                                     │  one domain: damariosapparelhub.com
                ┌────────────────────┴─────────────────────┐
        /  pages (public + /admin)                  /api/*  JSON API
                │                                          │
   frontend/  Next.js 15 (React 19)              backend/  Express + Prisma
   ├─ public website (EN / አማ)                   ├─ routes/public.ts   website data + forms
   ├─ admin platform (role-based menus)          ├─ routes/auth.ts     sign-in, sessions, password
   └─ lib/api.ts  (one API client)               ├─ routes/admin/*     one file per business module
                                                 └─ lib/*              shared rules (auth, validation, codes…)
                                                            │
                                            PostgreSQL (managed)   ·   DigitalOcean Spaces (photos)
```

| Layer | Where | Responsibility |
|---|---|---|
| Presentation | `frontend/src/app`, `frontend/src/components` | Pages and UI only. No business rules. |
| API client | `frontend/src/lib/api.ts` | The single way the browser talks to the server. |
| HTTP / routes | `backend/src/routes/**` | Input validation, permission checks, calling the data layer, shaping responses. |
| Business rules | `backend/src/lib/*` and inside each route module | Codes, payroll rules, stock rules, request types… |
| Data access | Prisma (`backend/prisma/schema.prisma`) | Schema, migrations, typed queries, transactions. |
| Configuration | `backend/src/config.ts`, `.env`, `.do/app.yaml` | All settings from environment variables, checked at startup. |

Deployment: DigitalOcean App Platform runs `web` and `api` as separate components behind one domain, with managed
PostgreSQL and Spaces (see [DEPLOY.md](DEPLOY.md)). A Vercel preview runs the frontend alone in demo mode.

---

## 2. Rules every module follows

These are what make the platform safe to extend.

1. **One module = one API file + one admin page + one permission key.**
   Example: `routes/admin/inventory.ts` ↔ `app/admin/(panel)/inventory/page.tsx` ↔ module key `inventory`.
2. **Every admin route is behind sign-in and a module permission** (`requireAuth` → `requireModule('<key>')`).
   The owner manages which roles open which modules (Users & roles). Only the owner manages accounts and permissions.
3. **Validate everything on the server** with the shared rules in `backend/src/lib/validate.ts` (phones, emails,
   money, dates, ids…). Forms mirror them in `frontend/src/lib/forms.ts` for instant feedback, but the server decides.
4. **Money and stock changes happen in transactions**, with conditional updates so two people acting at once can't
   double-count (see payroll, stock-out, fee payments, conversions).
5. **History is never deleted by deleting a parent.** Payroll, production output, stock movements and fee payments
   are protected (`onDelete: Restrict`); records are deactivated instead.
6. **Every important action is logged** (`logActivity`) for the audit log in Users & roles.
7. **Reference numbers** come from `lib/codes.ts` (unique, retried on clashes), never from row counts.
8. **Readable errors**: the central error handler (`lib/http.ts`) turns validation and database errors into short
   messages people can act on.
9. **No secrets in code**: credentials live in environment variables (`.env` locally, encrypted secrets in DigitalOcean).
10. **Ethiopian context built in**: Ethiopian time zone on the server, Ethiopian calendar for payroll months, Birr,
    Telebirr / CBE Birr, English and Amharic on the website.

---

## 3. Adding a new module (checklist)

Example: a future **Procurement** module.

1. **Schema**: add the models to `schema.prisma` (only what the module needs now), then
   `cd backend && npx prisma migrate dev --name procurement`. Commit the migration folder.
2. **Permission key**: add `'procurement'` to `MODULES` in `backend/src/lib/modules.ts`, and to the starting role
   permissions there if some roles should have it by default.
3. **API**: create `backend/src/routes/admin/procurement.ts`. Use `crud()` from `lib/crud.ts` for simple lists, and
   write explicit routes (with transactions) for workflows like approving a purchase order. Validate with `lib/validate.ts`.
4. **Mount it** in `backend/src/routes/admin/index.ts`: `admin.use('/procurement', procurement)`.
5. **Admin page**: `frontend/src/app/admin/(panel)/procurement/page.tsx`, built from `ResourceManager` and the UI
   kit in `components/admin/ui.tsx`.
6. **Menu**: add it to `NAV` in `frontend/src/components/admin/AdminShell.tsx` with its module key. The menu hides it
   from roles without access automatically.
7. **Test**: the happy path, invalid input, permissions (a role without the module gets 403), and any "two people at
   once" case.

Website sections follow the same idea: text in `SiteContent` (editable in Website content, English and Amharic),
layout in `components/public/<Section>.tsx`.

---

## 4. Data model overview

| Area | Main tables | Notes |
|---|---|---|
| Access | `User`, `RolePermission`, `ActivityLog`, `Setting` | Role-based access; sessions end on password/role change (`sessionVersion`). |
| Website | `SiteContent` (per section and language), `Product`, `Course`, `NewsPost`, `GalleryItem`, `Job`, `Subscriber` | Content managed from the admin; shown on the public site. |
| Requests | `Request` | Everything sent from the website: orders and enquiries, plus non-sales requests (placement, supplier, partnership: `lib/requests.ts`). |
| Sales | `Customer`, `Order`, `OrderEvent` | Order stages from New to Delivered, with a timeline. |
| Finance | `Transaction` | Income and expenses; `source` marks entries made by other modules (orders, training, payroll). |
| Production | `ProductionLine`, `WorkOrder`, `OutputLog`, `Design` | Work orders, output per worker, good vs defective pieces. |
| Inventory | `Supplier`, `InventoryItem`, `StockMovement` | Stock in/out with full history and low-stock alerts. |
| People | `Employee`, `Attendance`, `LeaveRequest`, `PayrollRun`, `PayrollItem`, `Job`, `Applicant` | Monthly, piece-rate and daily pay; Ethiopian payroll months. |
| Training | `Course`, `TrainingClass`, `Student`, `Enrollment`, `FeePayment`, `TrainingApplication` | Capacity, fees, certificates. |
| Events | `Event` | Graduations, open days, fairs. |

---

## 5. Roadmap

### Phase 1 · Corporate digital presence (now)

| Item | Status |
|---|---|
| Company website: profile, vision, why it matters, English / Amharic | ✅ Built |
| Products and collection, wholesale & export enquiries | ✅ Built |
| Manufacturing process and production story | ✅ Built (capacity, machines and certifications to be added when the owner provides them) |
| Wolaita weaving heritage | ✅ Built |
| Skill training: courses, online applications | ✅ Built |
| Global placement: graduates and employer enquiries | ✅ Built |
| Careers and online recruitment | ✅ Built |
| Supplier portal (enquiries) and investor relations | ✅ Built |
| News, gallery, contact, WhatsApp / Telegram | ✅ Built |
| SEO, link previews, structured data, security headers | ✅ Built |
| Content management, users and roles, settings | ✅ Built |
| Production hosting on DigitalOcean | ⏳ Ready, waiting for accounts and domain |

### Phase 2 · Business management

Much of this already exists and is tested; it will be refined with the company's real processes.

| Module | Status |
|---|---|
| HRM: employees, attendance, leave, payroll, recruitment | ✅ Built (performance and training records: next) |
| Inventory: materials, accessories, stock movements, alerts | ✅ Built (cotton/finished-goods tracking and warehouses: next) |
| Sales & customers: orders, stages, payments, customer records | ✅ Built (delivery tracking, CRM follow-ups: next) |
| Finance: income, expenses, monthly reports, balances owed | ✅ Built (budgets, accounting export: next) |
| Procurement: supplier evaluation, purchase requests/orders | 🔜 Next (supplier enquiries already arrive from the website) |

### Phase 3 · Industrial digitalization

| Module | Status |
|---|---|
| Production lines, work orders, output per worker | ✅ Built |
| Production planning and scheduling | 🔜 |
| Raw material consumption per work order | 🔜 |
| Quality control inspections (beyond defect counts) | 🔜 |
| Warehouse integration, operational reports | 🔜 |

### Phase 4 · Intelligent business ecosystem

Future opportunities, not part of the first release: AI-assisted reports, production and sales trend analysis,
demand forecasting, smart handling of customer enquiries, recruitment assistance, e-commerce, distributor and
supplier self-service portals, mobile apps, multi-facility operations and integrations.
The clean API (`/api/admin/*`, JSON, role-checked) is the base these build on.

---

## 6. Key decisions

| Decision | Why |
|---|---|
| One monorepo, two apps (Next.js + Express) | Clear separation; the API can serve future mobile apps and integrations. |
| PostgreSQL + Prisma migrations | Reliable, typed, every schema change versioned and applied on deploy. |
| Same-domain API (`/api`) | Login cookie stays first-party and simple; no CORS problems. |
| Role-based access with module keys | Departments see only their areas; new modules plug into the same system. |
| Website requests as one table with types | Every enquiry lands in one inbox; non-sales types never become orders. |
| Release job on every deploy | Migrations run automatically; first-run setup never touches live data. |
| No unused tables | Modules are added when the business needs them (unused fashion-house tables were removed). |
