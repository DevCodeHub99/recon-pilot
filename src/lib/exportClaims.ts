import * as XLSX from 'xlsx';
import { ReconciledOrder, SkuMetric } from '../types/settlement';

/**
 * Export claim-ready sheet for underpaid orders for Flipkart Seller Support tickets
 */
export function exportClaimSheet(orders: ReconciledOrder[], format: 'xlsx' | 'csv' = 'xlsx') {
  const claimRows = orders
    .filter((o) => o.discrepancyStatus === 'UNDERPAID')
    .map((o, idx) => ({
      'S.No': idx + 1,
      'Order ID': o.orderId,
      'Order Item ID': o.orderItemId,
      'Seller SKU': o.sku,
      'Order Date': o.orderDate,
      'Payment / Settlement Date': o.paymentDate,
      'Return Type': o.returnType || 'Delivered / No Return',
      'Customer Paid (Rs.)': o.saleAmount,
      'Commission Deducted (Rs.)': Math.abs(o.commission || 0),
      'Shipping Fee Deducted (Rs.)': Math.abs(o.shippingFee || 0),
      'Fixed Fee Deducted (Rs.)': Math.abs(o.fixedFee || 0),
      'Expected Net Payout (Rs.)': o.expectedPayout,
      'Flipkart Actual Payout (Rs.)': o.bankSettlementValue,
      'Claim Amount Shortfall (Rs.)': Math.abs(o.gap),
      'Claim Reason': o.claimReason || 'Underpaid settlement difference',
      'Dispute Status': o.disputeStatus || 'NEW',
      'Seller Ticket Remarks': `Discrepancy identified in settlement NEFT ${o.neftId || 'N/A'}. Expected ₹${o.expectedPayout.toFixed(2)} after Flipkart standard fees, but actual settlement received is ₹${o.bankSettlementValue.toFixed(2)}. Shortfall: ₹${Math.abs(o.gap).toFixed(2)}.`
    }));

  if (claimRows.length === 0) {
    alert('No underpaid orders found to generate a claim sheet.');
    return;
  }

  const ws = XLSX.utils.json_to_sheet(claimRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Flipkart_Claim_Sheet');

  const timestamp = new Date().toISOString().split('T')[0];
  const filename = `Flipkart_Claim_Sheet_${timestamp}.${format}`;

  XLSX.writeFile(wb, filename, { bookType: format });
}

/**
 * Export complete reconciled orders with full tax & true profit breakdown
 */
export function exportReconciledOrders(orders: ReconciledOrder[], format: 'xlsx' | 'csv' = 'xlsx') {
  const rows = orders.map((o) => ({
    'Order ID': o.orderId,
    'Order Item ID': o.orderItemId,
    'NEFT ID': o.neftId || '',
    'Payment Date': o.paymentDate,
    'Order Date': o.orderDate,
    'Seller SKU': o.sku,
    'Quantity': o.quantity,
    'Return Type': o.returnType,
    'Customer Paid (Rs.)': o.saleAmount,
    'Marketplace Fee (Rs.)': o.marketplaceFee,
    'Commission (Rs.)': o.commission,
    'Fixed Fee (Rs.)': o.fixedFee,
    'Shipping Fee (Rs.)': o.shippingFee,
    'Reverse Shipping Fee (Rs.)': o.reverseShippingFee,
    'Refund (Rs.)': o.refund,
    'Expected Payout (Rs.)': o.expectedPayout,
    'Actual Bank Payout (Rs.)': o.bankSettlementValue,
    'Payout Gap (Rs.)': o.gap,
    'Discrepancy Status': o.discrepancyStatus,
    'Landed Cost Per Unit (Rs.)': o.landedCost,
    'Total COGS (Rs.)': o.cogs,
    'GST Slab (%)': `${Math.round(o.gstRate * 100)}%`,
    'Output GST (Rs.)': o.taxOnInvoice,
    'TCS Credit (Rs.)': o.tcsCredit,
    'ITC on MP Fees (Rs.)': o.taxOnChannelFee,
    'Net Tax Impact (Rs.)': o.netTaxImpact,
    'True Net Profit (Rs.)': o.netProfit,
    'Profit Margin (%)': `${o.profitMarginPercent}%`,
    'Cashflow Profit (Rs.)': o.cashflowProfit
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Reconciled_Orders');

  const timestamp = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `Flipkart_Reconciliation_${timestamp}.${format}`, { bookType: format });
}

/**
 * Export SKU Profitability Analytics with complete unit economics
 */
export function exportSkuAnalytics(skus: SkuMetric[], format: 'xlsx' | 'csv' = 'xlsx') {
  const rows = skus.map((s) => ({
    'Seller SKU': s.sku,
    'Category': s.category,
    'Units Sold': s.unitsSold,
    'Units Returned': s.unitsReturned,
    'Gross Sales (Rs.)': s.grossSales,
    'Flipkart Fees (Rs.)': s.totalMarketplaceFees,
    'Landed Cost Per Unit (Rs.)': s.landedCostPerUnit,
    'Total COGS (Rs.)': s.totalCogs,
    'Actual Bank Payout (Rs.)': s.actualPayout,
    'GST Slab (%)': `${Math.round(s.gstRate * 100)}%`,
    'Output GST (Rs.)': s.taxOnInvoice,
    'TCS Credit (Rs.)': s.tcsCredit,
    'ITC on MP Fees (Rs.)': s.taxOnChannelFee,
    'Net Tax Impact (Rs.)': s.netTaxImpact,
    'True Net Profit (Rs.)': s.netProfit,
    'Profit Margin (%)': `${s.profitMargin}%`,
    'Margin Health': s.marginHealth,
    'Cashflow Payout Profit (Rs.)': s.cashflowProfit,
    'Loss-Making Orders': s.lossMakingOrdersCount,
    'Status': s.isLossMaking ? 'LOSS MAKING' : 'PROFITABLE'
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'SKU_Profitability');

  const timestamp = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `Flipkart_SKU_Profitability_${timestamp}.${format}`, { bookType: format });
}

