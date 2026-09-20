import React, { useState, useMemo, useEffect } from 'react';
import { ReconciledOrder, ReconciliationSummary, DisputeClaimStatus } from '../../types/settlement';
import { formatINR, formatDate } from '../../lib/formatters';
import { StatusBadge, ReturnTypeBadge } from '../common/StatusBadge';
import { MetricCard } from '../common/MetricCard';
import { exportClaimSheet, exportReconciledOrders } from '../../lib/exportClaims';
import {
  Search,
  Download,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileCheck,
  DollarSign,
  X,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  ShieldAlert
} from 'lucide-react';

interface DiscrepancyReportViewProps {
  orders: ReconciledOrder[];
  summary: ReconciliationSummary;
  onSelectOrder: (order: ReconciledOrder) => void;
  initialTab?: string;
  onUpdateDisputeStatus?: (orderId: string, status: DisputeClaimStatus) => void;
}

type TabType = 'ALL' | 'UNDERPAID' | 'OVERPAID' | 'LOSS_MAKING' | 'RECONCILED';

export const DiscrepancyReportView: React.FC<DiscrepancyReportViewProps> = ({
  orders,
  summary,
  onSelectOrder,
  initialTab,
  onUpdateDisputeStatus
}) => {
  const [activeTab, setActiveTab] = useState<TabType>(
    (initialTab as TabType) || 'ALL'
  );
  const [search, setSearch] = useState('');
  const [returnFilter, setReturnFilter] = useState('ALL');
  const [claimFilter, setClaimFilter] = useState<'ALL' | DisputeClaimStatus>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 25;

  useEffect(() => {
    if (initialTab && ['ALL', 'UNDERPAID', 'OVERPAID', 'LOSS_MAKING', 'RECONCILED'].includes(initialTab)) {
      setActiveTab(initialTab as TabType);
    }
  }, [initialTab]);

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      // Tab filter
      if (activeTab === 'UNDERPAID' && o.discrepancyStatus !== 'UNDERPAID') return false;
      if (activeTab === 'OVERPAID' && o.discrepancyStatus !== 'OVERPAID') return false;
      if (activeTab === 'LOSS_MAKING' && !o.isLossMaking) return false;
      if (activeTab === 'RECONCILED' && o.discrepancyStatus !== 'RECONCILED') return false;

      // Return filter
      if (returnFilter !== 'ALL') {
        if (returnFilter === 'DELIVERED' && o.returnType !== 'NA' && o.returnType !== '') return false;
        if (returnFilter === 'CUSTOMER_RETURN' && o.returnType !== 'Customer Return') return false;
        if (returnFilter === 'LOGISTICS_RETURN' && o.returnType !== 'Logistics Return') return false;
      }

      // Dispute Claim Filter
      if (claimFilter !== 'ALL') {
        const status = o.disputeStatus || 'NEW';
        if (status !== claimFilter) return false;
      }

      // Search query
      if (search) {
        const q = search.toLowerCase();
        const matchId = o.orderId.toLowerCase().includes(q);
        const matchSku = o.sku.toLowerCase().includes(q);
        const matchNeft = (o.neftId || '').toLowerCase().includes(q);
        if (!matchId && !matchSku && !matchNeft) return false;
      }

      return true;
    });
  }, [orders, activeTab, returnFilter, claimFilter, search]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize) || 1;
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage]);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  return (
    <div className="discrepancy-report-view">
      {/* Interactive Filter Cards Row - Click any card to filter */}
      <div className="metrics-grid">
        <MetricCard
          label="Total Reconciled"
          value={summary.totalOrders.toLocaleString('en-IN')}
          icon={FileCheck}
          subtext={<span>{summary.reconciliationRate}% matched standard schedule</span>}
          onClick={() => handleTabChange('ALL')}
          isActiveFilter={activeTab === 'ALL'}
        />

        <MetricCard
          label="Under-Paid by Flipkart"
          value={formatINR(summary.underpaidAmount)}
          icon={AlertTriangle}
          accentColor="danger"
          badgeText={`${summary.underpaidCount} claims`}
          badgeType="danger"
          subtext={<span>Click to filter claimable orders</span>}
          onClick={() => handleTabChange('UNDERPAID')}
          isActiveFilter={activeTab === 'UNDERPAID'}
        />

        <MetricCard
          label="Over-Paid to You"
          value={formatINR(summary.overpaidAmount)}
          icon={DollarSign}
          accentColor="info"
          badgeText={`${summary.overpaidCount} orders`}
          badgeType="info"
          subtext={<span>Click to filter excess payouts</span>}
          onClick={() => handleTabChange('OVERPAID')}
          isActiveFilter={activeTab === 'OVERPAID'}
        />

        <MetricCard
          label="Loss-Making Orders"
          value={summary.lossMakingOrdersCount.toString()}
          icon={AlertTriangle}
          accentColor="warning"
          badgeText={formatINR(summary.lossMakingAmount)}
          badgeType="warning"
          subtext={<span>Click to filter negative net profit</span>}
          onClick={() => handleTabChange('LOSS_MAKING')}
          isActiveFilter={activeTab === 'LOSS_MAKING'}
        />
      </div>

      {/* Main Reconciliation Orders Table Card */}
      <div className="table-card">
        <div className="table-header-bar">
          <div className="table-title-area">
            <h2>Reconciled Transactions Ledger</h2>
            <p>
              Expected Payout = Customer Paid − Commission − Shipping − Fixed Fee. Directly click any row to audit.
            </p>
          </div>

          <div className="table-controls">
            <div className="search-bar">
              <Search size={15} className="search-icon" />
              <input
                type="text"
                placeholder="Search Order ID, SKU, NEFT…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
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

            <select
              className="input-field"
              value={returnFilter}
              onChange={(e) => {
                setReturnFilter(e.target.value);
                setCurrentPage(1);
              }}
              style={{ height: 34, fontSize: 12 }}
            >
              <option value="ALL">All Delivery States</option>
              <option value="DELIVERED">Delivered Only</option>
              <option value="CUSTOMER_RETURN">Customer Returns</option>
              <option value="LOGISTICS_RETURN">Logistics Returns (RTO)</option>
            </select>

            <select
              className="input-field"
              value={claimFilter}
              onChange={(e) => {
                setClaimFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              style={{ height: 34, fontSize: 12 }}
            >
              <option value="ALL">All SPF Claim States</option>
              <option value="NEW">New (Unclaimed)</option>
              <option value="CLAIM_RAISED">Ticket Raised</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="RESOLVED">Settled / Closed</option>
            </select>

            <button
              className="btn btn-primary btn-sm"
              onClick={() => exportClaimSheet(orders)}
              title="Download Claim-Ready Sheet for Flipkart Seller Support dispute tickets"
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <FileSpreadsheet size={14} />
              <span>Export Flipkart SPF Claims</span>
            </button>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => exportReconciledOrders(filteredOrders)}
              title="Export filtered transactions to Excel"
            >
              <Download size={14} />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Quick Filter Tabs with Counts */}
        <div style={{ padding: '12px 24px 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className={`filter-tab-btn ${activeTab === 'ALL' ? 'active' : ''}`}
            onClick={() => handleTabChange('ALL')}
          >
            All Orders ({summary.totalOrders})
          </button>
          <button
            className={`filter-tab-btn ${activeTab === 'UNDERPAID' ? 'active' : ''}`}
            onClick={() => handleTabChange('UNDERPAID')}
            style={activeTab === 'UNDERPAID' ? { color: 'var(--danger-text)' } : undefined}
          >
            Payment Discrepancies ({summary.underpaidCount})
          </button>
          <button
            className={`filter-tab-btn ${activeTab === 'LOSS_MAKING' ? 'active' : ''}`}
            onClick={() => handleTabChange('LOSS_MAKING')}
          >
            Loss-Making ({summary.lossMakingOrdersCount})
          </button>
          <button
            className={`filter-tab-btn ${activeTab === 'OVERPAID' ? 'active' : ''}`}
            onClick={() => handleTabChange('OVERPAID')}
          >
            Overpaid ({summary.overpaidCount})
          </button>
          <button
            className={`filter-tab-btn ${activeTab === 'RECONCILED' ? 'active' : ''}`}
            onClick={() => handleTabChange('RECONCILED')}
          >
            Reconciled ({summary.reconciledCount})
          </button>
        </div>

        {/* Orders Table with full clickable rows */}
        <div className="table-scroll-container" style={{ marginTop: 12 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 220 }}>Order &amp; Product Details</th>
                <th className="text-right" style={{ width: 100 }}>Customer Paid</th>
                <th className="text-right" style={{ width: 90 }}>Flipkart Fees</th>
                <th className="text-right" style={{ width: 95 }}>Expected</th>
                <th className="text-right" style={{ width: 100 }}>Bank Payout</th>
                <th className="text-right" style={{ width: 95 }}>Shortfall Gap</th>
                <th className="text-right" style={{ width: 95 }}>Net Profit</th>
                <th style={{ minWidth: 110 }}>Status</th>
                <th style={{ width: 125 }}>SPF Claim</th>
                <th style={{ width: 20 }}></th>
              </tr>
            </thead>
            <tbody>
              {paginatedOrders.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '36px' }}>
                    No orders matched the current filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((order) => {
                  const isUnderpaid = order.discrepancyStatus === 'UNDERPAID';
                  return (
                    <tr
                      key={order.id}
                      className={`clickable-row ${isUnderpaid ? 'highlight-danger' : ''}`}
                      onClick={() => onSelectOrder(order)}
                      title="Click anywhere on this row to audit full fee calculations"
                    >
                      <td className="sku-cell">
                        <div className="order-cell">{order.orderId}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 12 }}>
                            {order.sku}
                          </span>
                          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>·</span>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {formatDate(order.orderDate)}
                          </span>
                          {order.returnType && order.returnType !== 'NA' && (
                            <ReturnTypeBadge returnType={order.returnType} />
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
                      <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                        {formatINR(order.bankSettlementValue)}
                      </td>
                      <td
                        className="text-right tabular-nums"
                        style={{
                          fontWeight: 700,
                          color:
                            order.gap < -0.50
                              ? 'var(--danger-text)'
                              : order.gap > 0.50
                              ? 'var(--info)'
                              : 'var(--success-text)'
                        }}
                      >
                        {formatINR(order.gap, { showSign: true })}
                      </td>
                      <td
                        className="text-right tabular-nums"
                        style={{
                          fontWeight: 700,
                          color: order.isLossMaking ? 'var(--danger-text)' : 'var(--success-text)'
                        }}
                      >
                        {formatINR(order.netProfit, { showSign: true })}
                      </td>
                      <td>
                        <StatusBadge status={order.discrepancyStatus} gap={order.gap} />
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <select
                          className="select-field"
                          value={order.disputeStatus || 'NEW'}
                          onChange={(e) => {
                            e.stopPropagation();
                            onUpdateDisputeStatus?.(order.orderId, e.target.value as DisputeClaimStatus);
                          }}
                          style={{
                            height: 26,
                            fontSize: 11,
                            padding: '0 6px',
                            width: '100%',
                            borderColor:
                              order.disputeStatus === 'CLAIM_RAISED'
                                ? 'var(--info)'
                                : order.disputeStatus === 'RESOLVED'
                                ? 'var(--success)'
                                : undefined
                          }}
                        >
                          <option value="NEW">New</option>
                          <option value="CLAIM_RAISED">Ticket Raised</option>
                          <option value="UNDER_REVIEW">Under Review</option>
                          <option value="RESOLVED">Settled</option>
                        </select>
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

        {/* Pagination Bar */}
        <div className="table-pagination">
          <div>
            Showing {(currentPage - 1) * pageSize + 1} to{' '}
            {Math.min(currentPage * pageSize, filteredOrders.length)} of {filteredOrders.length} orders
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
                  className={`page-btn ${pageNum === currentPage ? 'active' : ''}`}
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
      </div>
    </div>
  );
};
