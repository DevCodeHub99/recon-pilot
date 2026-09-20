import React, { useEffect, useState } from 'react';
import { ReconciledOrder } from '../../types/settlement';
import { formatINR, formatPercent, formatDate } from '../../lib/formatters';
import { StatusBadge, ReturnTypeBadge } from './StatusBadge';
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Package,
  Layers,
  Receipt,
  IndianRupee,
  ArrowRight
} from 'lucide-react';

interface OrderAuditModalProps {
  order: ReconciledOrder | null;
  onClose: () => void;
  onNavigateToCosting?: (sku: string) => void;
}

export const OrderAuditModal: React.FC<OrderAuditModalProps> = ({
  order,
  onClose,
  onNavigateToCosting
}) => {
  const [copied, setCopied] = useState(false);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!order) return null;

  const handleCopyClaimText = () => {
    const text = `Flipkart Order Reconciliation Dispute:
------------------------------------------
Order ID: ${order.orderId}
Order Item ID: ${order.orderItemId}
Seller SKU: ${order.sku}
Order Date: ${order.orderDate}
Payment NEFT: ${order.neftId || 'N/A'} (Date: ${order.paymentDate})
Delivery State: ${order.returnType || 'Delivered / No Return'}

Financial Breakdown:
• Customer Paid: ₹${order.saleAmount.toFixed(2)}
• Commission Fee Charged: ₹${Math.abs(order.commission || 0).toFixed(2)}
• Shipping Fee Charged: ₹${Math.abs(order.shippingFee || 0).toFixed(2)}
• Fixed Fee Charged: ₹${Math.abs(order.fixedFee || 0).toFixed(2)}
${order.reverseShippingFee ? `• Reverse Shipping Charged: ₹${Math.abs(order.reverseShippingFee).toFixed(2)}\n` : ''}${order.refund ? `• Refund Debited: ₹${order.refund.toFixed(2)}\n` : ''}
Expected Net Payout: ₹${order.expectedPayout.toFixed(2)}
Actual Bank Settlement Received: ₹${order.bankSettlementValue.toFixed(2)}
Shortfall Claim Amount: ₹${Math.abs(order.gap).toFixed(2)}

Dispute Reason: ${order.claimReason || 'Underpaid settlement difference exceeding Flipkart rate card'}
Remarks: Please verify and credit the shortfall of ₹${Math.abs(order.gap).toFixed(2)} to our registered bank account.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Audit Order Settlement</h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Deterministic breakdown behind payout, fees, and net profit
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Order Overview Chips */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: 12,
              marginBottom: 20,
              padding: 14,
              backgroundColor: 'var(--bg-subtle)',
              borderRadius: 'var(--radius-md)'
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Order ID
              </div>
              <div style={{ fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                {order.orderId}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Order Item ID
              </div>
              <div style={{ fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                {order.orderItemId}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Seller SKU
              </div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {order.sku}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Delivery State
              </div>
              <div>
                <ReturnTypeBadge returnType={order.returnType} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Order Date
              </div>
              <div style={{ fontWeight: 500 }}>{formatDate(order.orderDate)}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Settlement NEFT
              </div>
              <div style={{ fontWeight: 500, fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                {order.neftId || 'N/A'}
              </div>
            </div>
          </div>

          {/* Claim Alert if Underpaid */}
          {order.discrepancyStatus === 'UNDERPAID' && (
            <div
              style={{
                backgroundColor: 'var(--danger-subtle)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 18px',
                marginBottom: 20,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12
              }}
            >
              <AlertTriangle size={20} color="var(--danger-text)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, color: 'var(--danger-text)', fontSize: 13.5 }}>
                  Flipkart Underpaid: {formatINR(Math.abs(order.gap))}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.5 }}>
                  {order.claimReason}
                </div>
              </div>
              <button
                className="btn btn-danger btn-sm"
                onClick={handleCopyClaimText}
                style={{ flexShrink: 0 }}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy Claim'}</span>
              </button>
            </div>
          )}

          {/* Financial Waterfall Steps */}
          <h4 style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
            1. Payout Reconciliation Waterfall
          </h4>

          <div className="breakdown-list">
            <div className="breakdown-row">
              <span style={{ fontWeight: 500 }}>Customer Paid (Gross Sale Amount)</span>
              <span className="tabular-nums" style={{ fontWeight: 600 }}>
                {formatINR(order.saleAmount)}
              </span>
            </div>

            <div className="breakdown-row">
              <span>Less: Flipkart Commission Fee</span>
              <span className="tabular-nums" style={{ color: 'var(--danger-text)' }}>
                -{formatINR(Math.abs(order.commission))}
              </span>
            </div>

            <div className="breakdown-row">
              <span>Less: Forward Shipping Fee</span>
              <span className="tabular-nums" style={{ color: 'var(--danger-text)' }}>
                -{formatINR(Math.abs(order.shippingFee))}
              </span>
            </div>

            <div className="breakdown-row">
              <span>Less: Fixed Fee</span>
              <span className="tabular-nums" style={{ color: 'var(--danger-text)' }}>
                -{formatINR(Math.abs(order.fixedFee))}
              </span>
            </div>

            {order.reverseShippingFee !== 0 && (
              <div className="breakdown-row" style={{ backgroundColor: 'rgba(239, 68, 68, 0.08)' }}>
                <span style={{ color: 'var(--danger-text)' }}>Less: Reverse Shipping Fee (Return Debit)</span>
                <span className="tabular-nums" style={{ color: 'var(--danger-text)', fontWeight: 600 }}>
                  -{formatINR(Math.abs(order.reverseShippingFee))}
                </span>
              </div>
            )}

            {order.refund < 0 && (
              <div className="breakdown-row" style={{ backgroundColor: 'rgba(239, 68, 68, 0.08)' }}>
                <span style={{ color: 'var(--danger-text)' }}>Less: Refund Debited to Buyer</span>
                <span className="tabular-nums" style={{ color: 'var(--danger-text)', fontWeight: 600 }}>
                  {formatINR(order.refund)}
                </span>
              </div>
            )}

            <div className="breakdown-row total">
              <span>= Expected Net Payout (Standard Terms)</span>
              <span className="tabular-nums">{formatINR(order.expectedPayout)}</span>
            </div>

            <div className="breakdown-row" style={{ marginTop: 8, border: '1px solid var(--border-subtle)' }}>
              <span style={{ fontWeight: 600 }}>Actual Bank Settlement Received</span>
              <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                {formatINR(order.bankSettlementValue)}
              </span>
            </div>

            <div className="breakdown-row" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <span>Payout Difference (Actual − Expected)</span>
              <span className="tabular-nums" style={{ fontWeight: 700 }}>
                <StatusBadge status={order.discrepancyStatus} gap={order.gap} />
              </span>
            </div>
          </div>

          <h4 style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginTop: 24 }}>
            2. OMS True Profit &amp; GST Accounting Waterfall
          </h4>

          <div className="breakdown-list">
            <div className="breakdown-row">
              <span style={{ fontWeight: 500 }}>Actual Bank Settlement Received</span>
              <span className="tabular-nums" style={{ fontWeight: 600 }}>
                {formatINR(order.bankSettlementValue)}
              </span>
            </div>

            <div className="breakdown-row">
              <span>
                Less: Product Landed Cost (COGS) [{order.quantity} unit @ {formatINR(order.landedCost)}]
              </span>
              <span className="tabular-nums" style={{ color: 'var(--danger-text)' }}>
                -{formatINR(order.cogs)}
              </span>
            </div>

            <div className="breakdown-row">
              <span>
                Less: Output GST on Invoice ({Math.round(order.gstRate * 100)}% Slab)
                <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)' }}>
                  Tax collected from customer — must be remitted in GSTR-3B
                </span>
              </span>
              <span className="tabular-nums" style={{ color: 'var(--danger-text)' }}>
                -{formatINR(order.taxOnInvoice)}
              </span>
            </div>

            <div className="breakdown-row">
              <span>
                Add: TCS Withheld at Source (1% GST Credit)
                <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)' }}>
                  Credited back via GST Electronic Cash Ledger (offsets tax payable)
                </span>
              </span>
              <span className="tabular-nums" style={{ color: 'var(--success-text)', fontWeight: 500 }}>
                +{formatINR(order.tcsCredit)}
              </span>
            </div>

            <div className="breakdown-row">
              <span>
                Add: Tax on Channel Fees (Input Tax Credit / ITC)
                <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)' }}>
                  18% GST charged on Flipkart fees — 100% claimable in GSTR-2B
                </span>
              </span>
              <span className="tabular-nums" style={{ color: 'var(--success-text)', fontWeight: 500 }}>
                +{formatINR(order.taxOnChannelFee)}
              </span>
            </div>

            <div
              className="breakdown-row total"
              style={{
                backgroundColor: order.isAccountingLossMaking ? 'var(--danger-subtle)' : 'var(--success-subtle)',
                color: order.isAccountingLossMaking ? 'var(--danger-text)' : 'var(--success-text)',
                borderColor: order.isAccountingLossMaking ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.4)'
              }}
            >
              <div>
                <span style={{ fontWeight: 700 }}>
                  = True Accounting Net Profit ({formatPercent(order.accountingProfitMarginPercent)} margin)
                </span>
                <span style={{ display: 'block', fontSize: 11, opacity: 0.85, fontWeight: 400 }}>
                  Settlement − COGS − Output GST + TCS + ITC on Fees
                </span>
              </div>
              <span className="tabular-nums" style={{ fontSize: 16 }}>
                {formatINR(order.accountingNetProfit, { showSign: true })}
              </span>
            </div>

            <div className="breakdown-row" style={{ backgroundColor: 'var(--bg-subtle)', fontSize: 12 }}>
              <span style={{ color: 'var(--text-muted)' }}>Simple Cashflow Profit (Bank Settlement − Landed COGS):</span>
              <span className="tabular-nums" style={{ fontWeight: 600, color: order.isLossMaking ? 'var(--danger-text)' : 'var(--text-primary)' }}>
                {formatINR(order.netProfit, { showSign: true })} ({formatPercent(order.profitMarginPercent)})
              </span>
            </div>
          </div>

        </div>

        <div className="modal-footer">
          {onNavigateToCosting && (
            <button
              className="btn btn-secondary"
              onClick={() => {
                onClose();
                onNavigateToCosting(order.sku);
              }}
              style={{ marginRight: 'auto' }}
            >
              <Package size={14} />
              <span>Edit Landed Cost for {order.sku}</span>
            </button>
          )}

          {order.discrepancyStatus === 'UNDERPAID' && (
            <button className="btn btn-primary" onClick={handleCopyClaimText}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Claim Details Copied!' : 'Copy Support Claim Details'}</span>
            </button>
          )}

          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
