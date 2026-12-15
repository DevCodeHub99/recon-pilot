import React, { useEffect, useState } from 'react';
import {
  ApiDataPreset,
  ApiEnvironment,
  ApiProviderConfig,
  ApiSyncTestResult,
  ApiTransportMode
} from '../../types/settlement';
import {
  DEFAULT_FIELD_MAPPINGS,
  FLIPKART_ENV_BASE_URLS,
  PRESET_DEFAULTS,
  syncFromApiProvider,
  validateApiConfig
} from '../../lib/flipkartApi';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Play,
  RefreshCw,
  Save,
  Sliders
} from 'lucide-react';

interface ApiProviderSettingsProps {
  apiConfig: ApiProviderConfig;
  onUpdateApiConfig: (config: ApiProviderConfig) => void;
}

export const ApiProviderSettings: React.FC<ApiProviderSettingsProps> = ({
  apiConfig,
  onUpdateApiConfig
}) => {
  const [form, setForm] = useState<ApiProviderConfig>({
    ...apiConfig,
    transportMode: apiConfig.transportMode || 'builtin_proxy',
    fieldMapping: { ...apiConfig.fieldMapping }
  });

  useEffect(() => {
    setForm({
      ...apiConfig,
      transportMode: apiConfig.transportMode || 'builtin_proxy',
      fieldMapping: { ...apiConfig.fieldMapping }
    });
  }, [apiConfig]);

  const [showSecret, setShowSecret] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showFieldMapping, setShowFieldMapping] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ApiSyncTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const validationErrors = validateApiConfig(form);
  const hasToken = Boolean(form.accessToken && form.accessToken.trim());
  const tokenValid =
    hasToken && (!form.tokenExpiresAt || Date.parse(form.tokenExpiresAt) > Date.now());

  const handleEnvChange = (env: ApiEnvironment) => {
    setForm((prev) => ({
      ...prev,
      environment: env,
      baseUrl: env === 'custom' ? prev.baseUrl : FLIPKART_ENV_BASE_URLS[env],
      transportMode: env === 'custom' ? 'direct' : 'builtin_proxy'
    }));
  };

  const handlePresetChange = (preset: ApiDataPreset) => {
    const presetDefaults = PRESET_DEFAULTS[preset];
    setForm((prev) => ({
      ...prev,
      preset,
      endpointPath: presetDefaults.endpointPath,
      httpMethod: presetDefaults.httpMethod,
      requestBodyJson: presetDefaults.requestBodyJson,
      fieldMapping: { ...DEFAULT_FIELD_MAPPINGS[preset] }
    }));
  };

  const handleSave = () => {
    onUpdateApiConfig(form);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleTestLive = async () => {
    setTestError(null);
    setTestResult(null);
    setIsTesting(true);
    try {
      const { testResult: res, updatedConfig } = await syncFromApiProvider(form);
      setForm(updatedConfig);
      onUpdateApiConfig(updatedConfig);
      setTestResult(res);
    } catch (err: any) {
      setTestError(err?.message || 'Live API connection test failed.');
    } finally {
      setIsTesting(false);
    }
  };

  const mappingFields: Array<{ key: keyof ApiProviderConfig['fieldMapping']; label: string }> = [
    { key: 'recordsPath', label: 'Records Array Path' },
    { key: 'orderId', label: 'Order ID' },
    { key: 'orderItemId', label: 'Order Item ID' },
    { key: 'sku', label: 'Seller SKU' },
    { key: 'saleAmount', label: 'Sale Amount (₹)' },
    { key: 'bankSettlementValue', label: 'Bank Settlement (₹)' },
    { key: 'commission', label: 'Commission (₹)' },
    { key: 'fixedFee', label: 'Fixed Fee (₹)' },
    { key: 'shippingFee', label: 'Shipping Fee (₹)' },
    { key: 'reverseShippingFee', label: 'Reverse Shipping (₹)' },
    { key: 'marketplaceFee', label: 'Marketplace Fee (₹)' },
    { key: 'taxes', label: 'Taxes (₹)' },
    { key: 'refund', label: 'Refund (₹)' },
    { key: 'quantity', label: 'Quantity' },
    { key: 'returnType', label: 'Return Type' },
    { key: 'orderDate', label: 'Order Date' },
    { key: 'paymentDate', label: 'Payment / Dispatch Date' },
    { key: 'neftId', label: 'NEFT / Shipment ID' },
    { key: 'category', label: 'Category' }
  ];

  const cardStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-elevated)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: 18,
    marginTop: 14
  };

  const badgeStyle = (ok: boolean): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 700,
    backgroundColor: ok ? 'var(--success-subtle)' : 'var(--warning-subtle)',
    color: ok ? 'var(--success-text)' : 'var(--warning-text)'
  });

  return (
    <div className="settings-section">
      {/* Header & Live Mode Toggle */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 14
        }}
      >
        <div>
          <h3 className="settings-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link2 size={18} color="var(--primary)" aria-hidden="true" />
            <span>Connect Flipkart Seller API</span>
            <span style={badgeStyle(validationErrors.length === 0)}>
              {validationErrors.length === 0 ? 'Ready' : 'Enter Credentials'}
            </span>
            {tokenValid && (
              <span style={badgeStyle(true)}>
                <KeyRound size={12} aria-hidden="true" /> Connected
              </span>
            )}
          </h3>
          <p className="settings-section-desc">
            Enter your Flipkart API Key &amp; Secret from <strong>Seller Dashboard → Manage Profile → Developer Access</strong>. ReconPilot handles OAuth tokens and CORS proxying automatically.
          </p>
        </div>

        <label
          htmlFor="api-live-mode-toggle"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 600,
            padding: '8px 12px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          <input
            id="api-live-mode-toggle"
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
            style={{ width: 17, height: 17, accentColor: 'var(--primary)', cursor: 'pointer' }}
          />
          <span>Enable Live API Mode</span>
        </label>
      </div>

      {/* Simple 2-Step Seller Connect */}
      <div style={cardStyle}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 14
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Flipkart Environment">
            <button
              type="button"
              className={`btn btn-sm ${form.environment === 'production' ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={form.environment === 'production'}
              onClick={() => handleEnvChange('production')}
            >
              Production (Live Store)
            </button>
            <button
              type="button"
              className={`btn btn-sm ${form.environment === 'sandbox' ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={form.environment === 'sandbox'}
              onClick={() => handleEnvChange('sandbox')}
            >
              Sandbox (Testing)
            </button>
            {showAdvanced && (
              <button
                type="button"
                className={`btn btn-sm ${form.environment === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
                aria-pressed={form.environment === 'custom'}
                onClick={() => handleEnvChange('custom')}
              >
                Custom BFF / API
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-pressed={showSecret}
            aria-label={showSecret ? 'Hide credentials' : 'Show credentials'}
            onClick={() => setShowSecret((s) => !s)}
          >
            {showSecret ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
            <span>{showSecret ? 'Hide Secret' : 'Show Secret'}</span>
          </button>
        </div>

        {form.authMode === 'client_credentials' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label htmlFor="api-app-id" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
                API Key (App ID)
              </label>
              <input
                id="api-app-id"
                type="text"
                className="input-field"
                placeholder="Paste your Flipkart API Key"
                value={form.appId}
                onChange={(e) => setForm((p) => ({ ...p, appId: e.target.value }))}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label htmlFor="api-app-secret" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
                App Secret
              </label>
              <input
                id="api-app-secret"
                type={showSecret ? 'text' : 'password'}
                className="input-field"
                placeholder="Paste your Flipkart Secret"
                value={form.appSecret}
                onChange={(e) => setForm((p) => ({ ...p, appSecret: e.target.value }))}
              />
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="api-bearer-token" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Bearer Access Token
            </label>
            <input
              id="api-bearer-token"
              type={showSecret ? 'text' : 'password'}
              className="input-field"
              placeholder="Paste 60-day Flipkart Bearer access_token"
              value={form.accessToken}
              onChange={(e) => setForm((p) => ({ ...p, accessToken: e.target.value }))}
            />
          </div>
        )}

        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <label htmlFor="api-max-pages" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
            Sync Limit (Orders per Sync)
          </label>
          <select
            id="api-max-pages"
            className="input-field"
            value={form.maxPages || 10}
            onChange={(e) => setForm((p) => ({ ...p, maxPages: Number(e.target.value) || 10 }))}
            style={{ width: 240 }}
          >
            <option value={1}>Up to 20 orders (1 page — Quick Test)</option>
            <option value={5}>Up to 100 orders (5 pages)</option>
            <option value={10}>Up to 200 orders (10 pages — Standard)</option>
            <option value={25}>Up to 500 orders (25 pages)</option>
            <option value={50}>Up to 1,000 orders (50 pages)</option>
          </select>
        </div>

        {form.tokenExpiresAt && (
          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              color: tokenValid ? 'var(--success-text)' : 'var(--danger-text)'
            }}
          >
            {tokenValid
              ? `OAuth session active until ${new Date(form.tokenExpiresAt).toLocaleDateString()} (auto-refreshes).`
              : `OAuth token expired on ${new Date(form.tokenExpiresAt).toLocaleDateString()} — will refresh automatically on next sync.`}
          </div>
        )}
      </div>

      {/* Collapsible Advanced Developer Options */}
      <div style={{ marginTop: 12 }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-expanded={showAdvanced}
          aria-controls="api-advanced-panel"
          onClick={() => setShowAdvanced((s) => !s)}
        >
          <Sliders size={14} aria-hidden="true" />
          <span>Advanced Developer Options</span>
          {showAdvanced ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
        </button>

        {showAdvanced && (
          <div id="api-advanced-panel" style={cardStyle}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <label htmlFor="api-auth-mode" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
                  Auth Mode
                </label>
                <select
                  id="api-auth-mode"
                  className="input-field"
                  value={form.authMode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, authMode: e.target.value as ApiProviderConfig['authMode'] }))
                  }
                >
                  <option value="client_credentials">OAuth 2.0 (App ID + Secret)</option>
                  <option value="bearer_token">Direct Bearer Token</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <label htmlFor="api-transport-mode" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
                  Transport Mode
                </label>
                <select
                  id="api-transport-mode"
                  className="input-field"
                  value={form.transportMode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, transportMode: e.target.value as ApiTransportMode }))
                  }
                >
                  <option value="builtin_proxy">Built-in Proxy (/api/flipkart-proxy)</option>
                  <option value="direct">Direct Fetch (CORS-enabled BFF)</option>
                  <option value="custom_proxy">Custom CORS Proxy Prefix</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <label htmlFor="api-base-url" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
                  Base URL
                </label>
                <input
                  id="api-base-url"
                  type="url"
                  className="input-field"
                  value={form.baseUrl}
                  onChange={(e) => setForm((p) => ({ ...p, baseUrl: e.target.value }))}
                />
              </div>
            </div>

            {form.transportMode === 'custom_proxy' && (
              <div style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 5 }}>
                <label htmlFor="api-cors-proxy" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
                  Custom CORS Proxy Prefix
                </label>
                <input
                  id="api-cors-proxy"
                  type="url"
                  className="input-field"
                  placeholder="https://your-proxy.example.com"
                  value={form.corsProxyUrl || ''}
                  onChange={(e) => setForm((p) => ({ ...p, corsProxyUrl: e.target.value }))}
                />
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '200px 90px 1fr', gap: 10, marginBottom: 10 }}>
              <select
                aria-label="Endpoint Preset"
                className="input-field"
                value={form.preset}
                onChange={(e) => handlePresetChange(e.target.value as ApiDataPreset)}
              >
                <option value="flipkart_v3_shipments">Flipkart v3 Shipments</option>
                <option value="flipkart_settlement_json">Flipkart Settlement JSON</option>
                <option value="custom_json">Custom JSON Endpoint</option>
              </select>
              <select
                aria-label="HTTP Method"
                className="input-field"
                value={form.httpMethod}
                onChange={(e) => setForm((p) => ({ ...p, httpMethod: e.target.value as 'GET' | 'POST' }))}
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
              </select>
              <input
                aria-label="Endpoint Path"
                type="text"
                className="input-field"
                value={form.endpointPath}
                onChange={(e) => setForm((p) => ({ ...p, endpointPath: e.target.value }))}
              />
            </div>

            {form.httpMethod === 'POST' && (
              <textarea
                aria-label="POST Request Body JSON"
                className="input-field"
                rows={3}
                value={form.requestBodyJson || ''}
                onChange={(e) => setForm((p) => ({ ...p, requestBodyJson: e.target.value }))}
                style={{ width: '100%', fontFamily: 'monospace', fontSize: 12, padding: 8, marginBottom: 8 }}
              />
            )}

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              aria-expanded={showFieldMapping}
              aria-controls="api-field-mapping-panel"
              onClick={() => setShowFieldMapping((s) => !s)}
            >
              {showFieldMapping ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
              <span>DIY JSON Field Mapping</span>
            </button>

            {showFieldMapping && (
              <div
                id="api-field-mapping-panel"
                style={{
                  marginTop: 10,
                  padding: 12,
                  backgroundColor: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
                  gap: 8
                }}
              >
                {mappingFields.map(({ key, label }) => {
                  const inputId = `api-map-${key}`;
                  return (
                    <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <label htmlFor={inputId} style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                        {label}
                      </label>
                      <input
                        id={inputId}
                        type="text"
                        className="input-field"
                        value={form.fieldMapping[key]}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            fieldMapping: {
                              ...p.fieldMapping,
                              [key]: e.target.value
                            }
                          }))
                        }
                        style={{ fontSize: 12, fontFamily: 'monospace' }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Validation Errors */}
      {form.enabled && validationErrors.length > 0 && (
        <div
          role="alert"
          style={{
            marginTop: 14,
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--danger-subtle)',
            color: 'var(--danger-text)',
            fontSize: 12.5,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <AlertCircle size={16} aria-hidden="true" />
          <span>{validationErrors[0]}</span>
        </div>
      )}

      {/* Action Bar */}
      <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleTestLive}
            disabled={isTesting || validationErrors.length > 0}
          >
            {isTesting ? <RefreshCw size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            <span>{isTesting ? 'Connecting…' : 'Test Connection'}</span>
          </button>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleSave}>
          {savedFeedback ? <Check size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
          <span>{savedFeedback ? 'Saved' : 'Save & Connect'}</span>
        </button>
      </div>

      {/* Test Output */}
      {testError && (
        <div
          role="alert"
          style={{
            marginTop: 14,
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--danger-subtle)',
            color: 'var(--danger-text)',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <AlertCircle size={16} aria-hidden="true" />
          <span>{testError}</span>
        </div>
      )}

      {testResult && (
        <div
          role="status"
          aria-live="polite"
          style={{
            marginTop: 14,
            padding: 14,
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-elevated)',
            border: '1px solid var(--success)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--success-text)' }}>
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{testResult.message}</span>
          </div>
          {testResult.sampleRecords.length > 0 && (
            <div style={{ marginTop: 10, overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                    <th scope="col" style={{ padding: '6px 8px' }}>Order ID</th>
                    <th scope="col" style={{ padding: '6px 8px' }}>SKU</th>
                    <th scope="col" style={{ padding: '6px 8px' }}>Qty</th>
                    <th scope="col" style={{ padding: '6px 8px' }}>Sale (₹)</th>
                    <th scope="col" style={{ padding: '6px 8px' }}>Settlement (₹)</th>
                    <th scope="col" style={{ padding: '6px 8px' }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {testResult.sampleRecords.map((r) => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '6px 8px', fontFamily: 'monospace' }}>{r.orderId}</td>
                      <td style={{ padding: '6px 8px' }}>{r.sku}</td>
                      <td style={{ padding: '6px 8px' }}>{r.quantity}</td>
                      <td style={{ padding: '6px 8px' }}>{r.saleAmount}</td>
                      <td style={{ padding: '6px 8px' }}>{r.bankSettlementValue}</td>
                      <td style={{ padding: '6px 8px' }}>{r.orderDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
