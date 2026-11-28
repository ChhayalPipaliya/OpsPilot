# OpsPilot — Field Operations & Multi-Tenant SaaS Platform

OpsPilot is a multi-tenant field-service management platform tailored for service contractors across 8 core verticals: AC/HVAC, Solar, RO/Water Purifier, CCTV/Security, Appliance Repair, Plumbing, Electrical, and Cleaning.

---

## New Feature Modules Documentation

### 1. Feature 1: Inventory Management (Parts Master & Stock Movements)
Tracks organization parts catalogs, inventory levels, atomic stock deductions during job execution, audit movement ledgers, idempotent low-stock notifications, and consumption analytics.

- **Entitlement / Plan Limits**:
  - `inventory_enabled`: Starter (`false`), Growth (`true`), Business (`true`)
  - `max_parts`: Starter (`0`), Growth (`250`), Business (`2500`)
- **Key Endpoints** (Mounted under `/api/v1/parts` & `/api/v1/reports/parts-consumption`):
  - `GET /api/v1/parts`: Paginated parts listing with `search`, `category`, and `isActive` filters.
  - `POST /api/v1/parts`: Create catalog part (`partCode`, `name`, `category`, `sellingPrice`, `purchasePrice`, `unit`, `lowStockThreshold`, `initialStock`).
  - `GET /api/v1/parts/low-stock`: Get parts where `current_stock <= low_stock_threshold`.
  - `GET /api/v1/parts/:id`: Retrieve single part details.
  - `PUT /api/v1/parts/:id`: Update part master attributes.
  - `DELETE /api/v1/parts/:id`: Soft-deactivate part (`is_active = false`).
  - `POST /api/v1/parts/:id/restock`: Replenish stock (`quantity`, `notes`). Creates `IN` movement, resets alert state if stock rises above threshold.
  - `POST /api/v1/parts/:id/adjust`: Audit stock correction (`newStock` or `quantity`, mandatory `reason`). Creates `ADJUST` movement.
  - `GET /api/v1/parts/:id/movements`: View audit ledger for part.
  - `GET /api/v1/reports/parts-consumption?from&to&format=csv`: Part consumption aggregated OUT quantities, total valuation, and CSV export.
- **Job Integration**:
  - `POST /api/v1/jobs/:jobId/parts`: Adding part with `partId` atomically decrements catalog stock (`UPDATE parts SET current_stock = current_stock - qty WHERE id=$1 AND current_stock >= qty`), logs `OUT` movement with `reference_type='JOB'`, and uses catalog `selling_price` as default unit cost. Free-text parts fallback remains available without deducting catalog stock.

---

### 2. Feature 2: Expense Management (Field Claims & State Machine)
Enables technicians to log field expenses directly from service visits or standalone entries with receipts or mandatory explanations. Provides an administrative review queue, state machine enforcement, and financial summaries.

- **Entitlement / Plan Limits**:
  - `expenses_enabled`: Starter (`false`), Growth (`true`), Business (`true`)
- **State Machine**:
  - `PENDING` ➔ `APPROVED` (Approved by Org Admin, recorded with `approved_by` and `approved_at`, technician notified).
  - `PENDING` ➔ `REJECTED` (Rejection requires mandatory `rejectionReason`, technician notified with reason).
  - Terminal states: `APPROVED` and `REJECTED` cannot transition to any other status.
- **Key Endpoints** (Mounted under `/api/v1/expenses`):
  - `GET /api/v1/expenses/categories`: Fetch active expense categories (system defaults + org custom).
  - `POST /api/v1/expenses/categories`: Create custom category (Admin only).
  - `POST /api/v1/expenses`: Submit expense claim (Technician role). Enforces database check: `receipt_media_id IS NOT NULL OR no_receipt_reason IS NOT NULL`. Status defaults to `PENDING`.
  - `GET /api/v1/expenses`: Filtered list (`status`, `categoryId`, `technicianId`, date range). Technicians only see their own claims; Admins see all.
  - `GET /api/v1/expenses/:id`: Detailed expense claim with receipt preview.
  - `POST /api/v1/expenses/:id/approve`: Approve claim (Admin only).
  - `POST /api/v1/expenses/:id/reject`: Reject claim with required `rejectionReason` (Admin only).
  - `GET /api/v1/expenses/summary?from&to&format=csv`: Category breakdowns, technician claims, and Income vs. Expense financial comparison with CSV export.

---

### 3. Feature 3: Ratings & Reviews (Public Marketplace & In-App Moderation)
Verified post-service customer ratings with star picker, feedback tags, owner responses, moderation tools, and public marketplace provider reputation cards.

- **Entitlement / Plan Limits**:
  - `ratings_enabled`: Starter (`true`), Growth (`true`), Business (`true`)
- **Rules & Constraints**:
  - Only `COMPLETED` service jobs can be rated.
  - Exactly one review allowed per job (`job_id` UNIQUE constraint, duplicate attempts return `409 Conflict`).
  - Owner reply allowed within 7 days of review creation (`> 7 days` returns `403 Forbidden`).
  - Public endpoints only return published reviews (`is_published = true`) and sanitize customer identity (first name only, never exposing customer phone or email PII).
- **Key Endpoints**:
  - `POST /api/v1/ratings`: Customer submits 1-5 star review, feedback tags, and optional comment.
  - `GET /api/v1/ratings/me`: Customer view of own submitted ratings.
  - `GET /api/v1/ratings/job/:jobId`: Fetch rating for a specific job.
  - `GET /api/v1/ratings`: Admin review management table with technician/rating/date filters.
  - `POST /api/v1/ratings/:id/reply`: Organization owner reply (within 7 days).
  - `POST /api/v1/ratings/:id/unpublish`: Hide review from public listings (moderation).
  - `POST /api/v1/ratings/:id/publish`: Restore published status on review.
  - `GET /api/v1/marketplace/providers/:id/ratings`: Public endpoint returning `average_rating`, `total_count`, and anonymized published reviews list.
  - `GET /api/v1/ratings/technician-snippet`: Technician home scorecard with average rating and latest feedback quote.

---

## Verification & Testing
Run backend unit and integration test suite:
```bash
cd backend
NODE_ENV=test node --import tsx --test tests/inventoryExpensesRatings.test.js
```
Run typechecking and production builds:
```bash
cd backend && npm run typecheck
cd ../frontend && npm run build
```
