import React, { useState, useMemo } from 'react';
import { SkuMetric, ReconciledOrder, MarginHealth } from '../../types/settlement';
import { formatINR, formatPercent } from '../../lib/formatters';
import { exportSkuAnalytics } from '../../lib/exportClaims';
import { MetricCard } from '../common/MetricCard';
import { SkuDetailModal } from './SkuDetailModal';
import {
  Search,
  Download,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Package,
  TrendingUp,
  TrendingDown,
  X,
  ChevronRight,
  ChevronLeft,
  Filter,
  Layers,
  Sparkles,
  DollarSign
} from 'lucide-react';

interface SkuAnalyticsViewProps {
  skuMetrics: SkuMetric[];
  orders: ReconciledOrder[];
  onUpdateCost: (sku: string, cost: number, gstRate?: number) => void;
  onSelectOrder: (order: ReconciledOrder) => void;
  onNavigateToCosting: (sku?: string) => void;
}

type SortField =
  | 'grossSales'
  | 'unitsSold'
  | 'unitsReturned'
  | 'netProfit'
  | 'profitMargin'
  | 'totalMarketplaceFees'
  | 'landedCostPerUnit';

export const SkuAnalyticsView: React.FC<SkuAnalyticsViewProps> = ({
  skuMetrics,
  orders,
  onUpdateCost,
  onSelectOrder,
  onNavigateToCosting
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [marginFilter, setMarginFilter] = useState<'ALL' | MarginHealth>('ALL');
  const [catalogFilter, setCatalogFilter] = useState<'ALL' | 'IN_CATALOG' | 'UNCONFIGURED'>('ALL');
  const [returnFilter, setReturnFilter] = useState<'ALL' | 'HIGH_RETURNS' | 'ZERO_RETURNS'>('ALL');
  const [sortField, setSortField] = useState<SortField>('netProfit');
  const [sortAsc, setSortAsc] = useState(false);

  // Pagination for handling 2,100+ SKUs with high performance
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | 'ALL'>(25);

  // Modal deep-dive state
  const [selectedSku, setSelectedSku] = useState<SkuMetric | null>(null);

  // Extract unique categories for category dropdown
  const categories = useMemo(() => {
    const cats = new Set<string>();
    for (const s of skuMetrics) {
      if (s.category && s.category.trim()) {
        cats.add(s.category.trim());
      }
    }
    return Array.from(cats).sort();
  }, [skuMetrics]);

  // Executive Top Metrics
  const { profitableCount, lossMakingCount, topProfitSku, topLossSku, catalogAvgMargin } = useMemo(() => {
    let lossCount = 0;
    let totalProfit = 0;
    let totalSales = 0;
    let topProfit: SkuMetric | null = null;
    let topLoss: SkuMetric | null = null;

    for (const s of skuMetrics) {
      if (s.isLossMaking) {
        lossCount++;
        if (!topLoss || s.netProfit < topLoss.netProfit) {
          topLoss = s;
        }
      } else {
        if (!topProfit || s.netProfit > topProfit.netProfit) {
          topProfit = s;
        }
      }
      totalProfit += s.netProfit;
      totalSales += s.grossSales;
    }

    const profCount = skuMetrics.length - lossCount;
    const avgMargin = totalSales > 0 ? Math.round((totalProfit / totalSales) * 1000) / 10 : 0;

    return {
      profitableCount: profCount,
      lossMakingCount: lossCount,
      topProfitSku: topProfit,
      topLossSku: topLoss,
      catalogAvgMargin: avgMargin
    };
  }, [skuMetrics]);

  // Filter and Sort Pipeline
  const filteredAndSorted = useMemo(() => {
    return skuMetrics
      .filter((item) => {
        // Search query
        if (search) {
          const q = search.toLowerCase();
          const matchSku = item.sku.toLowerCase().includes(q);
          const matchCat = (item.category || '').toLowerCase().includes(q);
          if (!matchSku && !matchCat) return false;
        }

        // Category filter
        if (categoryFilter !== 'ALL' && item.category !== categoryFilter) {
          return false;
        }

        // Margin health filter
        if (marginFilter !== 'ALL' && item.marginHealth !== marginFilter) {
          return false;
        }

        // Catalog configuration filter
        if (catalogFilter === 'IN_CATALOG' && !item.isConfiguredInCatalog) return false;
        if (catalogFilter === 'UNCONFIGURED' && item.isConfiguredInCatalog) return false;

        // Return rate filter
        if (returnFilter === 'HIGH_RETURNS') {
          const totalUnits = item.unitsSold + item.unitsReturned;
          const rate = totalUnits > 0 ? (item.unitsReturned / totalUnits) * 100 : 0;
          if (rate <= 15) return false;
        }
        if (returnFilter === 'ZERO_RETURNS' && item.unitsReturned > 0) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const valA = a[sortField] || 0;
        const valB = b[sortField] || 0;
        return sortAsc ? valA - valB : valB - valA;
      });
  }, [skuMetrics, search, categoryFilter, marginFilter, catalogFilter, returnFilter, sortField, sortAsc]);

  // Pagination slices
  const totalPages = pageSize === 'ALL' ? 1 : Math.ceil(filteredAndSorted.length / pageSize) || 1;
  const paginatedSkus = useMemo(() => {
    if (pageSize === 'ALL') return filteredAndSorted;
    const start = (currentPage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, currentPage, pageSize]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const getMarginBadge = (health: MarginHealth, margin: number) => {
    switch (health) {
      case 'HEALTHY':
        return <span className="status-badge reconciled">Healthy ({margin}%)</span>;
      case 'MODERATE':
        return (
          <span className="status-badge" style={{ backgroundColor: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6' }}>
            Moderate ({margin}%)
          </span>
        );
      case 'THIN':
        return <span className="status-badge overpaid">Thin ({margin}%)</span>;
      case 'LOSS':
      default:
        return <span className="status-badge underpaid">Loss ({margin}%)</span>;
    }
  };

  return (
    <div className="sku-analytics-view">
      {/* Top Executive Performance Cards */}
      <div className="metrics-grid" style={{ marginBottom: 24 }}>
        <MetricCard
          label="Catalog Products"
          value={skuMetrics.length.toLocaleString('en-IN')}
          icon={Package}
          subtext={
            <span>
              <strong>{profitableCount}</strong> profitable · <strong>{lossMakingCount}</strong> loss
            </span>
          }
          onClick={() => {
            setMarginFilter('ALL');
            setCurrentPage(1);
          }}
          isActiveFilter={marginFilter === 'ALL'}
        />

        <MetricCard
          label="Profitable SKUs"
          value={profitableCount.toLocaleString('en-IN')}
          icon={TrendingUp}
          accentColor="success"
          badgeText={`${skuMetrics.length > 0 ? ((profitableCount / skuMetrics.length) * 100).toFixed(0) : 0}% of catalog`}
          badgeType="success"
          subtext={<span>Click to isolate profit-making products</span>}
          onClick={() => {
            setMarginFilter('HEALTHY');
            setCurrentPage(1);
          }}
          isActiveFilter={marginFilter === 'HEALTHY'}
        />

        <MetricCard
          label="Loss-Making SKUs"
          value={lossMakingCount.toLocaleString('en-IN')}
          icon={AlertTriangle}
          accentColor="warning"
          badgeText={lossMakingCount > 0 ? `${((lossMakingCount / skuMetrics.length) * 100).toFixed(0)}% of catalog` : 'Zero Loss'}
          badgeType={lossMakingCount > 0 ? 'danger' : 'success'}
          subtext={<span>Click to isolate loss-bleeding SKUs</span>}
          onClick={() => {
            setMarginFilter('LOSS');
            setCurrentPage(1);
          }}
          isActiveFilter={marginFilter === 'LOSS'}
        />

        <MetricCard
          label="Catalog Avg Margin"
          value={`${catalogAvgMargin}%`}
          icon={DollarSign}
          subtext={
            topProfitSku ? (
              <span>
                Top: <strong>{topProfitSku.sku}</strong> ({formatINR(topProfitSku.netProfit)})
              </span>
            ) : (
              <span>Weighted margin across all products</span>
            )
          }
        />
      </div>

      {/* Main Table Card */}
      <div className="table-card">
        {/* Multi-Filter & Search Toolbar for Large Catalogs */}
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {/* Search Input */}
            <div className="search-bar">
              <Search size={15} className="search-icon" />
              <input
                type="text"
                placeholder="Search SKU or category…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                style={{ width: 210, height: 34 }}
              />
              {search && (
                <button className="search-clear-btn" onClick={() => setSearch('')} title="Clear search">
                  <X size={11} />
                </button>
              )}
            </div>

            {/* Category Dropdown */}
            {categories.length > 0 && (
              <select
                className="select-field"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                style={{ height: 34, fontSize: 12 }}
              >
                <option value="ALL">All Categories ({categories.length})</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            {/* Catalog Configuration Status */}
            <select
              className="select-field"
              value={catalogFilter}
              onChange={(e) => {
                setCatalogFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              style={{ height: 34, fontSize: 12 }}
            >
              <option value="ALL">All Catalog Statuses</option>
              <option value="IN_CATALOG">Saved in Master Catalog</option>
              <option value="UNCONFIGURED">Unconfigured (Using Default)</option>
            </select>

            {/* Return Rate Filter */}
            <select
              className="select-field"
              value={returnFilter}
              onChange={(e) => {
                setReturnFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              style={{ height: 34, fontSize: 12 }}
            >
              <option value="ALL">All Return Rates</option>
              <option value="HIGH_RETURNS">High Returns (&gt; 15%)</option>
              <option value="ZERO_RETURNS">Zero Returns (0%)</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* Page Size Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
              <span>Show:</span>
              <select
                className="select-field"
                value={pageSize}
                onChange={(e) => {
                  const v = e.target.value === 'ALL' ? 'ALL' : parseInt(e.target.value, 10);
                  setPageSize(v);
                  setCurrentPage(1);
                }}
                style={{ height: 30, fontSize: 12, padding: '0 8px' }}
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value="ALL">All ({skuMetrics.length})</option>
              </select>
            </div>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => exportSkuAnalytics(filteredAndSorted)}
              title="Download complete SKU report in Excel"
            >
              <Download size={14} />
              <span>Export P&amp;L</span>
            </button>
          </div>
        </div>

        {/* Margin Health Filter Pills */}
        <div style={{ padding: '12px 24px 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className={`filter-tab-btn ${marginFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => {
              setMarginFilter('ALL');
              setCurrentPage(1);
            }}
          >
            All Products ({skuMetrics.length})
          </button>
          <button
            className={`filter-tab-btn ${marginFilter === 'HEALTHY' ? 'active' : ''}`}
            onClick={() => {
              setMarginFilter('HEALTHY');
              setCurrentPage(1);
            }}
          >
            Healthy (≥15%)
          </button>
          <button
            className={`filter-tab-btn ${marginFilter === 'MODERATE' ? 'active' : ''}`}
            onClick={() => {
              setMarginFilter('MODERATE');
              setCurrentPage(1);
            }}
          >
            Moderate (5-15%)
          </button>
          <button
            className={`filter-tab-btn ${marginFilter === 'THIN' ? 'active' : ''}`}
            onClick={() => {
              setMarginFilter('THIN');
              setCurrentPage(1);
            }}
          >
            Thin (0-5%)
          </button>
          <button
            className={`filter-tab-btn ${marginFilter === 'LOSS' ? 'active' : ''}`}
            onClick={() => {
              setMarginFilter('LOSS');
              setCurrentPage(1);
            }}
            style={marginFilter === 'LOSS' ? { color: 'var(--danger-text)' } : undefined}
          >
            Loss Making ({lossMakingCount})
          </button>
        </div>

        {/* Clickable SKU P&L Table */}
        <div className="table-scroll-container" style={{ marginTop: 12 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 170 }}>Seller SKU</th>
                <th style={{ width: 90 }}>Status</th>
                <th className="text-right sortable" onClick={() => toggleSort('unitsSold')} style={{ width: 70 }}>
                  Units <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th className="text-right sortable" onClick={() => toggleSort('unitsReturned')} style={{ width: 70 }}>
                  Returns <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th className="text-right sortable" onClick={() => toggleSort('grossSales')}>
                  Gross Sales <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th className="text-right sortable" onClick={() => toggleSort('totalMarketplaceFees')}>
                  Flipkart Fees <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th className="text-right sortable" onClick={() => toggleSort('landedCostPerUnit')}>
                  Landed Cost <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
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
              {paginatedSkus.length === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', padding: '36px' }}>
                    No products found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedSkus.map((item) => (
                  <tr
                    key={item.sku}
                    className={`clickable-row ${item.isLossMaking ? 'highlight-danger' : ''}`}
                    onClick={() => setSelectedSku(item)}
                    title="Click anywhere on this row to open full per-SKU P&L breakdown and order history"
                  >
                    <td className="sku-cell">
                      <div style={{ fontWeight: 600 }}>{item.sku}</div>
                      <div className="sku-sub" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>{item.category || 'General'}</span>
                        <span className="badge badge-secondary" style={{ fontSize: '0.68rem', padding: '1px 5px' }}>
                          {Math.round(item.gstRate * 100)}% GST
                        </span>
                      </div>
                    </td>
                    <td>
                      {item.isConfiguredInCatalog ? (
                        <span className="badge-tag success" style={{ fontSize: 10, padding: '2px 6px' }}>
                          In Catalog
                        </span>
                      ) : (
                        <span className="badge-tag warning" style={{ fontSize: 10, padding: '2px 6px' }}>
                          Default
                        </span>
                      )}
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

        {/* Pagination Bar */}
        {pageSize !== 'ALL' && totalPages > 1 && (
          <div className="table-pagination">
            <div>
              Showing {(currentPage - 1) * (pageSize as number) + 1} to{' '}
              {Math.min(currentPage * (pageSize as number), filteredAndSorted.length)} of {filteredAndSorted.length} products
            </div>

            <div className="pagination-controls">
              <button
                className="page-btn"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
              </button>

              {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                let pageNum = i + 1;
                if (totalPages > 5 && currentPage > 3) {
                  pageNum = currentPage - 2 + i;
                  if (pageNum > totalPages) pageNum = totalPages - (4 - i);
                }
                return (
                  <button
                    key={pageNum}
                    className={`page-btn ${currentPage === pageNum ? 'active' : ''}`}
                    onClick={() => setCurrentPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                className="page-btn"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* On-Click Per-SKU Detailed Breakdown Modal */}
      {selectedSku && (
        <SkuDetailModal
          skuMetric={selectedSku}
          orders={orders}
          onClose={() => setSelectedSku(null)}
          onUpdateCost={(sku, cost, gstRate) => {
            onUpdateCost(sku, cost, gstRate);
            // Also update local selectedSku state
            setSelectedSku((prev) =>
              prev && prev.sku === sku
                ? {
                    ...prev,
                    landedCostPerUnit: cost,
                    gstRate: gstRate !== undefined ? gstRate : prev.gstRate,
                    isConfiguredInCatalog: true
                  }
                : prev
            );
          }}
          onSelectOrder={onSelectOrder}
        />
      )}
    </div>
  );
};
