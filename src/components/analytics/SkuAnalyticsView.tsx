import React, { useState, useMemo } from 'react';
import { SkuMetric } from '../../types/settlement';
import { formatINR, formatPercent } from '../../lib/formatters';
import { exportSkuAnalytics } from '../../lib/exportClaims';
import { MetricCard } from '../common/MetricCard';
import {
  Search,
  Download,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Package,
  TrendingUp,
  X,
  ChevronRight
} from 'lucide-react';

interface SkuAnalyticsViewProps {
  skuMetrics: SkuMetric[];
  onNavigateToCosting: (sku?: string) => void;
}

type SortField = 'grossSales' | 'unitsSold' | 'netProfit' | 'profitMargin' | 'totalMarketplaceFees';

export const SkuAnalyticsView: React.FC<SkuAnalyticsViewProps> = ({
  skuMetrics,
  onNavigateToCosting
}) => {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'PROFITABLE' | 'LOSS_MAKING'>('ALL');
  const [sortField, setSortField] = useState<SortField>('grossSales');
  const [sortAsc, setSortAsc] = useState(false);

  const lossMakingCount = useMemo(
    () => skuMetrics.filter((s) => s.isLossMaking).length,
    [skuMetrics]
  );
  const profitableCount = skuMetrics.length - lossMakingCount;

  const filteredAndSorted = useMemo(() => {
    return skuMetrics
      .filter((item) => {
        const matchesSearch = item.sku.toLowerCase().includes(search.toLowerCase());
        if (!matchesSearch) return false;

        if (filterType === 'PROFITABLE') return !item.isLossMaking;
        if (filterType === 'LOSS_MAKING') return item.isLossMaking;
        return true;
      })
      .sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        return sortAsc ? valA - valB : valB - valA;
      });
  }, [skuMetrics, search, filterType, sortField, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const getMarginBadge = (health: string, margin: number) => {
    switch (health) {
      case 'HEALTHY':
        return <span className="status-badge reconciled" style={{ fontSize: '0.72rem' }}>Healthy ({margin}%)</span>;
      case 'MODERATE':
        return <span className="status-badge" style={{ fontSize: '0.72rem', backgroundColor: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6' }}>Moderate ({margin}%)</span>;
      case 'THIN':
        return <span className="status-badge overpaid" style={{ fontSize: '0.72rem' }}>Thin ({margin}%)</span>;
      case 'LOSS':
      default:
        return <span className="status-badge underpaid" style={{ fontSize: '0.72rem' }}>Loss ({margin}%)</span>;
    }
  };

  return (
    <div className="sku-analytics-view">
      {/* Interactive Top Summary Cards */}
      <div className="metrics-grid" style={{ marginBottom: 24 }}>
        <MetricCard
          label="Total Catalog SKUs"
          value={skuMetrics.length.toString()}
          icon={Package}
          subtext={<span>Click to view all active products</span>}
          onClick={() => setFilterType('ALL')}
          isActiveFilter={filterType === 'ALL'}
        />

        <MetricCard
          label="Profitable SKUs"
          value={profitableCount.toString()}
          icon={TrendingUp}
          accentColor="success"
          badgeText="Healthy Margin"
          badgeType="success"
          subtext={<span>Click to view profitable items</span>}
          onClick={() => setFilterType('PROFITABLE')}
          isActiveFilter={filterType === 'PROFITABLE'}
        />

        <MetricCard
          label="Loss-Making SKUs"
          value={lossMakingCount.toString()}
          icon={AlertTriangle}
          accentColor="warning"
          badgeText={lossMakingCount > 0 ? 'Requires Cost Review' : 'Zero Loss'}
          badgeType={lossMakingCount > 0 ? 'warning' : 'success'}
          subtext={<span>Click to isolate negative margins</span>}
          onClick={() => setFilterType('LOSS_MAKING')}
          isActiveFilter={filterType === 'LOSS_MAKING'}
        />
      </div>

      {/* Main Table Card */}
      <div className="table-card">
        <div className="table-header-bar">
          <div className="table-title-area">
            <h2>Product Profitability &amp; Unit Economics</h2>
            <p>True Net Profit = Bank Payout − Landed COGS − Output GST + TCS + ITC on Fees</p>
          </div>

          <div className="table-controls">
            <div className="search-bar">
              <Search size={15} className="search-icon" />
              <input
                type="text"
                placeholder="Search SKU name…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: 190, height: 34 }}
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

            <div className="filter-tabs">
              <button
                className={`filter-tab-btn ${filterType === 'ALL' ? 'active' : ''}`}
                onClick={() => setFilterType('ALL')}
              >
                All ({skuMetrics.length})
              </button>
              <button
                className={`filter-tab-btn ${filterType === 'PROFITABLE' ? 'active' : ''}`}
                onClick={() => setFilterType('PROFITABLE')}
              >
                Profitable ({profitableCount})
              </button>
              <button
                className={`filter-tab-btn ${filterType === 'LOSS_MAKING' ? 'active' : ''}`}
                onClick={() => setFilterType('LOSS_MAKING')}
              >
                Loss Making ({lossMakingCount})
              </button>
            </div>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => exportSkuAnalytics(skuMetrics)}
              title="Download complete SKU report in Excel"
            >
              <Download size={14} />
              <span>Export</span>
            </button>
          </div>
        </div>

        <div className="table-scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 170 }}>Seller SKU</th>
                <th className="text-right sortable" onClick={() => toggleSort('unitsSold')} style={{ width: 70 }}>
                  Units <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th className="text-right" style={{ width: 65 }}>Returns</th>
                <th className="text-right sortable" onClick={() => toggleSort('grossSales')}>
                  Gross Sales <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th className="text-right sortable" onClick={() => toggleSort('totalMarketplaceFees')}>
                  Flipkart Fees <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th className="text-right">Landed Cost</th>
                <th className="text-right">Net Tax Due</th>
                <th className="text-right">Bank Payout</th>
                <th className="text-right sortable" onClick={() => toggleSort('netProfit')}>
                  True Net Profit <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th style={{ width: 120 }}>Margin Health</th>
                <th style={{ width: 20 }}></th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '36px' }}>
                    No products found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((item) => (
                  <tr
                    key={item.sku}
                    className={`clickable-row ${item.isLossMaking ? 'highlight-danger' : ''}`}
                    onClick={() => onNavigateToCosting(item.sku)}
                    title="Click to manage landed costs and GST slab for this SKU in Costing Manager"
                  >
                    <td className="sku-cell">
                      <div style={{ fontWeight: 600 }}>{item.sku}</div>
                      <div className="sku-sub" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>{item.category}</span>
                        <span className="badge badge-secondary" style={{ fontSize: '0.68rem', padding: '1px 5px' }}>
                          {Math.round(item.gstRate * 100)}% GST
                        </span>
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{item.unitsSold}</td>
                    <td
                      className="text-right tabular-nums"
                      style={{ color: item.unitsReturned > 0 ? 'var(--danger-text)' : 'inherit' }}
                    >
                      {item.unitsReturned}
                    </td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                      {formatINR(item.grossSales)}
                    </td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--danger-text)' }}>
                      -{formatINR(Math.abs(item.totalMarketplaceFees))}
                    </td>
                    <td className="text-right tabular-nums">{formatINR(item.landedCostPerUnit)}</td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {formatINR(item.netTaxImpact)}
                    </td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                      {formatINR(item.actualPayout)}
                    </td>
                    <td
                      className="text-right tabular-nums"
                      style={{
                        fontWeight: 700,
                        color: item.isLossMaking ? 'var(--danger-text)' : 'var(--success-text)'
                      }}
                    >
                      {formatINR(item.netProfit, { showSign: true })}
                    </td>
                    <td>
                      {getMarginBadge(item.marginHealth, item.profitMargin)}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <ChevronRight size={14} className="row-action-indicator" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

