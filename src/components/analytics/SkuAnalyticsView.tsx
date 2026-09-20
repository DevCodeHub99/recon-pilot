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
  const [profitMode, setProfitMode] = useState<'accounting' | 'cashflow'>('accounting');
  const [filterType, setFilterType] = useState<'ALL' | 'PROFITABLE' | 'LOSS_MAKING'>('ALL');
  const [sortField, setSortField] = useState<SortField>('grossSales');
  const [sortAsc, setSortAsc] = useState(false);

  const lossMakingCount = useMemo(
    () => skuMetrics.filter((s) => (profitMode === 'accounting' ? s.isAccountingLossMaking : s.isLossMaking)).length,
    [skuMetrics, profitMode]
  );
  const profitableCount = skuMetrics.length - lossMakingCount;

  const filteredAndSorted = useMemo(() => {
    return skuMetrics
      .filter((item) => {
        const matchesSearch = item.sku.toLowerCase().includes(search.toLowerCase());
        if (!matchesSearch) return false;

        const isProfitable = profitMode === 'accounting' ? !item.isAccountingLossMaking : !item.isLossMaking;

        if (filterType === 'PROFITABLE') return isProfitable;
        if (filterType === 'LOSS_MAKING') return !isProfitable;
        return true;
      })
      .sort((a, b) => {
        let valA: number;
        let valB: number;

        if (sortField === 'netProfit') {
          valA = profitMode === 'accounting' ? a.accountingNetProfit : a.netProfit;
          valB = profitMode === 'accounting' ? b.accountingNetProfit : b.netProfit;
        } else if (sortField === 'profitMargin') {
          valA = profitMode === 'accounting' ? a.accountingProfitMargin : a.profitMargin;
          valB = profitMode === 'accounting' ? b.accountingProfitMargin : b.profitMargin;
        } else {
          valA = a[sortField];
          valB = b[sortField];
        }

        return sortAsc ? valA - valB : valB - valA;
      });
  }, [skuMetrics, search, filterType, sortField, sortAsc, profitMode]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  return (
    <div className="sku-analytics-view">
      {/* Top Banner with Profit Mode Switcher */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        padding: '12px 18px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        marginBottom: '20px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '1.2rem' }}>⚖️</span>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              Profit Calculation Mode
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {profitMode === 'accounting'
                ? 'OMS Guru Standard: Deducting Output GST, crediting TCS & ITC on marketplace fees'
                : 'Simple Cashflow: Bank Settlement Payout − Landed COGS'}
            </div>
          </div>
        </div>

        <div className="btn-group" style={{ display: 'flex', gap: '4px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: '8px' }}>
          <button
            type="button"
            className={`btn btn-sm ${profitMode === 'accounting' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setProfitMode('accounting')}
            style={{ fontSize: '0.8rem', padding: '5px 12px' }}
          >
            ⚖️ True Accounting (GST/ITC)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${profitMode === 'cashflow' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setProfitMode('cashflow')}
            style={{ fontSize: '0.8rem', padding: '5px 12px' }}
          >
            💵 Cashflow (Bank - COGS)
          </button>
        </div>
      </div>

      {/* Interactive Top Summary Cards */}
      <div className="metrics-grid">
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
            <p>Click any row to adjust landed cost and simulate margin in Costing Manager</p>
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
                <th className="text-right">Total COGS</th>
                <th className="text-right">Bank Payout</th>
                <th className="text-right sortable" onClick={() => toggleSort('netProfit')}>
                  {profitMode === 'accounting' ? 'True Net Profit' : 'Cashflow Profit'} <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th className="text-right sortable" onClick={() => toggleSort('profitMargin')} style={{ width: 80 }}>
                  Margin <ArrowUpDown size={11} style={{ display: 'inline' }} />
                </th>
                <th style={{ width: 100 }}>Status</th>
                <th style={{ width: 20 }}></th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', padding: '36px' }}>
                    No products found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((item) => {
                  const isLoss = profitMode === 'accounting' ? item.isAccountingLossMaking : item.isLossMaking;
                  const displayProfit = profitMode === 'accounting' ? item.accountingNetProfit : item.netProfit;
                  const displayMargin = profitMode === 'accounting' ? item.accountingProfitMargin : item.profitMargin;

                  return (
                    <tr
                      key={item.sku}
                      className={`clickable-row ${isLoss ? 'highlight-danger' : ''}`}
                      onClick={() => onNavigateToCosting(item.sku)}
                      title="Click to manage landed costs for this SKU in Costing Manager"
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
                      <td className="text-right tabular-nums">{formatINR(item.totalCogs)}</td>
                      <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                        {formatINR(item.actualPayout)}
                      </td>
                      <td
                        className="text-right tabular-nums"
                        style={{
                          fontWeight: 700,
                          color: isLoss ? 'var(--danger-text)' : 'var(--success-text)'
                        }}
                      >
                        {formatINR(displayProfit, { showSign: true })}
                      </td>
                      <td
                        className="text-right tabular-nums"
                        style={{
                          fontWeight: 600,
                          color: isLoss ? 'var(--danger-text)' : 'var(--success-text)'
                        }}
                      >
                        {formatPercent(displayMargin)}
                      </td>
                      <td>
                        <span className={`status-badge ${isLoss ? 'underpaid' : 'reconciled'}`}>
                          {isLoss ? 'Loss Making' : 'Profitable'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <ChevronRight size={14} className="row-action-indicator" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
