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
  SAMPLE_FLIPKART_SANDBOX_PAYLOAD,
  fetchFlipkartOAuthToken,
  normalizeApiPayload,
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
  FlaskConical,
  KeyRound,
  Link2,
  Play,
  RefreshCw,
  Save,
  Server,
  ShieldCheck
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
  const [showFieldMapping, setShowFieldMapping] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isGeneratingToken, setIsGeneratingToken] = useState(false);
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

  const handleGenerateToken = async () => {
    setTestError(null);
    setIsGeneratingToken(true);
    try {
      const { accessToken, tokenExpiresAt } = await fetchFlipkartOAuthToken(form);
      const updated: ApiProviderConfig = {
        ...form,
        accessToken,
        tokenExpiresAt
      };
      setForm(updated);
      onUpdateApiConfig(updated);
      setTestResult({
        ok: true,
        statusCode: 200,
        message: `OAuth token generated! Valid until ${new Date(tokenExpiresAt).toLocaleDateString()}.`,
        tokenAcquired: true,
        tokenExpiresAt,
        rawCount: 0,
        validCount: 0,
        skippedCount: 0,
        duplicateCount: 0,
        sampleRecords: [],
        validationWarnings: []
      });
    } catch (err: any) {
      setTestError(err?.message || 'Failed to generate OAuth token.');
    } finally {
      setIsGeneratingToken(false);
    }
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

  const handleDryRunSample = () => {
    setTestError(null);
    try {
      const normalized = normalizeApiPayload(SAMPLE_FLIPKART_SANDBOX_PAYLOAD, form);
      setTestResult({
        ok: true,
        statusCode: 200,
        message: `Dry-run normalized ${normalized.validRows} sample Flipkart Sandbox records using your field mapping.`,
        rawCount: normalized.totalRows,
        validCount: normalized.validRows,
        skippedCount: normalized.skippedRows,
        duplicateCount: normalized.duplicateRows,
        sampleRecords: normalized.records.slice(0, 5),
        validationWarnings: normalized.validationWarnings
      });
    } catch (err: any) {
      setTestError(err?.message || 'Dry-run mapping failed.');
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
      {/* Header & Live Status Pill */}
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
            <span>Flipkart Seller API &amp; Live Endpoint</span>
            <span style={badgeStyle(validationErrors.length === 0)}>
              {validationErrors.length === 0 ? 'Ready' : 'Setup Needed'}
            </span>
            {tokenValid && (
              <span style={badgeStyle(true)}>
                <KeyRound size={12} aria-hidden="true" /> Token Active
              </span>
            )}
          </h3>
          <div className="settings-section-desc">
            Production-ready dual-mode ingestion. Requests to Flipkart APIs route through the built-in server proxy (<code>/api/flipkart-proxy</code>) with a strict host allowlist, eliminating browser CORS blocks.
          </div>
        </div>

        <label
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
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
            style={{ width: 17, height: 17, accentColor: 'var(--primary)', cursor: 'pointer' }}
          />
          <span>Enable Live API Mode</span>
        </label>
      </div>

      {/* Step 1: Environment & Transport */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13.5, marginBottom: 12 }}>
          <Server size={15} color="var(--primary)" aria-hidden="true" />
          <span>1. Environment &amp; Transport</span>
        </div>

        <div role="group" aria-label="API Environment" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {(['sandbox', 'production', 'custom'] as ApiEnvironment[]).map((env) => (
            <button
              key={env}
              type="button"
              aria-pressed={form.environment === env}
              className={`btn btn-sm ${form.environment === env ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleEnvChange(env)}
            >
              {env === 'sandbox'
                ? 'Flipkart Sandbox'
                : env === 'production'
                ? 'Flipkart Production'
                : 'Custom BFF / API'}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="api-base-url" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Base URL
            </label>
            <input
              id="api-base-url"
              type="url"
              className="input-field"
              placeholder="https://sandbox-api.flipkart.net"
              value={form.baseUrl}
              onChange={(e) => setForm((p) => ({ ...p, baseUrl: e.target.value }))}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="api-transport-mode" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Transport Mode (CORS Handling)
            </label>
            <select
              id="api-transport-mode"
              className="input-field"
              value={form.transportMode}
              onChange={(e) =>
                setForm((p) => ({ ...p, transportMode: e.target.value as ApiTransportMode }))
              }
            >
              <option value="builtin_proxy">Built-in Server Proxy (/api/flipkart-proxy) — Recommended</option>
              <option value="direct">Direct Browser Fetch (CORS-enabled BFF)</option>
              <option value="custom_proxy">Custom CORS Proxy Prefix</option>
            </select>
          </div>
        </div>

        {form.transportMode === 'custom_proxy' && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="api-custom-proxy-url" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Custom CORS Proxy Prefix
            </label>
            <input
              id="api-custom-proxy-url"
              type="url"
              className="input-field"
              placeholder="https://your-proxy.example.com"
              value={form.corsProxyUrl || ''}
              onChange={(e) => setForm((p) => ({ ...p, corsProxyUrl: e.target.value }))}
            />
          </div>
        )}

        <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-muted)' }}>
          <ShieldCheck size={14} color="var(--success)" aria-hidden="true" />
          <span>
            <code>/api/flipkart-proxy</code> works in both <code>npm run dev</code> and Vercel/serverless production, and only permits <code>api.flipkart.net</code> and <code>sandbox-api.flipkart.net</code>.
          </span>
        </div>
      </div>

      {/* Step 2: Authentication */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13.5 }}>
            <KeyRound size={15} color="var(--primary)" aria-hidden="true" />
            <span>2. Authentication</span>
          </div>
          <div role="group" aria-label="Authentication Mode" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              aria-pressed={form.authMode === 'client_credentials'}
              className={`btn btn-sm ${form.authMode === 'client_credentials' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setForm((p) => ({ ...p, authMode: 'client_credentials' }))}
            >
              OAuth 2.0 (App ID + Secret)
            </button>
            <button
              type="button"
              aria-pressed={form.authMode === 'bearer_token'}
              className={`btn btn-sm ${form.authMode === 'bearer_token' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setForm((p) => ({ ...p, authMode: 'bearer_token' }))}
            >
              Direct Bearer Token
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowSecret((s) => !s)}
              aria-pressed={showSecret}
              aria-label={showSecret ? 'Hide credentials' : 'Show credentials'}
              title={showSecret ? 'Hide credentials' : 'Show credentials'}
            >
              {showSecret ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {form.authMode === 'client_credentials' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label htmlFor="api-app-id" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
                App ID (client_id)
              </label>
              <input
                id="api-app-id"
                type="text"
                className="input-field"
                placeholder="App ID (client_id)"
                value={form.appId}
                onChange={(e) => setForm((p) => ({ ...p, appId: e.target.value }))}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label htmlFor="api-app-secret" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
                App Secret (client_secret)
              </label>
              <input
                id="api-app-secret"
                type={showSecret ? 'text' : 'password'}
                className="input-field"
                placeholder="App Secret (client_secret)"
                value={form.appSecret}
                onChange={(e) => setForm((p) => ({ ...p, appSecret: e.target.value }))}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label htmlFor="api-scope" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
                OAuth Scope
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="api-scope"
                  type="text"
                  className="input-field"
                  placeholder="Scope (Seller_Api)"
                  value={form.scope}
                  onChange={(e) => setForm((p) => ({ ...p, scope: e.target.value }))}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleGenerateToken}
                  disabled={isGeneratingToken || !form.appId || !form.appSecret}
                >
                  <KeyRound size={14} aria-hidden="true" />
                  <span>{isGeneratingToken ? 'Fetching…' : 'Get Token'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label htmlFor="api-bearer-token" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
              Bearer Access Token
            </label>
            <input
              id="api-bearer-token"
              type={showSecret ? 'text' : 'password'}
              className="input-field"
              placeholder="Paste 60-day Flipkart Bearer access_token"
              value={form.accessToken}
              onChange={(e) => setForm((p) => ({ ...p, accessToken: e.target.value }))}
              style={{ width: '100%' }}
            />
          </div>
        )}

        {form.tokenExpiresAt && (() => {
          const isExpired = Date.parse(form.tokenExpiresAt) <= Date.now();
          return (
            <div style={{ marginTop: 8, fontSize: 12, color: isExpired ? 'var(--danger-text)' : 'var(--success-text)' }}>
              {isExpired
                ? `Cached OAuth token expired on ${new Date(form.tokenExpiresAt).toLocaleString()} (will auto-refresh on next request).`
                : `Cached OAuth token valid until ${new Date(form.tokenExpiresAt).toLocaleString()} (auto-refreshes on expiry or 401).`}
            </div>
          );
        })()}
      </div>

      {/* Step 3: Endpoint & Schema Mapping */}
      <div style={cardStyle}>
        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 12 }}>
          3. Endpoint &amp; Canonical Schema Mapping
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 220px) 100px 1fr', gap: 10, marginBottom: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label htmlFor="api-preset" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
              Endpoint Preset
            </label>
            <select
              id="api-preset"
              className="input-field"
              value={form.preset}
              onChange={(e) => handlePresetChange(e.target.value as ApiDataPreset)}
            >
              <option value="flipkart_v3_shipments">Flipkart v3 Shipments</option>
              <option value="flipkart_settlement_json">Flipkart Settlement JSON</option>
              <option value="custom_json">Custom JSON Endpoint</option>
            </select>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label htmlFor="api-http-method" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
              Method
            </label>
            <select
              id="api-http-method"
              className="input-field"
              value={form.httpMethod}
              onChange={(e) => setForm((p) => ({ ...p, httpMethod: e.target.value as 'GET' | 'POST' }))}
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
            </select>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label htmlFor="api-endpoint-path" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
              Endpoint Path
            </label>
            <input
              id="api-endpoint-path"
              type="text"
              className="input-field"
              placeholder="/sellers/v3/shipments/filter/"
              value={form.endpointPath}
              onChange={(e) => setForm((p) => ({ ...p, endpointPath: e.target.value }))}
            />
          </div>
        </div>

        {form.httpMethod === 'POST' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
            <label htmlFor="api-request-body" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
              POST Request Body (JSON)
            </label>
            <textarea
              id="api-request-body"
              className="input-field"
              rows={4}
              placeholder='{"filter":{"type":"postDispatch"}}'
              value={form.requestBodyJson || ''}
              onChange={(e) => setForm((p) => ({ ...p, requestBodyJson: e.target.value }))}
              style={{ width: '100%', fontFamily: 'monospace', fontSize: 12, padding: 8 }}
            />
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label htmlFor="api-custom-headers" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
            Optional Custom Headers (JSON)
          </label>
          <input
            id="api-custom-headers"
            type="text"
            className="input-field"
            placeholder='Optional Custom Headers JSON e.g. {"X-Seller-Id":"123"}'
            value={form.customHeadersJson || ''}
            onChange={(e) => setForm((p) => ({ ...p, customHeadersJson: e.target.value }))}
            style={{ width: '100%', fontFamily: 'monospace', fontSize: 12 }}
          />
        </div>

        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-expanded={showFieldMapping}
            aria-controls="api-field-mapping-panel"
            onClick={() => setShowFieldMapping((s) => !s)}
          >
            {showFieldMapping ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
            <span>DIY JSON Field Mapping (Canonical SettlementRecord)</span>
          </button>

          {showFieldMapping && (
            <div
              id="api-field-mapping-panel"
              style={{
                marginTop: 12,
                padding: 14,
                backgroundColor: 'var(--bg-surface)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                gap: 10
              }}
            >
              {mappingFields.map(({ key, label }) => {
                const inputId = `api-field-map-${key}`;
                return (
                  <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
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
            <span>{isTesting ? 'Testing…' : 'Test Live Connection'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleDryRunSample}
            disabled={isTesting}
          >
            <FlaskConical size={14} aria-hidden="true" />
            <span>Dry-Run Sandbox Sample</span>
          </button>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleSave}>
          {savedFeedback ? <Check size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
          <span>{savedFeedback ? 'API Config Saved' : 'Save API Config'}</span>
        </button>
      </div>

      {/* Test / Dry-Run Output */}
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
          {testResult.sampleRecords.length > 0 ? (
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
          ) : (
            !testResult.tokenAcquired && (
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                No sample records were returned. Verify your Records Array Path and field mappings if you expected rows.
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
