# ReconPilot — Flipkart Seller Finance & Reconciliation

ReconPilot is a Flipkart Seller Finance & Reconciliation web application built to ingest settlement data via **Dual-Mode Ingestion** (local `.xlsx`/`.csv`/`.xls` files or Live Flipkart Seller / Custom APIs), normalize all records through a canonical Single-Source-of-Truth (SSOT) pipeline, reconcile Expected vs. Actual payouts, manage SKU landed costs, detect underpayments, and generate dispute-ready claim sheets for Flipkart Seller Support.

---

## Key Features

- **Dual-Mode Data Ingestion**:
  - **Excel / CSV Report**: Client-side parsing of `.xlsx`, `.csv`, and `.xls` files (up to 25 MB) directly in the browser via SheetJS (`xlsx`), with automatic `Orders` sheet and multi-row header detection. Supports **Replace** and **Append & Merge** import modes.
  - **Live Flipkart / Custom API**: Connect directly to Flipkart Seller APIs (Sandbox or Production) or a custom BFF/API with OAuth 2.0 (`client_credentials` with auto-refresh and 401 retry) or Direct Bearer Token authentication. Includes a zero-network **Dry-Run / Sandbox Sample** mode.
- **SSRF-Safe API Proxy (`/api/flipkart-proxy`)**: Built-in proxy for both local Vite development and Vercel/serverless production that eliminates browser CORS blocks while enforcing a strict `https:` and host allowlist (`api.flipkart.net`, `sandbox-api.flipkart.net`).
- **DIY JSON Field Mapping**: Map nested JSON API responses (including dot-paths like `priceComponents.sellingPrice` and automatic flattening of Flipkart v3 `orderItems[]`) to ReconPilot's canonical `SettlementRecord` schema.
- **Canonical SSOT Normalizer**: All Excel/CSV and API records pass through `normalizeAndValidateRecords` (`src/lib/normalizer.ts`) to guarantee identical numeric rounding, date normalization (`YYYY-MM-DD`), deduplication tracking, and validation warnings.
- **Deterministic Reconciliation Engine**:
  - $\text{Expected Payout} = \text{Customer Paid} - \text{Commission} - \text{Shipping Fee} - \text{Fixed Fee} + \text{Refund}$
  - $\text{Shortfall Gap} = \text{Actual Bank Settlement} - \text{Expected Payout}$
  - Flags underpayments when the difference exceeds ₹0.50 tolerance.
- **Interactive KPI Cards & Direct-Click Manipulation**:
  - Click any KPI card to filter or navigate directly to the relevant workflow.
  - Click any order row to inspect the itemized fee deduction waterfall.
- **SKU Landed Costing & Unit Economics**:
  - Maintain landed cost per SKU with auto-save on blur / Enter, real-time COGS, Net Profit/Loss calculation, and margin alerts.
- **Flipkart Seller Support Claim Sheet Generator**:
  - 1-click download of a claim-ready Excel/CSV formatted with required dispute fields.
- **Pre-Seeded Dataset**:
  - Bundled with 1,250 order transactions from Flipkart settlement reports for instant exploration.

---

## Architecture Overview

```mermaid
flowchart LR
  subgraph Ingestion["Dual-Mode Ingestion"]
    Excel["Excel / CSV / XLS\n(SheetJS Client-Side)"]
    API["Live Flipkart / Custom API\n(OAuth 2.0 / Bearer)"]
  end

  subgraph Proxy["CORS & SSRF Boundary"]
    BuiltIn["/api/flipkart-proxy\n(Allowlist: api.flipkart.net,\nsandbox-api.flipkart.net)"]
    Direct["Direct Fetch / Custom Proxy\n(Custom BFF)"]
  end

  subgraph Core["Canonical Pipeline & Storage"]
    Normalizer["SSOT Normalizer\n(src/lib/normalizer.ts)"]
    Reconcile["Reconciliation & Costing Engine"]
    IDB["Browser IndexedDB\n(idb-keyval)"]
  end

  Excel --> Normalizer
  API -->|"builtin_proxy"| BuiltIn --> Normalizer
  API -->|"direct / custom_proxy"| Direct --> Normalizer
  Normalizer --> Reconcile --> IDB
```

- **Local-First Privacy**: Excel/CSV parsing and reconciliation run inside the browser, and state persists in IndexedDB (`idb-keyval`).
- **Stateless API Proxy**: When using the `builtin_proxy` transport mode, `/api/flipkart-proxy` forwards requests only to `https://api.flipkart.net` or `https://sandbox-api.flipkart.net` with `Cache-Control: no-store`.

---

## Getting Started

### Prerequisites

- **Node.js** v18+
- **npm** (or compatible package manager)

### Installation & Local Development

```bash
# Clone the repository
git clone git@github.com:DevCodeHub99/recon-pilot.git

# Navigate to project directory
cd recon-pilot

# Install dependencies
npm install

# Start local dev server (includes /api/flipkart-proxy middleware)
npm run dev
```

The application runs at `http://localhost:3000/`.

### Scripts Reference

