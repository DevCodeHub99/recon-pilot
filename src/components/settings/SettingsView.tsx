import React, { useState } from 'react';
import { ApiProviderConfig, AppSettings } from '../../types/settlement';
import { ApiProviderSettings } from './ApiProviderSettings';
import {
  Save,
  RotateCcw,
  Trash2,
  Check,
  ShieldCheck
} from 'lucide-react';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  apiConfig: ApiProviderConfig;
  onUpdateApiConfig: (newConfig: ApiProviderConfig) => void;
  onResetDemo: () => void;
  onClearOrdersOnly?: () => void;
  onClearData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  apiConfig,
  onUpdateApiConfig,
  onResetDemo,
  onClearOrdersOnly,
  onClearData
}) => {
  const [formData, setFormData] = useState<AppSettings>({ ...settings });
  const [savedFeedback, setSavedFeedback] = useState(false);

  const handleSave = () => {
    onUpdateSettings(formData);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <div className="settings-view" style={{ maxWidth: 880 }}>
      {/* Reconciliation Math Configuration */}
      <div className="settings-section">
        <h3 className="settings-section-title">Reconciliation Rules &amp; Tolerance</h3>
        <div className="settings-section-desc">
          Configure discrepancy thresholds and fee inclusion rules for expected payout calculations.
        </div>

        <div className="settings-row">
          <div className="settings-row-info">
            <h4>
              <label htmlFor="discrepancy-threshold" style={{ cursor: 'pointer' }}>
                Discrepancy Threshold Tolerance (₹)
              </label>
            </h4>
            <p id="discrepancy-threshold-desc">
              Absolute difference (|Actual − Expected|) above which an order is flagged as underpaid or overpaid.
            </p>
          </div>
          <div>
            <input
              id="discrepancy-threshold"
              type="number"
              min="0"
              step="0.05"
              aria-describedby="discrepancy-threshold-desc"
              className="input-field input-currency"
              value={formData.discrepancyThreshold}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  discrepancyThreshold: parseFloat(e.target.value) || 0.50
                }))
              }
              style={{ width: 90 }}
            />
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-row-info">
            <h4>
              <label htmlFor="default-landed-cost" style={{ cursor: 'pointer' }}>
                Default Landed Cost (₹ / Unit)
              </label>
            </h4>
            <p id="default-landed-cost-desc">
              Fallback product cost used to calculate COGS when an SKU does not have a specific cost set in Costing Manager.
            </p>
          </div>
          <div>
            <input
              id="default-landed-cost"
              type="number"
              min="0"
              step="1"
              aria-describedby="default-landed-cost-desc"
              className="input-field input-currency"
              value={formData.defaultLandedCost}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  defaultLandedCost: parseFloat(e.target.value) || 65
                }))
              }
              style={{ width: 90 }}
            />
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-row-info">
            <h4>
              <label htmlFor="include-gst-expected" style={{ cursor: 'pointer' }}>
                Deduct GST on Marketplace Fees from Expected
              </label>
            </h4>
            <p id="include-gst-expected-desc">
              Flipkart charges 18% GST on commission and fixed fees. Enable if your expected payout should be net of MP GST.
            </p>
          </div>
          <div>
            <input
              id="include-gst-expected"
              type="checkbox"
              aria-describedby="include-gst-expected-desc"
              style={{ width: 18, height: 18, accentColor: 'var(--primary)', cursor: 'pointer' }}
              checked={formData.includeGstInExpected}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  includeGstInExpected: e.target.checked
                }))
              }
            />
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-row-info">
            <h4>
              <label htmlFor="include-collection-fee" style={{ cursor: 'pointer' }}>
                Deduct Collection Fee from Expected
              </label>
            </h4>
            <p id="include-collection-fee-desc">
              Include Flipkart payment collection fee in expected payout deduction.
            </p>
          </div>
          <div>
            <input
              id="include-collection-fee"
              type="checkbox"
              aria-describedby="include-collection-fee-desc"
              style={{ width: 18, height: 18, accentColor: 'var(--primary)', cursor: 'pointer' }}
              checked={formData.includeCollectionFeeInExpected}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  includeCollectionFeeInExpected: e.target.checked
                }))
              }
            />
          </div>
        </div>

        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12 }}>
          <span role="status" aria-live="polite" style={{ fontSize: 12, color: 'var(--success-text)' }}>
            {savedFeedback ? 'Reconciliation settings saved.' : ''}
          </span>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            {savedFeedback ? <Check size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            <span>{savedFeedback ? 'Settings Saved' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* DIY Flipkart Seller API & Live Endpoint Configuration */}
      <ApiProviderSettings apiConfig={apiConfig} onUpdateApiConfig={onUpdateApiConfig} />

      {/* Dataset & Memory Management */}
      <div className="settings-section">
        <h3 className="settings-section-title">Data &amp; Cache Management</h3>
        <div className="settings-section-desc">
          Manage local storage and reload the attached Flipkart demo dataset.
        </div>

        <div className="settings-row">
          <div className="settings-row-info">
            <h4>Reload Attached Flipkart Sample Dataset</h4>
            <p>
              Restores the 1,250 actual order records from the attached workbook with initial watch SKU landed costs.
            </p>
          </div>
          <div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onResetDemo}>
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reload Sample Data</span>
            </button>
          </div>
        </div>

        {onClearOrdersOnly && (
          <div className="settings-row">
            <div className="settings-row-info">
              <h4>Clear Settlement Orders Only (Preserves SKU Catalog)</h4>
              <p>
                Removes loaded settlement transactions so you can upload a fresh month. Your saved Master SKU Cost &amp; Tax Catalog ({settings.defaultLandedCost ? '2,100+ SKUs' : 'catalog'}) remains completely safe!
              </p>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (confirm('Clear settlement transactions? Your saved SKU landed costs will NOT be deleted.')) {
                    onClearOrdersOnly();
                  }
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>Clear Orders Only</span>
              </button>
            </div>
          </div>
        )}

        <div className="settings-row">
          <div className="settings-row-info">
            <h4>Full Factory Reset</h4>
            <p>
              Wipes out all imported settlement files, dispute statuses, and Master SKU catalog from your browser's IndexedDB.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (confirm('Are you sure you want to perform a full reset? This will wipe your orders and Master SKU catalog.')) {
                  onClearData();
                }
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Full Factory Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Privacy Guarantee */}
      <div
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 24,
          display: 'flex',
          alignItems: 'flex-start',
          gap: 16
        }}
      >
        <ShieldCheck size={26} color="var(--success)" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
            Local-First &amp; 100% Privacy Compliant
          </h4>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            All calculations, report uploads, claim sheets, and SKU cost formulas execute strictly in
            your browser. No seller tokens, GST numbers, order details, or financial summaries are
            ever stored on remote servers.
          </p>
        </div>
      </div>
    </div>
  );
};
