import React from 'react';
import { DiscrepancyStatus } from '../../types/settlement';
import { formatINR } from '../../lib/formatters';
import { AlertTriangle, CheckCircle2, ArrowUpRight, CornerDownLeft } from 'lucide-react';

interface StatusBadgeProps {
  status: DiscrepancyStatus;
  gap?: number;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, gap }) => {
  if (status === 'UNDERPAID') {
    return (
      <span className="badge-tag danger" title="Flipkart underpaid this order. Claimable!">
        <AlertTriangle size={12} />
        <span>Underpaid {gap !== undefined ? `(${formatINR(Math.abs(gap))})` : ''}</span>
      </span>
    );
  }

  if (status === 'OVERPAID') {
    return (
      <span className="badge-tag info" title="Flipkart paid more than standard expectation">
        <ArrowUpRight size={12} />
        <span>Overpaid {gap !== undefined ? `(+${formatINR(gap)})` : ''}</span>
      </span>
    );
  }

  return (
    <span className="badge-tag success" title="Settlement matched expected payout">
      <CheckCircle2 size={12} />
      <span>Reconciled</span>
    </span>
  );
};

export const ReturnTypeBadge: React.FC<{ returnType?: string }> = ({ returnType }) => {
  if (!returnType || returnType === 'NA') {
    return <span style={{ color: 'var(--text-muted)' }}>Delivered</span>;
  }

  if (returnType === 'Customer Return') {
    return (
      <span className="badge-tag warning">
        <CornerDownLeft size={11} />
        <span>Customer Return</span>
      </span>
    );
  }

  if (returnType === 'Logistics Return') {
    return (
      <span className="badge-tag danger">
        <CornerDownLeft size={11} />
        <span>Logistics Return (RTO)</span>
      </span>
    );
  }

  return <span className="badge-tag warning">{returnType}</span>;
};