| Script | Command | Description |
| :--- | :--- | :--- |
| `npm run dev` | `vite` | Starts the Vite dev server on port `3000` with the built-in `/api/flipkart-proxy` middleware. |
| `npm run build` | `tsc && vite build` | Type-checks with TypeScript and builds the production bundle. |
| `npm run preview` | `vite preview` | Previews the production build locally. |

---

## How-To Guides

### 1. Ingesting Excel / CSV Settlement Reports

1. Open the **Upload / Sync** view and select **Excel / CSV Report**.
2. Choose **Replace Current Data** or **+ Append & Merge Months** (to combine multiple periods).
3. Drag and drop your `.xlsx`, `.csv`, or `.xls` file (max 25 MB), or click **Load Attached 1,250-Order Sample**.
4. ReconPilot auto-detects the `Orders` sheet, multi-row headers, and maps columns into the canonical `SettlementRecord` format.

### 2. Configuring Live Flipkart Seller API & DIY JSON Field Mapping

1. Navigate to **Settings → Flipkart Seller API & Live Endpoint** and toggle **Enable Live API Mode**.
2. **Environment & Transport**:
   - Select **Flipkart Sandbox** (`https://sandbox-api.flipkart.net`), **Flipkart Production** (`https://api.flipkart.net`), or **Custom BFF / API**.
   - Choose a **Transport Mode**:
     - `Built-in Server Proxy (/api/flipkart-proxy)` *(Recommended for Flipkart APIs)*
     - `Direct Browser Fetch` *(For CORS-enabled custom BFFs)*
     - `Custom CORS Proxy Prefix`
3. **Authentication**:
   - **OAuth 2.0 (App ID + Secret)**: Enter `App ID`, `App Secret`, and `Scope` (default `Seller_Api`), then click **Get Token**. Tokens are cached with automatic refresh 5 minutes before expiry and automatic retry on HTTP `401`.
   - **Direct Bearer Token**: Paste an existing Flipkart Bearer `access_token`.
4. **Endpoint & DIY JSON Field Mapping**:
   - Pick a preset (**Flipkart v3 Shipments**, **Flipkart Settlement JSON**, or **Custom JSON Endpoint**) or customize the HTTP method (`GET`/`POST`), endpoint path, POST JSON body, and custom headers JSON.
   - Expand **DIY JSON Field Mapping** to map `recordsPath` and any of the 19 canonical fields using dot-notation paths (e.g., `priceComponents.sellingPrice`).
5. Click **Dry-Run Sandbox Sample** to verify your field mapping offline, or **Test Live Connection** to validate against the live endpoint, then click **Save API Config**.
6. Return to the **Upload / Sync** view, switch to **Live Flipkart / Custom API**, and click **Sync Live API Data** (or **Test with Sandbox Sample**).

---

## Reference

### Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | React `18.3.1` + TypeScript `5.5.4` + Vite `5.4.2` |
| **UI & Icons** | Custom Vanilla CSS Design System (dark & light themes), `lucide-react` |
| **Charts** | `recharts` |
| **Parsing & Export** | SheetJS (`xlsx` `0.20.3`) |
| **Persistence** | IndexedDB (`idb-keyval`) |
| **API Proxy** | `api/flipkart-proxy.ts` (Web Standard / Vercel serverless `POST`) & `flipkartDevProxyPlugin` (`vite.config.ts`) |

### `/api/flipkart-proxy` Specification

- **Endpoint**: `POST /api/flipkart-proxy`
- **Request Body (JSON)**:
  ```json
  {
    "targetUrl": "https://sandbox-api.flipkart.net/sellers/v3/shipments/filter/",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer <token>",
      "Content-Type": "application/json"
    },
    "body": "{\"filter\":{\"type\":\"postDispatch\"}}"
  }
  ```
- **Security Controls**:
  - **SSRF Allowlist**: Rejects non-`https:` URLs and any hostname other than `api.flipkart.net` or `sandbox-api.flipkart.net` with HTTP `403`.
  - **Method Restriction**: Production handler (`api/flipkart-proxy.ts`) permits `GET`, `POST`, `PUT`, and `PATCH` (returns `405` otherwise).
  - **Header Filtering**: Forwards only `authorization`, `content-type`, `accept`, and `x-*` headers; sets `Cache-Control: no-store` on responses.
  - **Static Hosting Fallback**: If `/api/flipkart-proxy` returns `404` or HTML on static-only hosting, switch **Transport Mode** to **Custom CORS Proxy Prefix** or **Direct Browser Fetch**.

### API Presets

| Preset | Default Method & Path | `recordsPath` | Notes |
| :--- | :--- | :--- | :--- |
| `flipkart_v3_shipments` | `POST /sellers/v3/shipments/filter/` | `shipments` | Automatically flattens nested `orderItems[]` and maps `priceComponents.sellingPrice` / `priceComponents.totalPrice`. |
| `flipkart_settlement_json` | `GET /sellers/v2/settlements` | `data` | CamelCase settlement JSON mapping. |
| `custom_json` | `GET /api/flipkart/settlements` | `records` | Snake_case mapping for custom BFF/API payloads. |

---

## License

MIT
