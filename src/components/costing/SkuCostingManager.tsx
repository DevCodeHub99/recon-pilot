import React, { useState, useMemo } from 'react';
import { SkuMetric } from '../../types/settlement';
import { formatINR, formatPercent } from '../../lib/formatters';
import {
  Search,
  Check,
  Download,
  X,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Percent
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface SkuCostingManagerProps {
  skuMetrics: SkuMetric[];
  skuCosts: Record<string, number>;
  onUpdateCost: (sku: string, cost: number) => void;
  onBulkUpdateCosts: (costs: Record<string, number>) => void;
  defaultCost: number;
}

export const SkuCostingManager: React.FC<SkuCostingManagerProps> = ({
  skuMetrics,
  skuCosts,
  onUpdateCost,
  onBulkUpdateCosts,
  defaultCost
}) => {
  const [search, setSearch] = useState('');
  const [localCosts, setLocalCosts] = useState<Record<string, number>>({});
  const [savedSkus, setSavedSkus] = useState<Record<string, boolean>>({});
  const [bulkVal, setBulkVal] = useState<string>('70');

  const skus = useMemo(() => {
    return skuMetrics.filter((s) =>
      s.sku.toLowerCase().includes(search.toLowerCase())
    );
  }, [skuMetrics, search]);

  const handleInputChange = (sku: string, val: string) => {
    const num = parseFloat(val);
    setLocalCosts((prev) => ({
      ...prev,
      [sku]: isNaN(num) ? 0 : num
    }));
  };

  // Seamless auto-save on blur or Enter
  const triggerAutoSave = (sku: string) => {
    const currentCost =
      localCosts[sku] !== undefined
        ? localCosts[sku]
        : skuCosts[sku] !== undefined
        ? skuCosts[sku]
        : defaultCost;

    onUpdateCost(sku, currentCost);

    setSavedSkus((prev) => ({ ...prev, [sku]: true }));
    setTimeout(() => {
      setSavedSkus((prev) => {
        const next = { ...prev };
        delete next[sku];
        return next;
      });
    }, 2000);
  };

  const handleApplyBulk = () => {
    const num = parseFloat(bulkVal);
    if (isNaN(num) || num < 0) {
      alert('Please enter a valid non-negative cost amount.');
      return;
    }

    const updated: Record<string, number> = { ...skuCosts };
    for (const s of skuMetrics) {
      updated[s.sku] = num;
    }

    onBulkUpdateCosts(updated);
    setLocalCosts({});
    alert(`Applied landed cost of ₹${num.toFixed(2)} to all ${skuMetrics.length} SKUs.`);
  };

  const handleApplyPercentage = (pct: number) => {
    const updated: Record<string, number> = { ...skuCosts };
    for (const s of skuMetrics) {
      const current = updated[s.sku] !== undefined ? updated[s.sku] : defaultCost;
      updated[s.sku] = Math.round(current * (1 + pct / 100) * 100) / 100;
    }
    onBulkUpdateCosts(updated);
    setLocalCosts({});
  };

  const handleExportCostSheet = () => {
    const data = skuMetrics.map((s) => ({
      'Seller SKU': s.sku,
      'Category': s.category,
      'Current Landed Cost (Rs.)':
        skuCosts[s.sku] !== undefined ? skuCosts[s.sku] : defaultCost
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'SKU_Costs');
    XLSX.writeFile(wb, `Flipkart_SKU_Landed_Costs_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="sku-costing-manager">
      {/* Top Banner with Instructions & Quick Presets */}
      <div
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 24,
          marginBottom: 24,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20
        }}
      >
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
            Landed Cost &amp; Unit Economics Engine
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4, maxWidth: 580 }}>
            Landed Cost = Manufacturing / Purchase Price + Packaging + Inward Shipping.
            Type any cost and press <kbd style={{ padding: '2px 6px', borderRadius: 4, background: 'var(--bg-muted)', fontSize: 11 }}>Enter</kbd> or click away to auto-save instantly.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
              Bulk (₹):
            </span>
            <input
              type="number"
              className="input-field input-currency"
              value={bulkVal}
              onChange={(e) => setBulkVal(e.target.value)}
              style={{ width: 80, height: 34 }}
            />
            <button className="btn btn-primary btn-sm" onClick={handleApplyBulk}>
              Set All
            </button>
          </div>

          <div style={{ display: 'flex', gap: 4 }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => handleApplyPercentage(5)}
              title="Increase all costs by 5%"
            >
              +5%
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => handleApplyPercentage(-5)}
              title="Decrease all costs by 5%"
            >
              -5%
            </button>
          </div>

          <button className="btn btn-secondary btn-sm" onClick={handleExportCostSheet}>
            <Download size={14} />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Editable SKU Cost Table with Seamless Auto-Save */}
      <div className="table-card">
        <div className="table-header-bar">
          <div className="table-title-area">
            <h2>Active Product Catalog ({skus.length} SKUs)</h2>
            <p>Direct inline editing with instant auto-save and live profit margin simulation</p>
          </div>

          <div className="search-bar">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              placeholder="Search SKU name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 220, height: 34 }}
            />
            {search && (
              <button
                className="search-clear-btn"
                onClick={() => setSearch('')}
                title="Clear search"
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>

        <div className="table-scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 180 }}>Seller SKU</th>
                <th className="text-right" style={{ width: 75 }}>Units</th>
                <th className="text-right">Gross Sales</th>
                <th className="text-right">Bank Payout</th>
                <th className="text-right" style={{ minWidth: 140 }}>Landed Cost</th>
                <th className="text-right">Total COGS</th>
                <th className="text-right">Net Profit</th>
                <th className="text-right" style={{ width: 85 }}>Margin</th>
              </tr>
            </thead>
            <tbody>
              {skus.map((item) => {
                const effectiveCost =
                  localCosts[item.sku] !== undefined
                    ? localCosts[item.sku]
                    : skuCosts[item.sku] !== undefined
                    ? skuCosts[item.sku]
                    : defaultCost;

                const simulatedCogs = (item.unitsSold || 1) * effectiveCost;
                const simulatedProfit = item.actualPayout - simulatedCogs;
                const simulatedMargin =
                  item.grossSales > 0 ? (simulatedProfit / item.grossSales) * 100 : 0;
                const isLoss = simulatedProfit < 0;
                const isSaved = savedSkus[item.sku];

                return (
                  <tr key={item.sku} className={isLoss ? 'highlight-danger' : undefined}>
                    <td className="sku-cell">
                      <div>{item.sku}</div>
                      <div className="sku-sub">{item.category}</div>
                    </td>
                    <td className="text-right tabular-nums">{item.unitsSold}</td>
                    <td className="text-right tabular-nums">{formatINR(item.grossSales)}</td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                      {formatINR(item.actualPayout)}
                    </td>
                    <td className="text-right">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                        {isSaved && (
                          <span className="badge-saved">
                            <Check size={10} />
                            <span>Saved</span>
                          </span>
                        )}
                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>₹</span>
                        <input
                          type="number"
                          step="0.5"
                          className="input-field input-currency"
                          value={effectiveCost}
                          onChange={(e) => handleInputChange(item.sku, e.target.value)}
                          onBlur={() => triggerAutoSave(item.sku)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          style={{
                            width: 78,
                            height: 30,
                            padding: '0 8px',
                            borderColor: isSaved ? 'var(--success)' : undefined
                          }}
                        />
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{formatINR(simulatedCogs)}</td>
                    <td
                      className="text-right tabular-nums"
                      style={{
                        fontWeight: 700,
                        color: isLoss ? 'var(--danger-text)' : 'var(--success-text)'
                      }}
                    >
                      {formatINR(simulatedProfit, { showSign: true })}
                    </td>
                    <td
                      className="text-right tabular-nums"
                      style={{
                        fontWeight: 600,
                        color: isLoss ? 'var(--danger-text)' : 'var(--success-text)'
                      }}
                    >
                      {formatPercent(simulatedMargin)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
