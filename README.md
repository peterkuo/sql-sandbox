# SQL Sandbox

A zero-install, offline-first SQL practice workbench for desktop, tablet, and phone browsers. Built with a pure JavaScript relational SQL engine, two realistic sample databases (**E-commerce Store** and **Campus Records**), and **50 progressive challenges** with no login, no ads, and no hearts/energy paywall.

> Planned public URL (pending single-line GitHub Pages release): `https://peterkuo.github.io/sql-sandbox/`
> Shared directory: `https://peterkuo.github.io/webApps/`

## Features

- **Pure client-side SQL engine** (`sql-engine.js`, zero external dependencies, no WASM, < 260 KB standalone offline HTML):
  - `SELECT`, `DISTINCT`, `WHERE`, `AND`/`OR`/`NOT` (3-valued `NULL` logic), `IN`, `BETWEEN`, `LIKE`, `IS NULL`, `CASE WHEN`, `CAST`
  - `INNER`, `LEFT`, `RIGHT`, `FULL OUTER`, `CROSS` and self `JOIN`s (`ON` / `USING`)
  - `GROUP BY`, `HAVING`, `COUNT(*)`, `COUNT(col)`, `COUNT(DISTINCT)`, `SUM`, `AVG`, `MIN`, `MAX`, `GROUP_CONCAT`
  - Scalar, `IN`, `EXISTS`, `NOT EXISTS`, and correlated subqueries; derived tables in `FROM`
  - `UNION`, `UNION ALL`, `INTERSECT`, `EXCEPT`
  - `WITH` CTEs and window functions (`ROW_NUMBER`, `RANK`, `DENSE_RANK`, `LAG`, `LEAD`, `FIRST_VALUE`, `LAST_VALUE`, `SUM`/`AVG`/`COUNT`/`MIN`/`MAX` `OVER` with `PARTITION BY`, `ORDER BY`, and `ROWS`/`RANGE` frames)
  - `INSERT`, `UPDATE`, `DELETE`, `CREATE TABLE`, `DROP TABLE` on an isolated browser copy with two-click **Reset DB**
  - Friendly typo suggestions for table and column names, plus one-click SQL formatting and CSV copy
- **Two realistic built-in databases** (`datasets.js`, 100% synthetic, zero PII):
  - **E-commerce Store**: `customers`, `categories`, `products`, `orders`, `order_items` (includes `NULL` coupons, self-referential referrals, unsold items, and customers with zero orders)
  - **Campus Records**: `departments`, `instructors`, `students`, `courses`, `enrollments` (includes `NULL` in-progress scores and tie scores for ranking practice)
- **50 progressive challenges** (`challenges.js`):
  - Stage 1 (01–10): Basics & Filtering
  - Stage 2 (11–20): Aggregation & Grouping
  - Stage 3 (21–30): Multi-Table JOINs
  - Stage 4 (31–40): Subqueries, Set Ops & DML
  - Stage 5 (41–50): CTEs & Window Functions
  - Automatic grading on fresh database clones, Expected vs Your Output comparison tabs, collapsible hints, optional solutions, and one-click JSON progress backup/restore.
- **Bilingual Workbench (`en` / `zh-TW`)** with 18-language app chrome and localized `tools/directory-names.json`.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/sql-sandbox/` with a fixed title and random cache buster. URL parameters, fragments, SQL queries, and user progress are never sent. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. Installed Home Screen apps keep a separate copy and update only via **? → Check for updates and install**.

Press **Ctrl+S** (macOS **⌘S**) or **? → Download offline HTML** to save a standalone `sql-sandbox.html` file that works directly from `file://` even without internet access. Downloaded files never auto-update.

- **iPhone / iPad**: Open in Safari → Share → Add to Home Screen → Add.
- **Android**: Open in Chrome → `⋮` menu → Install or Add to Home screen.

## Privacy & JSON Backup

All progress, language preference, and recent queries stay strictly in this browser’s local storage. Open **? → Progress Backup (JSON)** to export or restore a local JSON backup anytime.

## Development

Requires Node.js 22.15+ (or 24+) and Git.

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

`offline.html` is generated deterministically by `tools/prepare-preview.mjs` / `tools/offline.mjs`.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
