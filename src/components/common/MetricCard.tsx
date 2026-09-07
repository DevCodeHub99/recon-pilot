import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown, ArrowUpRight } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string;
  subtext?: React.ReactNode;
  icon: LucideIcon;
  accentColor?: 'default' | 'success' | 'danger' | 'warning' | 'info';
  badgeText?: string;
  badgeType?: 'success' | 'danger' | 'warning' | 'info';
  trend?: {
    text: string;
    isPositive: boolean;
  };
  onClick?: () => void;
  isActiveFilter?: boolean;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subtext,
  icon: Icon,
  accentColor = 'default',
  badgeText,
  badgeType = 'info',
  trend,
  onClick,
  isActiveFilter = false
}) => {
  const isInteractive = Boolean(onClick);

  return (
    <div
      className={`metric-card ${isInteractive ? 'interactive' : ''} ${
        isActiveFilter ? 'active-filter' : ''
      }`}
      onClick={onClick}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
    >
      <div className={`metric-card-accent ${accentColor !== 'default' ? accentColor : ''}`} />

      <div className="metric-header">
        <span className="metric-label">
          {label}
          {isInteractive && (
            <ArrowUpRight size={13} className="metric-action-hint" />
          )}
        </span>
        <div className="metric-icon-wrap">
          <Icon size={18} />
        </div>
      </div>

      <div className="metric-value tabular-nums">{value}</div>

      <div className="metric-subtext">
        {trend && (
          <span
            className={`badge-tag ${trend.isPositive ? 'success' : 'danger'}`}
            style={{ marginRight: 6 }}
          >
            {trend.isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {trend.text}
          </span>
        )}
        {badgeText && (
          <span className={`badge-tag ${badgeType}`} style={{ marginRight: 6 }}>
            {badgeText}
          </span>
        )}
        {subtext}
      </div>
    </div>
  );
};
