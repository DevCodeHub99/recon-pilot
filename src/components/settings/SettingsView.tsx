import React, { useState } from 'react';
import { AppSettings } from '../../types/settlement';
import {
  Save,
  RotateCcw,
  Trash2,
  Check,
  ShieldCheck,
  Sliders,
  HelpCircle,
  FileSpreadsheet
} from 'lucide-react';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onResetDemo: () => void;
  onClearOrdersOnly?: () => void;
  onClearData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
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
        <div className="settings-section-title">Reconciliation Rules &amp; Tolerance</div>
        <div className="settings-section-desc">
          Configure discrepancy thresholds and fee inclusion rules for expected payout calculations.
        </div>

        <div className="settings-row">
          <div className="settings-row-info">
            <h4>Discrepancy Threshold Tolerance (₹)</h4>
            <p>
              Absolute difference (|Actual − Expected|) above which an order is flagged as underpaid or overpaid.
            </p>
          </div>
          <div>
            <input
              type="number"
              step="0.05"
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
            <h4>Default Landed Cost (₹ / Unit)</h4>
            <p>
              Fallback product cost used to calculate COGS when an SKU does not have a specific cost set in Costing Manager.
            </p>
          </div>
          <div>
            <input
              type="number"
              step="1"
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
            <h4>Deduct GST on Marketplace Fees from Expected</h4>
            <p>
              Flipkart charges 18% GST on commission and fixed fees. Enable if your expected payout should be net of MP GST.
            </p>
          </div>
          <div>
            <input
              type="checkbox"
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
            <h4>Deduct Collection Fee from Expected</h4>
            <p>
              Include Flipkart payment collection fee in expected payout deduction.
            </p>
          </div>
          <div>
            <input
              type="checkbox"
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

        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary" onClick={handleSave}>
            {savedFeedback ? <Check size={16} /> : <Save size={16} />}
            <span>{savedFeedback ? 'Settings Saved' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Dataset & Memory Management */}
      <div className="settings-section">
        <div className="settings-section-title">Data &amp; Cache Management</div>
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
            <button className="btn btn-secondary btn-sm" onClick={onResetDemo}>
              <RotateCcw size={14} />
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
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (confirm('Clear settlement transactions? Your saved SKU landed costs will NOT be deleted.')) {
                    onClearOrdersOnly();
                  }
                }}
              >
                <Trash2 size={14} />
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
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (confirm('Are you sure you want to perform a full reset? This will wipe your orders and Master SKU catalog.')) {
                  onClearData();
                }
              }}
            >
              <Trash2 size={14} />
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
        <ShieldCheck size={26} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />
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
