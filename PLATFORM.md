# Damario’s Apparel Hub: one platform, report

This report covers the build that turned the website and admin panel into one platform for Damario’s Apparel Hub. It follows the brief in `Prompt/` (master prompt, public website, business workflows, admin dashboard and whole-platform prompts). The brand stays the same: blue and white, the current logo, English and Amharic, and Wolaita Sodo as home.

The platform rests on three pillars:

- **Manufacturing & Commerce**
- **Skills & Youth**
- **Enterprise Management**

All three run on one API and one PostgreSQL database.

---

## 1. What is completed

### Public website (multi-page)

The site now has separate pages, all sharing one header, footer, cart and language switch:

| Page | What it offers |
|---|---|
| Home `/` | The full story in short sections. |
| About `/about` | Unconfirmed facts are marked *Pending confirmation*. |
| Products `/products` | Search, 8 categories, filters for buy online / quotation / wishlist, sorting, stock badges, and a *Sample* badge on demo products. |
| Product detail `/products/[slug]` | Gallery, size and colour choice, quantity, add to cart, request a quote, specifications, related products. |
| Cart `/cart` and checkout `/checkout` | Prices are checked on the server, sizes are validated, stock is reserved. Payment options: cash on delivery, telebirr, CBE Birr, bank. You get an order reference. |
| Manufacturing `/manufacturing` | The 8-step production process, quality section, capacity, and the workwear and collection sections. |
| Custom & bulk orders `/custom-orders` | A full brief: organisation type, product, quantity, sizes, colours, fabric, logo and reference photo uploads, deadline, delivery place. It returns an `INQ-` reference. |
| Skills training `/training` | Learning journey, admissions form (gives an `APP-` reference), placement, FAQ, graduate stories. |
| Our impact `/impact` | Impact page. |
| News & insights `/news` | News, with careers on the same page. |
| Contact `/contact` | Contact details and form. |
| Track `/track` | Any reference (`DM-`, `INQ-`, `APP-`, `QT-`) plus the phone number or email. It also verifies certificates. |
| Online quotation `/quote/[token]` | The customer reads, approves or declines a quotation. Approving creates the sales order automatically. |
| Portal `/portal` | Customer and student accounts. |

**Customer portal:**

- Approve quotations.
- Follow each order's progress and history.
- See invoices and balances.
- Read notifications and edit the profile.

**Student portal:**

- Courses and fee balance.
- Attendance percentage.
- Theory and practical results.
- Certificate and placement.

**Mobile:**

- A quick bar with Call, Quote and Apply.
- Pages are responsive.

**Search engines:**

- The sitemap lists every page and product.
- Cart, checkout, portal, track and quote pages are set to noindex.

### Enterprise management (admin)

The admin menu is now grouped:

- Overview
- Sales & customers
- Manufacturing
- Supply chain
- Skills & youth
- People & finance
- System

The top bar has a notification bell and shows each person's role.

| Screen | What it does |
|---|---|
| Dashboard | Today's operations, plus an enterprise overview filtered to what the role may see. |
| Reports | Sales, production, inventory, quality, finance, training and people. Nine Excel (CSV) exports and a print view. |
| Quotations | Prepare a quotation from a website inquiry with a live material-cost margin. A manager approves and sends it. Then the customer link, approvals recorded by phone, revisions, and a printable quotation. |
| Catalog & BOM | Products, prices, stock, photos and website visibility. The bill of materials per piece gives material cost and margin. |
| Production orders | Plan from confirmed orders, including size breakdown, line, supervisor and dates. Then the material plan with shortages, reserve, purchase requests for shortages, issue to cutting, the stage register (cutting → sewing → finishing → packing, with rejects), and moving finished goods to the warehouse. Delays are flagged. |
| Quality control | Inspections at fabric, cutting, sewing, finishing and final stages. Defect types, rework loop, rejection rate against a 3% target, defects by type and by stage. |
| Procurement | Purchase requests → approval → purchase order → approval → sent → goods received (partial or full, straight into stock) → supplier payment. |
| Dispatch & delivery | Pack orders that are ready, printable delivery note, dispatch, and delivered/signed or returned. |
| Classroom & graduates | Class register (present, late, absent, leave), theory and practical results, certificate request by the trainer and approval by the manager (rules: fees paid and an average of at least 50%), graduates, employer referral, interview and placement. |
| Invoices & costing | Deposit and balance invoices, payments applied to the oldest invoice first, overdue flags, receivables with ageing, payables, and profit and margin per order. |
| Assets & machines | Machines, status, service schedule, repair log. Repair costs are posted to Finance automatically. |
| Settings → Approvals | Choose which roles may approve each step. The server enforces these rules. |
| Demo center | Load or remove demonstration data, see the demo accounts, and follow three guided walkthroughs. |

