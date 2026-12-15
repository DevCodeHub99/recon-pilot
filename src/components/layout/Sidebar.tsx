import React from 'react';
import {
  LayoutDashboard,
  UploadCloud,
  TrendingUp,
  PackageCheck,
  AlertTriangle,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShoppingBag
} from 'lucide-react';

export type NavRoute = 'dashboard' | 'settlement' | 'analytics' | 'costing' | 'discrepancy' | 'settings';

interface SidebarProps {
  currentRoute: NavRoute;
  onRouteChange: (route: NavRoute) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  discrepancyCount: number;
  lossMakingCount: number;
  totalOrdersCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentRoute,
  onRouteChange,
  isCollapsed,
  onToggleCollapse,
  discrepancyCount,
  lossMakingCount,
  totalOrdersCount
}) => {
  const navItems = [
    {
      id: 'dashboard' as NavRoute,
      label: 'Dashboard Overview',
      icon: LayoutDashboard,
      badge: null
    },
    {
      id: 'settlement' as NavRoute,
      label: 'Settlement Upload',
      icon: UploadCloud,
      badge: totalOrdersCount > 0 ? `${totalOrdersCount.toLocaleString('en-IN')}` : null,
      badgeType: 'info'
    },
    {
      id: 'analytics' as NavRoute,
      label: 'SKU P&L & Management',
      icon: TrendingUp,
      badge: lossMakingCount > 0 ? `${lossMakingCount} loss` : null,
      badgeType: 'warning'
    },
    {
      id: 'costing' as NavRoute,
      label: 'SKU Costing Manager',
      icon: PackageCheck,
      badge: null
    },
    {
      id: 'discrepancy' as NavRoute,
      label: 'Discrepancy Reports',
      icon: AlertTriangle,
      badge: discrepancyCount > 0 ? `${discrepancyCount}` : null,
      badgeType: 'danger'
    },
    {
      id: 'settings' as NavRoute,
      label: 'Settings & Rules',
      icon: Settings,
      badge: null
    }
  ];

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        {!isCollapsed && (
          <div className="brand-logo">
            <div className="brand-icon">
              <ShoppingBag size={20} strokeWidth={2.4} />
            </div>
            <div className="brand-text">
              <span className="brand-title">ReconPilot</span>
              <span className="brand-badge">Flipkart Seller Suite</span>
            </div>
          </div>
        )}
        {isCollapsed && (
          <div className="brand-icon" style={{ margin: '0 auto' }}>
            <ShoppingBag size={20} />
          </div>
        )}
        <button
          className="icon-btn"
          onClick={onToggleCollapse}
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          aria-label="Toggle Sidebar"
          style={{ width: 28, height: 28 }}
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <div className="sidebar-nav">
        {!isCollapsed && <div className="nav-section-title">Workspace</div>}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentRoute === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onRouteChange(item.id)}
              title={isCollapsed ? item.label : undefined}
            >
              <Icon size={18} strokeWidth={isActive ? 2.3 : 1.8} />
              {!isCollapsed && <span>{item.label}</span>}
              {!isCollapsed && item.badge && (
                <span
                  className="nav-item-badge"
                  style={
                    item.badgeType === 'info'
                      ? {
                          backgroundColor: 'var(--primary-subtle)',
                          color: 'var(--primary)'
                        }
                      : item.badgeType === 'warning'
                      ? {
                          backgroundColor: 'var(--warning-subtle)',
                          color: 'var(--warning-text)'
                        }
                      : undefined
                  }
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="sidebar-footer">
        {!isCollapsed ? (
          <div className="dataset-indicator">
            <span className="pulse-dot"></span>
            <span>Client-Side · 100% Private</span>
          </div>
        ) : (
          <span className="pulse-dot" style={{ margin: '0 auto' }}></span>
        )}
      </div>
    </aside>
  );
};
