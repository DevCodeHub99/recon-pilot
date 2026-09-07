# ReconPilot — Flipkart Seller Finance & Reconciliation

ReconPilot is a production-ready Flipkart Seller Finance & Reconciliation web application built to ingest Flipkart settlement reports (`.xlsx` and `.csv`), automatically detect the `Orders` sheet and multi-row headers, reconcile Expected vs. Actual payouts, manage SKU landed costs, detect underpayments, and generate dispute-ready claim sheets for Flipkart Seller Support.

---

## Key Features

- **Client-Side File Parsing**: Supports `.xlsx` and `.csv` files up to 25 MB directly in the browser via SheetJS (100% private, zero cloud upload).
- **Intelligent Header Detection**: Automatic detection of the `Orders` sheet and Row 2 multi-row inline-string headers (`NEFT ID`, `Order ID`, `Sale Amount`, `Marketplace Fee`, etc.).
- **Deterministic Reconciliation Engine**:
  - Expected Payout = $\text{Customer Paid} - \text{Commission} - \text{Shipping Fee} - \text{Fixed Fee} + \text{Refund}$
  - Shortfall Gap = $\text{Actual Bank Settlement} - \text{Expected Payout}$
  - Flags underpayments when difference exceeds ₹0.50 tolerance.
- **Interactive KPI Cards & Direct-Click Manipulation**:
  - Click any KPI card to filter or navigate directly to the relevant workflow.
  - Click any order row to open the complete itemized fee deduction waterfall.
- **SKU Landed Costing & Unit Economics**:
  - Maintain landed cost per SKU with seamless auto-save on blur / Enter.
  - Real-time COGS and Net Profit/Loss calculation.
  - Loss-making product detection and margin alerts.
- **Flipkart Seller Support Claim Sheet Generator**:
  - 1-click download of a claim-ready Excel/CSV formatted with all required dispute fields.
- **Pre-Seeded Dataset**:
  - Bundled with 1,250 actual order transactions from Flipkart settlement reports for instant testing.

---

## Tech Stack

- **Framework**: React 18 + TypeScript + Vite
- **Styling**: Modern Custom Vanilla CSS Design System with dark & light theme support
- **Icons**: Lucide React
- **Data Visualization**: Recharts
- **Parsing & Export**: SheetJS (`xlsx`)
- **Persistence**: IndexedDB (`idb-keyval`)

---

## Getting Started

### Prerequisites

- Node.js (v18+)
- npm or yarn

### Installation

```bash
# Clone the repository
git clone git@github.com:DevCodeHub99/recon-pilot.git

# Navigate to project directory
cd recon-pilot

# Install dependencies
npm install

# Start local dev server
npm run dev
```

The application will be available at `http://localhost:3000/`.

### Building for Production

```bash
npm run build
```

---

## License

MIT
