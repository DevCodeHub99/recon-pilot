import React, { useState } from 'react';
import { ReconciliationSummary } from '../../types/settlement';
import { formatINR } from '../../lib/formatters';

interface ProfitBreakupCardProps {
  summary: ReconciliationSummary;
}

export const ProfitBreakupCard: React.FC<ProfitBreakupCardProps> = ({ summary }) => {
  const [showGlossary, setShowGlossary] = useState(false);

  const totalSettlement = summary.settledSettlementAmount + summary.expectedSettlementAmount;
  const totalCogs = summary.settledCogs + summary.expectedCogs;
  const totalCogsUnits = summary.settledCogsUnits + summary.expectedCogsUnits;
  const totalTaxOnInvoice = summary.settledTaxOnInvoice + summary.expectedTaxOnInvoice;
  const totalTcs = summary.settledTcsCredit + summary.expectedTcsCredit;
  const totalTaxChannelFee = summary.settledTaxOnChannelFee + summary.expectedTaxOnChannelFee;

  return (
    <div className="card profit-breakup-card" style={{ marginBottom: '24px', overflow: 'hidden' }}>
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '1.25rem' }}>⚖️</span>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Profit Calculation Breakup
            </h3>
            <span className="badge badge-primary" style={{ fontSize: '0.75rem', padding: '2px 8px' }}>
              OMS Standard
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px', fontFamily: 'monospace' }}>
            ( Settlement Amount - COG - Tax On Invoice + TCS On Invoice + Tax On Channel Fee - Expenses + Incomes )
          </div>
        </div>

        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setShowGlossary(!showGlossary)}
          style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <span>{showGlossary ? 'Hide Accounting Guide' : '📖 Accounting Guide & Formula'}</span>
        </button>
      </div>

      {showGlossary && (
        <div style={{
          margin: '0 20px 16px 20px',
          padding: '16px',
          background: 'rgba(59, 130, 246, 0.08)',
          border: '1px solid rgba(59, 130, 246, 0.25)',
          borderRadius: '8px',
          fontSize: '0.85rem'
        }}>
          <div style={{ fontWeight: 600, color: 'var(--color-primary)', marginBottom: '8px' }}>
            GST & Marketplace E-Commerce Tax Rules:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
            <div style={{ background: 'var(--bg-card)', padding: '10px', borderRadius: '6px' }}>
              <div style={{ fontWeight: 600, color: 'var(--color-danger)' }}>1. (-) Tax On Invoice (Output GST)</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '2px' }}>
                GST collected from the customer on sale price. Must be paid to Government in GSTR-3B. It does NOT belong to the seller.
              </div>
            </div>
            <div style={{ background: 'var(--bg-card)', padding: '10px', borderRadius: '6px' }}>
              <div style={{ fontWeight: 600, color: 'var(--color-success)' }}>2. (+) TCS On Invoice (GST Credit)</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '2px' }}>
                1% TCS withheld by Flipkart under CGST Sec 52. Appears in your GST Electronic Cash Ledger, offsetting your cash tax liability.
              </div>
            </div>
            <div style={{ background: 'var(--bg-card)', padding: '10px', borderRadius: '6px' }}>
              <div style={{ fontWeight: 600, color: 'var(--color-success)' }}>3. (+) Tax On Channel Fee (Input Tax Credit)</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '2px' }}>
                18% GST charged on Flipkart commission & shipping fees. Claimable as 100% ITC in GSTR-2B, reducing tax payable rupee-for-rupee.
              </div>
            </div>
            <div style={{ background: 'var(--bg-card)', padding: '10px', borderRadius: '6px' }}>
              <div style={{ fontWeight: 600, color: 'var(--color-accent)' }}>4. Dual Pipeline (Net vs Expected)</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '2px' }}>
                Net Profit = Settled units (bank payout received). Expected Profit = Payment pending units. Total Profit = Net + Expected.
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="table-responsive" style={{ margin: 0 }}>
        <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-color)' }}>
              <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, width: '38%' }}>
                Component / Deduction
              </th>
              <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, width: '22%' }}>
                Net Profit <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--text-muted)' }}>(Payment Received)</span>
              </th>
              <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, width: '22%' }}>
                Expected Profit <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--text-muted)' }}>(Pending / Expected)</span>
              </th>
              <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, width: '18%', background: 'rgba(59, 130, 246, 0.05)' }}>
                Total Combined
              </th>
            </tr>
          </thead>
          <tbody>
            {/* 1. Settlement Amount */}
            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
              <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                <span style={{ color: 'var(--color-primary)', marginRight: '6px' }}>+</span>
                Settlement Amount
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600 }}>
                {formatINR(summary.settledSettlementAmount)}
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--text-secondary)' }}>
                {formatINR(summary.expectedSettlementAmount)}
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, background: 'rgba(59, 130, 246, 0.03)' }}>
                {formatINR(totalSettlement)}
              </td>
            </tr>

            {/* 2. COG (Unit) */}
            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
              <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                <span style={{ color: 'var(--color-danger)', marginRight: '6px' }}>-</span>
                COG (Unit)
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                <span style={{ color: 'var(--color-danger)' }}>- {formatINR(summary.settledCogs)}</span>{' '}
                <span className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>
                  ({summary.settledCogsUnits} units)
                </span>
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--text-secondary)' }}>
                <span>- {formatINR(summary.expectedCogs)}</span>{' '}
                <span className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>
                  ({summary.expectedCogsUnits} units)
                </span>
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', background: 'rgba(59, 130, 246, 0.03)' }}>
                - {formatINR(totalCogs)}{' '}
                <span className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>
                  ({totalCogsUnits})
                </span>
              </td>
            </tr>

            {/* 3. Tax On Invoice */}
            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
              <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                <span style={{ color: 'var(--color-danger)', marginRight: '6px' }}>-</span>
                Tax On Invoice <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>(Output GST)</span>
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--color-danger)' }}>
                - {formatINR(summary.settledTaxOnInvoice)}
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--text-secondary)' }}>
                - {formatINR(summary.expectedTaxOnInvoice)}
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', background: 'rgba(59, 130, 246, 0.03)' }}>
                - {formatINR(totalTaxOnInvoice)}
              </td>
            </tr>

            {/* 4. TCS On Invoice */}
            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
              <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                <span style={{ color: 'var(--color-success)', marginRight: '6px' }}>+</span>
                TCS On Invoice <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>(GST Credit)</span>
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--color-success)', fontWeight: 500 }}>
                + {formatINR(summary.settledTcsCredit)}
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--color-success)' }}>
                + {formatINR(summary.expectedTcsCredit)}
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--color-success)', background: 'rgba(59, 130, 246, 0.03)' }}>
                + {formatINR(totalTcs)}
              </td>
            </tr>

            {/* 5. Tax On Channel Fees */}
            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
              <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                <span style={{ color: 'var(--color-success)', marginRight: '6px' }}>+</span>
                Tax On Channel Fees <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>(ITC Claim)</span>
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--color-success)', fontWeight: 500 }}>
                + {formatINR(summary.settledTaxOnChannelFee)}
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--color-success)' }}>
                + {formatINR(summary.expectedTaxOnChannelFee)}
              </td>
              <td style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--color-success)', background: 'rgba(59, 130, 246, 0.03)' }}>
                + {formatINR(totalTaxChannelFee)}
              </td>
            </tr>

            {/* 6. Order Profit (Unit) */}
            <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-subtle)' }}>
              <td style={{ padding: '12px 16px', fontWeight: 600 }}>
                Order Profit (Unit)
              </td>
              <td style={{
                padding: '12px 16px',
                textAlign: 'right',
                fontWeight: 700,
                color: summary.settledOrderProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)'
              }}>
                {formatINR(summary.settledOrderProfit)}{' '}
                <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>
                  ({summary.settledOrdersCount})
                </span>
              </td>
              <td style={{
                padding: '12px 16px',
                textAlign: 'right',
                fontWeight: 600,
                color: summary.expectedOrderProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)'
              }}>
                {formatINR(summary.expectedOrderProfit)}{' '}
                <span className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>
                  ({summary.expectedOrdersCount})
                </span>
              </td>
              <td style={{
                padding: '12px 16px',
                textAlign: 'right',
                fontWeight: 700,
                background: 'rgba(59, 130, 246, 0.06)',
                color: summary.totalCombinedProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)'
              }}>
                {formatINR(summary.totalCombinedProfit)}*
              </td>
            </tr>

            {/* 7. Expenses */}
            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
              <td style={{ padding: '10px 16px', color: 'var(--text-muted)' }}>
                <span style={{ marginRight: '6px' }}>-</span> Expenses
              </td>
              <td style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-muted)' }}>₹ 0.00</td>
              <td style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-muted)' }}>-</td>
              <td style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-muted)', background: 'rgba(59, 130, 246, 0.03)' }}>₹ 0.00</td>
            </tr>

            {/* 8. Incomes */}
            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
              <td style={{ padding: '10px 16px', color: 'var(--text-muted)' }}>
                <span style={{ marginRight: '6px' }}>+</span> Incomes
              </td>
              <td style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-muted)' }}>₹ 0.00</td>
              <td style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-muted)' }}>-</td>
              <td style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-muted)', background: 'rgba(59, 130, 246, 0.03)' }}>₹ 0.00</td>
            </tr>

            {/* 9. Totals */}
            <tr style={{ background: 'var(--bg-card-hover)', fontWeight: 700 }}>
              <td style={{ padding: '14px 16px', fontSize: '1rem' }}>
                Totals
              </td>
              <td style={{
                padding: '14px 16px',
                textAlign: 'right',
                fontSize: '1.05rem',
                color: summary.settledOrderProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)'
              }}>
                {formatINR(summary.settledOrderProfit)}
              </td>
              <td style={{
                padding: '14px 16px',
                textAlign: 'right',
                fontSize: '1.05rem',
                color: summary.expectedOrderProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)'
              }}>
                {formatINR(summary.expectedOrderProfit)}*
              </td>
              <td style={{
                padding: '14px 16px',
                textAlign: 'right',
                fontSize: '1.1rem',
                background: 'rgba(59, 130, 246, 0.1)',
                color: summary.totalCombinedProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)'
              }}>
                {formatINR(summary.totalCombinedProfit)}*
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={{
        padding: '10px 16px',
        fontSize: '0.75rem',
        color: 'var(--text-muted)',
        background: 'var(--bg-subtle)',
        borderTop: '1px solid var(--border-color)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '8px'
      }}>
        <div>
          * Total Profit (Net Profit + Expected Profit). Values derived dynamically from uploaded settlement sheet.
        </div>
        <div>
          GST Slabs & Landed Costs configurable in <strong>SKU Costing Manager</strong>.
        </div>
      </div>
    </div>
  );
};