The existing modules are unchanged and still connected: Orders, Customers, Inventory, Lines & output, Designs & events, Training, Employees & payroll, Recruitment, Finance, Website content, and Users.

---

## 2. What is not finished

**Online payments.** telebirr, CBE Birr and bank are recorded as payment *methods*; no money is actually collected online. Connecting a payment gateway needs merchant accounts.

**SMS and email notifications** to customers and students. Notifications currently appear in the portal and in the staff bell, and Telegram goes to the owner. SMS needs a provider such as Ethio Telecom or Africa’s Talking.

**Labor and overhead costing.** Order costing includes materials and direct expenses, but labor (from payroll) is not yet allocated per order.

**Content management for the new pages.** The new pages' text lives in code (English and Amharic). Hero, About, Training and similar sections are still editable in Website content.

**Offline demo copy.** The static demo copy of the site (`demo-data.json`, `npm run demo:record`) was not regenerated for the new pages.

**Automated tests.** The workflows were tested by hand and with API smoke tests. There is no automated test suite in the repository yet.

---

## 3. The business workflows and where they live

| # | Workflow | Path through the platform |
|---|---|---|
| 1 | Shop purchase | `/products` → cart → `/checkout` → order `DM-…` (WEB_SHOP, stock reserved) → Orders → Dispatch → customer tracks it at `/track` |
| 2 | Hotel orders 500 uniforms | `/custom-orders` inquiry `INQ-…` → Quotations (draft → manager approves → sent) → customer approves at `/quote/…` → order → Production orders (shortage → Procurement → goods received → reserve → issue) → stages → Quality (with rework) → finished goods → Dispatch with delivery note → Invoices (deposit and balance) → Costing |
| 3 | Production | Production orders: plan, materials, stage register, progress, delays |
| 4 | Inventory & procurement | Bill of materials × quantity → reservation → purchase request → purchase order → goods received note → supplier payment → payables |
| 5 | Quality control | Quality: inspections, defects, rework, and final release (an approval right) |
| 6 | Training | `/training` application `APP-…` → accept → class → register and results → certificate request → approval → public verification |
| 7 | Employment | Graduates → employer referral → interview → placed. The student's status and the employment rate update. |
| 8 | Reporting | Dashboard and Reports are computed from records only, with no typed-in figures, and include Excel exports |

Every important action is written to the activity log (audit trail) with the person and the time.

---

## 4. Demo access

Demo data is loaded locally. To reload it:

- **Command line:** `npm run db:demo` in `backend` (`--remove` deletes it).
- **Admin:** **Admin → Demo center**. Loading or removing is for the super administrator only.

**What the demo data contains:**

- Every demo record is tagged **Demo** on screen.
- Removing the demo data deletes only demo records.
- While the demo is loaded, new website submissions are tagged as demo too.

**Accounts:**

- Every demo account is `<role>@demo.damarios.test`.
- They share the demo-only password shown in the Demo center.
- That password is a test value, never a real one.
- The accounts are deleted together with the demo data.

| Account | Role | Opens |
|---|---|---|
| gm@ | General manager | Dashboard |
| sales.manager@ / sales@ | Sales manager / officer | Quotations / inquiries |
| production@ / supervisor@ | Production manager / supervisor | Production orders |
| inventory@ / warehouse@ / procurement@ | Inventory, warehouse, procurement | Inventory, Dispatch, Procurement |
| quality@ | Quality controller | Quality control |
| finance@ / hr@ | Finance officer / HR manager | Invoices, Employees |
| training@ / trainer@ | Training manager / trainer | Training, Classroom |
| customer@ | Customer portal (Ajora Falls Hotel) | `/portal` |
| student@ | Student portal (Tigist) | `/portal` |

**The demo story:**

