import React, { useEffect, useRef } from 'react';
import {
  Search,
  Sun,
  Moon,
  RotateCcw,
  FileSpreadsheet,
  X
} from 'lucide-react';
import { NavRoute } from './Sidebar';

interface HeaderProps {
  currentRoute: NavRoute;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onResetDemo: () => void;
  totalOrdersCount: number;
}

const ROUTE_TITLES: Record<NavRoute, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Overview',
    subtitle: 'Deterministic profitability & payout reconciliation'
  },
  settlement: {
    title: 'Settlement Upload & Mapping',
    subtitle: 'Upload Flipkart .xlsx / .csv reports with multi-row header auto-detection'
  },
  analytics: {
    title: 'SKU Analytics & Margin Matrix',
    subtitle: 'Track units sold, marketplace fees, COGS, and loss-making items'
  },
  costing: {
    title: 'SKU Landed Cost Manager',
    subtitle: 'Maintain landed costs to simulate true net profit and margin percentages'
  },
  discrepancy: {
    title: 'Discrepancy Reports & Claim Sheet',
    subtitle: 'Every rupee Flipkart under- or over-paid with instant claim sheet download'
  },
  settings: {
    title: 'Settings & Reconciliation Rules',
    subtitle: 'Configure discrepancy thresholds, GST deduction rules, and privacy preferences'
  }
};

export const Header: React.FC<HeaderProps> = ({
  currentRoute,
  searchQuery,
  onSearchChange,
  theme,
  onToggleTheme,
  onResetDemo,
  totalOrdersCount
}) => {
  const { title, subtitle } = ROUTE_TITLES[currentRoute] || ROUTE_TITLES.dashboard;
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Focus search on '/' key press if not already in input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="header-title-group">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
      </div>

      <div className="header-right">
        <div className="search-bar">
          <Search size={15} className="search-icon" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search Order, SKU, NEFT… (Press /)"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {searchQuery && (
            <button
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              title="Clear search"
            >
              <X size={11} />
            </button>
          )}
        </div>

        {totalOrdersCount > 0 && (
          <div
            className="badge-tag info"
            style={{ padding: '6px 12px', fontSize: 12, display: 'flex', gap: 6 }}
            title="Active Flipkart dataset loaded"
          >
            <FileSpreadsheet size={14} />
            <span>{totalOrdersCount.toLocaleString('en-IN')} Active</span>
          </div>
        )}

        <button
          className="btn btn-secondary btn-sm"
          onClick={onResetDemo}
          title="Reload attached Flipkart sample dataset (1,250 rows)"
        >
          <RotateCcw size={13} />
          <span>Reload Sample</span>
        </button>

        <button
          className="icon-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle Theme"
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
    </header>
  );
};
