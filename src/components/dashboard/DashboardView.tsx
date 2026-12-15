import React, { useMemo } from 'react';
import {
  ReconciledOrder,
  ReconciliationSummary,
  SkuMetric
} from '../../types/settlement';
import { MetricCard } from '../common/MetricCard';
import { StatusBadge } from '../common/StatusBadge';
import { formatINR, formatPercent, formatDate } from '../../lib/formatters';
import {
  IndianRupee,
  Receipt,
  PackageOpen,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ArrowRight,
  Link2,
  RefreshCw,
  UploadCloud,
  Settings
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { NavRoute } from '../layout/Sidebar';

import { ProfitBreakupCard } from './ProfitBreakupCard';

interface DashboardViewProps {
  orders: ReconciledOrder[];
  summary: ReconciliationSummary;
  skuMetrics: SkuMetric[];
  onSelectOrder: (order: ReconciledOrder) => void;
  onNavigate: (route: NavRoute, options?: { tab?: string }) => void;
  apiEnabled?: boolean;
  isSyncingApi?: boolean;
  apiSyncError?: string | null;
  onSyncApiNow?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  orders,
  summary,
  skuMetrics,
  onSelectOrder,
  onNavigate,
  apiEnabled = false,
  isSyncingApi = false,
  apiSyncError = null,
  onSyncApiNow
}) => {
  const [profitMode, setProfitMode] = React.useState<'accounting' | 'cashflow'>('accounting');

  // Aggregate daily trend for chart
  const dailyTrendData = useMemo(() => {
    const map = new Map<string, { date: string; sales: number; payout: number; fees: number }>();
    for (const o of orders) {
      const d = o.paymentDate || o.orderDate || 'Unknown';
      const existing = map.get(d) || { date: d, sales: 0, payout: 0, fees: 0 };
      existing.sales += o.saleAmount || 0;
      existing.payout += o.bankSettlementValue || 0;
      existing.fees += Math.abs(o.marketplaceFee || 0);
      map.set(d, existing);
    }

    return Array.from(map.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14)
      .map((item) => ({
        ...item,
        formattedDate: formatDate(item.date),
        sales: Math.round(item.sales),
        payout: Math.round(item.payout),
        fees: Math.round(item.fees)
      }));
  }, [orders]);

  // Aggregate fee breakdown for donut chart
  const feeDonutData = useMemo(() => {
    let totalComm = 0;
    let totalShipping = 0;
    let totalFixed = 0;
    let totalReverse = 0;
    let totalTaxes = 0;

    for (const o of orders) {
      totalComm += Math.abs(o.commission || 0);
      totalShipping += Math.abs(o.shippingFee || 0);
      totalFixed += Math.abs(o.fixedFee || 0);
      totalReverse += Math.abs(o.reverseShippingFee || 0);
      totalTaxes += Math.abs(o.taxes || 0);
    }

    return [
      { name: 'Commission', value: Math.round(totalComm), color: '#3b82f6' },
      { name: 'Shipping Fee', value: Math.round(totalShipping), color: '#06b6d4' },
      { name: 'Fixed Fee', value: Math.round(totalFixed), color: '#8b5cf6' },
      { name: 'Reverse Shipping', value: Math.round(totalReverse), color: '#ef4444' },
      { name: 'GST & Taxes', value: Math.round(totalTaxes), color: '#f59e0b' }
    ].filter((i) => i.value > 0);
  }, [orders]);

  // Priority underpaid orders
  const recentDiscrepancies = useMemo(() => {
    return orders
      .filter((o) => o.discrepancyStatus === 'UNDERPAID')
      .slice(0, 6);
  }, [orders]);

  return (
    <div className="dashboard-view">
      {orders.length === 0 && (
        <div
          style={{
            marginBottom: 24,
            padding: 24,
            borderRadius: 'var(--radius-lg)',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--primary)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                backgroundColor: 'var(--primary-subtle)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              {apiEnabled ? <Link2 size={22} /> : <UploadCloud size={22} />}
            </div>
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                {apiEnabled
                  ? 'Live API Mode Active — No Orders Synced Yet'
                  : 'No Settlement Orders Loaded'}
              </h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {apiEnabled
                  ? 'Click Sync Live API Now to fetch your live Flipkart orders.'
                  : 'Upload a Flipkart .xlsx/.csv settlement report or enable Live API Mode in Settings.'}
              </p>
              {apiSyncError && (
                <p role="alert" style={{ fontSize: 12.5, color: 'var(--danger-text)', marginTop: 6 }}>
                  {apiSyncError}
                </p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {apiEnabled && onSyncApiNow && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={onSyncApiNow}
                disabled={isSyncingApi}
              >
                <RefreshCw size={15} />
                <span>{isSyncingApi ? 'Syncing Live API…' : 'Sync Live API Now'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('settlement')}
            >
              <UploadCloud size={15} />
              <span>Settlement Upload</span>
            </button>
            {apiEnabled && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate('settings')}
              >
                <Settings size={15} />
                <span>API Settings</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Executive Financial Summary Grid - 5 Industry-Standard KPIs */}
      <section className="metrics-grid" style={{ marginBottom: 24 }}>
        <MetricCard
          label="Total Revenue"
          value={formatINR(summary.grossSales, { compact: true })}
          icon={IndianRupee}
          subtext={
            <span>
              {summary.totalOrders.toLocaleString('en-IN')} orders · {summary.returnOrders} returns
            </span>
          }
          trend={{ text: `${summary.reconciliationRate}% Reconciled`, isPositive: true }}
          onClick={() => onNavigate('discrepancy', { tab: 'ALL' })}
        />

        <MetricCard
          label="Flipkart Fees"
          value={formatINR(Math.abs(summary.totalMarketplaceFees), { compact: true })}
          icon={Receipt}
          accentColor="warning"
          subtext={
            <span>
              {summary.grossSales > 0
                ? `${Math.round((Math.abs(summary.totalMarketplaceFees) / summary.grossSales) * 100)}% of sales`
                : '0%'}
            </span>
          }
          onClick={() => onNavigate('discrepancy')}
        />

        <MetricCard
          label="Net Tax Impact"
          value={formatINR(summary.netTaxImpact, { compact: true })}
          icon={Receipt}
          accentColor="warning"
          badgeText="GSTR-3B Due"
          badgeType="warning"
          subtext={
            <span>
              Output GST ({formatINR(summary.totalTaxOnInvoice, { compact: true })}) − ITC &amp; TCS
            </span>
          }
        />

        <MetricCard
          label="True Net Profit"
          value={formatINR(summary.netProfit, { compact: true })}
          icon={TrendingUp}
          accentColor={summary.netProfit >= 0 ? 'success' : 'danger'}
          badgeText={formatPercent(summary.profitMarginPercent)}
          badgeType={summary.netProfit >= 0 ? 'success' : 'danger'}
          subtext={
            <span>
              {summary.netProfit >= 0 ? 'Profitable after GST & fees' : 'Loss after tax & fees'}
            </span>
          }
          onClick={() => onNavigate('analytics')}
        />

        <MetricCard
          label="Discrepancy Alerts"
          value={summary.underpaidCount.toString()}
          icon={AlertTriangle}
          accentColor={summary.underpaidCount > 0 ? 'danger' : 'default'}
          badgeText={summary.underpaidCount > 0 ? `${formatINR(summary.underpaidAmount)} to claim` : 'All matched'}
          badgeType={summary.underpaidCount > 0 ? 'danger' : 'success'}
          subtext={<span>Click to claim underpayments</span>}
          onClick={() => onNavigate('discrepancy', { tab: 'UNDERPAID' })}
        />
      </section>

      {/* OMS Guru True Profit Calculation Breakup Table */}
      <ProfitBreakupCard summary={summary} />



      {/* Charts Row */}
      <section className="charts-grid">
        {/* Sales & Payout Trend */}
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <div className="chart-title">Sales &amp; Bank Settlement Trend</div>
              <div className="chart-subtitle">Daily customer paid vs actual bank payouts</div>
            </div>
            <span className="badge-tag success">
              <CheckCircle2 size={12} />
              <span>Settlement Active</span>
            </span>
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="payoutGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="formattedDate"
                  stroke="var(--text-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border-subtle)' }}
                />
                <YAxis
                  stroke="var(--text-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="custom-chart-tooltip">
                          <div className="tooltip-title">{label}</div>
                          <div className="tooltip-row">
                            <span style={{ color: '#3b82f6' }}>Customer Paid:</span>
                            <span className="tabular-nums" style={{ fontWeight: 600 }}>
                              {formatINR(payload[0]?.value as number)}
                            </span>
                          </div>
                          <div className="tooltip-row">
                            <span style={{ color: '#10b981' }}>Bank Payout:</span>
                            <span className="tabular-nums" style={{ fontWeight: 600 }}>
                              {formatINR(payload[1]?.value as number)}
                            </span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="Gross Sales"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#salesGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="payout"
                  name="Bank Settlement"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#payoutGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Fee Breakdown Donut */}
        <div
          className="chart-card"
          style={{ cursor: 'pointer' }}
          onClick={() => onNavigate('discrepancy')}
          title="Click to view all order fee deductions"
        >
          <div className="chart-card-header">
            <div>
              <div className="chart-title">Flipkart Fees Breakdown</div>
              <div className="chart-subtitle">Where marketplace deductions go</div>
            </div>
            <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
          </div>

          <div style={{ height: 180, width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={feeDonutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {feeDonutData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: number) => [formatINR(val), 'Fee Amount']}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: '8px',
                    fontSize: '12px'
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {feeDonutData.map((item) => (
              <div
                key={item.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  padding: '4px 0',
                  borderBottom: '1px solid var(--border-subtle)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      backgroundColor: item.color
                    }}
                  />
                  <span style={{ color: 'var(--text-secondary)' }}>{item.name}</span>
                </div>
                <span className="tabular-nums" style={{ fontWeight: 600 }}>
                  {formatINR(item.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Direct-Clickable Priority Discrepancy Table */}
      <div className="table-card">
        <div className="table-header-bar">
          <div className="table-title-area">
            <h2>Priority Claimable Discrepancies</h2>
            <p>Directly click any row to audit exact fee deductions and copy seller dispute text</p>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate('discrepancy', { tab: 'UNDERPAID' })}
          >
            <span>View All {summary.underpaidCount} Claims</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="table-scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 200 }}>Order &amp; Product Details</th>
                <th className="text-right">Customer Paid</th>
                <th className="text-right">Flipkart Fees</th>
                <th className="text-right">Expected</th>
                <th className="text-right">Bank Payout</th>
                <th className="text-right">Shortfall (Claim)</th>
                <th>Status</th>
                <th style={{ width: 24 }}></th>
              </tr>
            </thead>
            <tbody>
              {recentDiscrepancies.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '36px' }}>
                    <CheckCircle2 size={24} color="var(--success)" style={{ margin: '0 auto 8px' }} />
                    <div style={{ fontWeight: 600 }}>No underpayment discrepancies detected!</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      All Flipkart settlements match the expected fee schedule within ₹0.50.
                    </div>
                  </td>
                </tr>
              ) : (
                recentDiscrepancies.map((order) => (
                  <tr
                    key={order.id}
                    className="clickable-row highlight-danger"
                    onClick={() => onSelectOrder(order)}
                    title="Click to view detailed fee audit"
                  >
                    <td className="sku-cell">
                      <div className="order-cell">{order.orderId}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 12 }}>
                          {order.sku}
                        </span>
                        {order.returnType && order.returnType !== 'NA' && (
                          <span className="badge-tag warning" style={{ padding: '0 5px', fontSize: 10 }}>
                            {order.returnType}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{formatINR(order.saleAmount)}</td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--danger-text)' }}>
                      {formatINR(order.marketplaceFee)}
                    </td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                      {formatINR(order.expectedPayout)}
                    </td>
                    <td className="text-right tabular-nums">{formatINR(order.bankSettlementValue)}</td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 700, color: 'var(--danger-text)' }}>
                      {formatINR(Math.abs(order.gap))}
                    </td>
                    <td>
                      <StatusBadge status={order.discrepancyStatus} gap={order.gap} />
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