- **Ajora Falls Hotel:** order DM-0101 is delivered and part-paid, with a new aprons quotation waiting.
- **Clinic scrubs** are in sewing.
- **Festival T-shirts** are short of jersey fabric, with a purchase request pending.
- **NGO and boutique quotations** are open.
- **Shop orders** are on the books.
- **Tigist's journey** runs from applicant to placed machine operator.
- **Six months** of finance records.

**In production:** the demo is switched off unless `ALLOW_DEMO_DATA=true`.

---

## 5. Architecture

The architecture is the same as before, extended. `ARCHITECTURE.md` has the full description.

- **`frontend/` (Next.js 15)**
  - `app/(site)/*`: public pages sharing one layout (`PublicShell`).
  - `app/admin/(panel)/*`: one screen per module.
  - `components/admin/erp.tsx`: shared ERP pieces (status pills, charts, tables, exports, print).
- **`backend/` (Express + Prisma)**
  - `routes/admin/<module>.ts`: one file per module, behind `requireAuth → requireStaff → requireModule(key)`.
  - `routes/portal.ts`: customer and student accounts.
  - `lib/workflow.ts`: the business rules, all inside database transactions:
    - quotation approval → order;
    - material plan, reserve and issue;
    - stage limits, quality release, finished goods;
    - goods received;
    - invoices and settlement;
    - order costing.
  - `lib/approvals.ts`: configurable approval rules, checked on the server.
  - `lib/codes.ts`: reference numbers that reset each year (`QT-2026-0001` and so on).
  - `lib/notify.ts`: notifications for staff by module, and for customers and students.
- **Permissions**
  - 16 staff roles, plus Customer and Student.
  - Each role has a default set of modules, editable in Users & roles.
  - Approvals are editable in Settings → Approvals.
  - The owner can always do everything.

## 6. Database

There is one new migration, `20261218090000_erp_platform`. It applies on deploy with `prisma migrate deploy`.

**New tables:**

| Area | Tables |
|---|---|
| Sales | Quotation, QuotationLine, OrderLine |
| Production | ProductMaterial (BOM), WorkStage, StageEntry, StockReservation |
| Purchasing | PurchaseRequest, PurchaseOrder, PurchaseOrderLine, GoodsReceipt |
| Quality and delivery | Inspection, Shipment |
| Finance | Invoice |
| Assets | Asset, MaintenanceLog |
| Notifications | Notification |
| Training | Placement, TrainingAttendance, Assessment |

**Changes to existing tables:**

- **Product:** slug, SKU, price, sizes, colours, gallery, reserved stock and more.
- **Request:** a reference code, attachments and the brief's details.
- **Order:** lines and a delivery address.
- **Employee:** contract type and contract end date.
- **Course:** requirements and deadline.
- **Root records:** an `isDemo` flag.

## 7. Known limitations

- **Money values** are in ETB with 15% VAT built into prices. The VAT rate is fixed in code.
- **Stock** is one number per product. There are no stock levels per size or colour.
- **Material planning** uses the bill of materials and current stock. It does not plan by capacity or schedule against machine hours.
- **Notifications** are kept for the last 50 per person and are not grouped.
- **Exports** are CSV files that open in Excel, not formatted `.xlsx` files.
- **The Amharic text** on the new pages is a draft and should be reviewed by a native speaker.

## 8. Needs confirmation from Dr. Senait

Facts shown as **Pending confirmation** on the site:

- the founding year;
- staff numbers and production capacity per month;
- the number of machines.

Business details:

- Training course fees, duration and intake dates.
- Graduate and employment figures. Live numbers come from the records, and nothing is invented.
- Real product prices, minimum order quantities and the lead time. Sample products are tagged *Sample*.
- Payment details (telebirr merchant number, bank account), and whether cash on delivery is offered.
- Partner and client names and logos, testimonials, and photo consent for trainees.
- Who approves what: quotations, purchases, quality release, certificates, payments.

## 9. Suggested phases

| Phase | Content |
|---|---|
| **Now: launch** | Confirm the facts above, remove the demo data, enter the real products and prices, create staff accounts, and deploy (migration included). |
| **Phase 2** | Online payment (telebirr / Chapa), SMS notifications, review of the Amharic copy, editing of the new pages in Website content. |
| **Phase 3** | Labor costing from payroll, stock per size and colour, capacity planning per line, formatted Excel reports. |
| **Phase 4** | Mobile app for supervisors (stage entry on the floor), export documents (proforma invoice, packing list), multi-branch support. |
