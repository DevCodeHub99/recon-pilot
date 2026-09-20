import React, { useState, useMemo } from 'react';
import { SkuMetric, ReconciledOrder, MarginHealth } from '../../types/settlement';
import { formatINR, formatPercent, formatDate } from '../../lib/formatters';
import { StatusBadge, ReturnTypeBadge } from '../common/StatusBadge';
import {
  X,
  Package,
  TrendingUp,
  AlertTriangle,
  Check,
  Percent,
  Layers,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  DollarSign,
  Receipt,
  Scale
} from 'lucide-react';

const GST_SLABS = [
  { value: 0, label: '0% (Exempt)' },
  { value: 0.05, label: '5%' },
  { value: 0.12, label: '12%' },
  { value: 0.18, label: '18% (Standard)' },
  { value: 0.28, label: '28%' }
];

interface SkuDetailModalProps {
  skuMetric: SkuMetric;
  orders: ReconciledOrder[];
  onClose: () => void;
  onUpdateCost: (sku: string, cost: number, gstRate?: number) => void;
  onSelectOrder: (order: ReconciledOrder) => void;
}

export const SkuDetailModal: React.FC<SkuDetailModalProps> = ({
  skuMetric,
  orders,
  onClose,
  onUpdateCost,
  onSelectOrder
}) => {
  // In-place cost & GST editing
  const [costInput, setCostInput] = useState<string>(skuMetric.landedCostPerUnit.toString());
  const [gstInput, setGstInput] = useState<number>(skuMetric.gstRate);
  const [isSaved, setIsSaved] = useState(false);

  // Pagination for order history
  const [orderPage, setOrderPage] = useState(1);
  const pageSize = 10;

  // Filter orders for this specific SKU
  const skuOrders = useMemo(() => {
    return orders.filter((o) => o.sku.toLowerCase() === skuMetric.sku.toLowerCase());
  }, [orders, skuMetric.sku]);

  const totalPages = Math.ceil(skuOrders.length / pageSize) || 1;
  const paginatedOrders = useMemo(() => {
    const start = (orderPage - 1) * pageSize;
    return skuOrders.slice(start, start + pageSize);
  }, [skuOrders, orderPage]);

  // Dynamic live recalculations based on current in-modal inputs
  const currentCost = parseFloat(costInput) >= 0 ? parseFloat(costInput) : skuMetric.landedCostPerUnit;
  const currentGst = gstInput !== undefined ? gstInput : skuMetric.gstRate;

  const simulatedCogs = (skuMetric.unitsSold || 1) * currentCost;
  const simulatedTaxOnInvoice = skuMetric.grossSales > 0
    ? skuMetric.grossSales - (skuMetric.grossSales / (1 + currentGst))
    : 0;
  const simulatedTcs = skuMetric.tcsCredit || 0;
  const simulatedItc = skuMetric.taxOnChannelFee || 0;

  // True Net Profit Formula
  const simulatedNetProfit = Math.round(
    (skuMetric.actualPayout - simulatedCogs - simulatedTaxOnInvoice + simulatedTcs + simulatedItc) * 100
  ) / 100;

  const simulatedMarginPercent = skuMetric.grossSales > 0
    ? Math.round((simulatedNetProfit / skuMetric.grossSales) * 1000) / 10
    : 0;

  const simulatedProfitPerUnit = skuMetric.unitsSold > 0
    ? Math.round((simulatedNetProfit / skuMetric.unitsSold) * 100) / 100
    : 0;

  const isLoss = simulatedNetProfit < 0;

  const handleSaveCost = () => {
    const parsed = parseFloat(costInput);
    if (isNaN(parsed) || parsed < 0) {
      alert('Please enter a valid positive landed cost.');
      return;
    }
    onUpdateCost(skuMetric.sku, parsed, gstInput);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  // Return rate calculation
  const totalUnitsHandled = skuMetric.unitsSold + skuMetric.unitsReturned;
  const returnRatePercent = totalUnitsHandled > 0
    ? Math.round((skuMetric.unitsReturned / totalUnitsHandled) * 1000) / 10
    : 0;

  // Average Selling Price (ASP)
  const asp = skuMetric.unitsSold > 0
    ? Math.round((skuMetric.grossSales / skuMetric.unitsSold) * 100) / 100
    : 0;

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
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 940, maxHeight: '92vh', overflowY: 'auto' }}
      >
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--primary-subtle)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Package size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>{skuMetric.sku}</h3>
                {getMarginBadge(skuMetric.marginHealth, skuMetric.profitMargin)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                Category: <strong>{skuMetric.category || 'General'}</strong> · GST Slab: <strong>{Math.round(currentGst * 100)}%</strong> · Catalog Status: <strong>{skuMetric.isConfiguredInCatalog ? 'Configured in Master Catalog' : 'Using Default Cost'}</strong>
              </div>
            </div>
          </div>

          <button className="modal-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: '24px' }}>
          {/* Executive Unit Economics Cards */}
          <div className="metrics-grid" style={{ marginBottom: 24 }}>
            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '16px'
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                Units &amp; Return Rate
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>
                {skuMetric.unitsSold.toLocaleString('en-IN')}{' '}
                <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text-muted)' }}>delivered</span>
              </div>
              <div style={{ fontSize: 12, marginTop: 4, color: returnRatePercent > 10 ? 'var(--danger-text)' : 'var(--text-secondary)' }}>
                {skuMetric.unitsReturned} returns ({returnRatePercent}% return rate)
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '16px'
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                ASP vs Landed Cost
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>
                {formatINR(asp)}
              </div>
              <div style={{ fontSize: 12, marginTop: 4, color: 'var(--text-secondary)' }}>
                Landed Cost: <strong>₹{currentCost.toFixed(2)}</strong> / unit
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '16px'
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                True Net Profit
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  marginTop: 4,
                  color: isLoss ? 'var(--danger-text)' : 'var(--success-text)'
                }}
              >
                {formatINR(simulatedNetProfit, { showSign: true })}
              </div>
              <div style={{ fontSize: 12, marginTop: 4, color: 'var(--text-secondary)' }}>
                {formatINR(simulatedProfitPerUnit, { showSign: true })} / unit ({formatPercent(simulatedMarginPercent)})
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '16px'
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                Total Flipkart Fees
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4, color: 'var(--danger-text)' }}>
                -{formatINR(Math.abs(skuMetric.totalMarketplaceFees))}
              </div>
              <div style={{ fontSize: 12, marginTop: 4, color: 'var(--text-secondary)' }}>
                Bank Payout: <strong>{formatINR(skuMetric.actualPayout)}</strong>
              </div>
            </div>
          </div>

          {/* In-Place Cost & GST Slab Manager */}
          <div
            style={{
              backgroundColor: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: '20px 24px',
              marginBottom: 24
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
              <div>
                <h4 style={{ fontSize: 14, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Scale size={16} color="var(--primary)" />
                  <span>In-Place SKU Cost &amp; Tax Configuration</span>
                </h4>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '4px 0 0' }}>
                  Update landed cost or GST slab for this SKU. Updates automatically persist to your Master Catalog and recalculate all metrics.
                </p>
              </div>

              {isSaved && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--success-text)', fontSize: 13, fontWeight: 600 }}>
                  <Check size={16} />
                  <span>Saved to Master Catalog!</span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
                  Landed Cost (₹):
                </label>
                <input
                  type="number"
                  step="0.5"
                  className="input-field input-currency"
                  value={costInput}
                  onChange={(e) => setCostInput(e.target.value)}
                  style={{ width: 90, height: 32 }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
                  GST Slab:
                </label>
                <select
                  className="select-field"
                  value={gstInput}
                  onChange={(e) => setGstInput(parseFloat(e.target.value))}
                  style={{ height: 32, fontSize: 12 }}
                >
                  {GST_SLABS.map((slab) => (
                    <option key={slab.value} value={slab.value}>
                      {slab.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveCost}
                style={{ height: 32, padding: '0 16px', fontSize: 12 }}
              >
                Save Changes
              </button>
            </div>
          </div>

          {/* Full Financial & Tax Waterfall Table */}
          <div style={{ marginBottom: 24 }}>
            <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
              True Profit &amp; Tax Deduction Waterfall
            </h4>
            <div className="table-scroll-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Line Item / Component</th>
                    <th>Rate / Basis</th>
                    <th className="text-right">Total Amount (₹)</th>
                    <th className="text-right">Impact</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 600 }}>Gross Product Sales</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>Customer Invoiced Value</td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>{formatINR(skuMetric.grossSales)}</td>
                    <td className="text-right" style={{ color: 'var(--success-text)', fontWeight: 600 }}>+ Revenue</td>
                  </tr>
                  <tr>
                    <td>Flipkart Marketplace Commission</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>Platform Referral Fee</td>
                    <td className="text-right tabular-nums">{formatINR(skuMetric.commission)}</td>
                    <td className="text-right" style={{ color: 'var(--danger-text)' }}>- Deduction</td>
                  </tr>
                  <tr>
                    <td>Flipkart Fixed &amp; Collection Fee</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>Per-order closing fee</td>
                    <td className="text-right tabular-nums">{formatINR(skuMetric.fixedFee)}</td>
                    <td className="text-right" style={{ color: 'var(--danger-text)' }}>- Deduction</td>
                  </tr>
                  <tr>
                    <td>Shipping &amp; Reverse Shipping</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>Logistics &amp; RTO charges</td>
                    <td className="text-right tabular-nums">{formatINR(skuMetric.shippingFee + skuMetric.reverseShippingFee)}</td>
                    <td className="text-right" style={{ color: 'var(--danger-text)' }}>- Deduction</td>
                  </tr>
                  <tr style={{ backgroundColor: 'var(--bg-subtle)', fontWeight: 600 }}>
                    <td>= Flipkart Bank Settlement Received</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>Net Deposited to Bank</td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 700 }}>{formatINR(skuMetric.actualPayout)}</td>
                    <td className="text-right" style={{ color: 'var(--info)', fontWeight: 600 }}>Bank Cashflow</td>
                  </tr>
                  <tr>
                    <td>Product Landed COGS</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{skuMetric.unitsSold} units × ₹{currentCost.toFixed(2)}</td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--danger-text)' }}>-{formatINR(simulatedCogs)}</td>
                    <td className="text-right" style={{ color: 'var(--danger-text)' }}>- Operating Cost</td>
                  </tr>
                  <tr>
                    <td>Output GST Liability (Tax on Invoice)</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{(currentGst * 100).toFixed(0)}% slab (GSTR-3B)</td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--danger-text)' }}>-{formatINR(simulatedTaxOnInvoice)}</td>
                    <td className="text-right" style={{ color: 'var(--danger-text)' }}>- Tax Due</td>
                  </tr>
                  <tr>
                    <td>TCS Credit (Tax Withheld at Source)</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>1% GST Cash Ledger Credit</td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--success-text)' }}>+{formatINR(simulatedTcs)}</td>
                    <td className="text-right" style={{ color: 'var(--success-text)' }}>+ Tax Credit</td>
                  </tr>
                  <tr>
                    <td>ITC on Channel Fees (Tax on MP Fees)</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>18% GST on Flipkart Fees (GSTR-2B)</td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--success-text)' }}>+{formatINR(simulatedItc)}</td>
                    <td className="text-right" style={{ color: 'var(--success-text)' }}>+ Tax Credit</td>
                  </tr>
                  <tr
                    style={{
                      backgroundColor: isLoss ? 'var(--danger-subtle)' : 'var(--success-subtle)',
                      fontWeight: 700,
                      fontSize: 14
                    }}
                  >
                    <td>= True Net Profit</td>
                    <td style={{ fontSize: 12, fontWeight: 500 }}>
                      Settlement − COGS − Output GST + TCS + ITC
                    </td>
                    <td
                      className="text-right tabular-nums"
                      style={{
                        color: isLoss ? 'var(--danger-text)' : 'var(--success-text)',
                        fontSize: 15
                      }}
                    >
                      {formatINR(simulatedNetProfit, { showSign: true })}
                    </td>
                    <td
                      className="text-right"
                      style={{
                        color: isLoss ? 'var(--danger-text)' : 'var(--success-text)'
                      }}
                    >
                      {formatPercent(simulatedMarginPercent)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* SKU Order History */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>
                Transaction History for this SKU ({skuOrders.length} orders)
              </h4>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Click any order to view full fee audit
              </span>
            </div>

            <div className="table-scroll-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Date</th>
                    <th>Return Type</th>
                    <th className="text-right">Customer Paid</th>
                    <th className="text-right">MP Fees</th>
                    <th className="text-right">Bank Payout</th>
                    <th className="text-right">True Net Profit</th>
                    <th style={{ width: 30 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '24px' }}>
                        No orders recorded for this SKU.
                      </td>
                    </tr>
                  ) : (
                    paginatedOrders.map((order) => (
                      <tr
                        key={order.id}
                        className="clickable-row"
                        onClick={() => {
                          onClose();
                          onSelectOrder(order);
                        }}
                      >
                        <td style={{ fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                          {order.orderId}
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {formatDate(order.orderDate)}
                        </td>
                        <td>
                          {order.returnType && order.returnType !== 'NA' ? (
                            <ReturnTypeBadge returnType={order.returnType} />
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Delivered</span>
                          )}
                        </td>
                        <td className="text-right tabular-nums">{formatINR(order.saleAmount)}</td>
                        <td className="text-right tabular-nums" style={{ color: 'var(--danger-text)' }}>
                          -{formatINR(Math.abs(order.marketplaceFee))}
                        </td>
                        <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                          {formatINR(order.bankSettlementValue)}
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
                        <td style={{ textAlign: 'center' }}>
                          <ExternalLink size={13} style={{ color: 'var(--text-muted)' }} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination for Order History */}
            {totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 12,
                  fontSize: 12,
                  color: 'var(--text-muted)'
                }}
              >
                <div>
                  Showing {(orderPage - 1) * pageSize + 1} to{' '}
                  {Math.min(orderPage * pageSize, skuOrders.length)} of {skuOrders.length} orders
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={orderPage <= 1}
                    onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                    style={{ padding: '2px 8px' }}
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <span style={{ alignSelf: 'center', fontWeight: 600 }}>
                    {orderPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={orderPage >= totalPages}
                    onClick={() => setOrderPage((p) => Math.min(totalPages, p + 1))}
                    style={{ padding: '2px 8px' }}
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose} style={{ marginLeft: 'auto' }}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
