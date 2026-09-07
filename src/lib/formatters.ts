/**
 * Indian Rupee (INR) and numerical formatting utilities
 */

export function formatINR(
  amount: number | null | undefined,
  options: {
    compact?: boolean;
    showDecimals?: boolean;
    showSign?: boolean;
    fallback?: string;
  } = {}
): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return options.fallback ?? '₹0.00';
  }

  const { compact = false, showDecimals = true, showSign = false } = options;
  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);

  let formatted = '';

  if (compact && absAmount >= 100000) {
    if (absAmount >= 10000000) {
      formatted = (absAmount / 10000000).toFixed(2) + ' Cr';
    } else {
      formatted = (absAmount / 100000).toFixed(2) + ' L';
    }
  } else {
    // Format using standard Indian numbering system (en-IN)
    formatted = absAmount.toLocaleString('en-IN', {
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    });
  }

  let prefix = '₹';
  if (isNegative) {
    return `-₹${formatted}`;
  }
  if (showSign && amount > 0) {
    return `+₹${formatted}`;
  }
  return `${prefix}${formatted}`;
}

export function formatPercent(
  val: number | null | undefined,
  decimals: number = 1
): string {
  if (val === null || val === undefined || isNaN(val)) {
    return '0.0%';
  }
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)}%`;
}

export function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) return '0';
  return val.toLocaleString('en-IN');
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}
