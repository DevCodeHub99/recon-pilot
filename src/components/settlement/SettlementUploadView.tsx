import React, { useState, useRef } from 'react';
import { parseSettlementFile } from '../../lib/parser';
import {
  DEFAULT_API_CONFIG,
  SAMPLE_FLIPKART_SANDBOX_PAYLOAD,
  normalizeApiPayload,
  syncFromApiProvider,
  validateApiConfig
} from '../../lib/flipkartApi';
import {
  SettlementRecord,
  ParseResult,
  AutoMappingSummary,
  ApiProviderConfig
} from '../../types/settlement';
import { formatINR } from '../../lib/formatters';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Clock,
  Layers,
  Link2,
  RefreshCw,
  Settings,
  FlaskConical
} from 'lucide-react';

interface SettlementUploadViewProps {
  onImportSuccess: (records: SettlementRecord[], report: ParseResult, mode: 'REPLACE' | 'APPEND') => void;
  onResetDemo: () => void;
  currentRecordsCount: number;
  masterCatalogCount?: number;
  autoMappingSummary?: AutoMappingSummary | null;
  apiConfig?: ApiProviderConfig;
  onUpdateApiConfig?: (config: ApiProviderConfig) => void;
  onNavigateToSettings?: () => void;
  onNavigateToCosting?: (filter?: string) => void;
  onNavigateToDashboard?: () => void;
}

export const SettlementUploadView: React.FC<SettlementUploadViewProps> = ({
  onImportSuccess,
  onResetDemo,
  currentRecordsCount,
  masterCatalogCount = 0,
  autoMappingSummary,
  apiConfig = DEFAULT_API_CONFIG,
  onUpdateApiConfig,
  onNavigateToSettings,
  onNavigateToCosting,
  onNavigateToDashboard
}) => {
  const [sourceMode, setSourceMode] = useState<'excel' | 'api'>(
    apiConfig?.enabled ? 'api' : 'excel'
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [lastReport, setLastReport] = useState<ParseResult | null>(null);
  const [importMode, setImportMode] = useState<'REPLACE' | 'APPEND'>('REPLACE');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileProcess = async (file: File) => {
    if (!file) return;

    const fileExt = file.name.split('.').pop()?.toLowerCase();
    if (fileExt !== 'xlsx' && fileExt !== 'csv' && fileExt !== 'xls') {
      setParseError('Unsupported file type. Please upload a Flipkart .xlsx or .csv settlement report.');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setParseError('File size exceeds the 25 MB limit.');
      return;
    }

    setIsProcessing(true);
    setParseError(null);

    try {
      const report = await parseSettlementFile(file);
      setLastReport(report);
      onImportSuccess(report.records, report, importMode);
    } catch (err: any) {
      console.error(err);
      setParseError(err?.message || 'Failed to parse settlement file. Please verify the report format.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileProcess(e.target.files[0]);
      e.target.value = '';
    }
  };

  const handleLiveApiSync = async () => {
    setIsProcessing(true);
    setParseError(null);
    try {
      const { parseResult, updatedConfig } = await syncFromApiProvider(apiConfig);
      if (onUpdateApiConfig) {
        onUpdateApiConfig(updatedConfig);
      }
      setLastReport(parseResult);
      onImportSuccess(parseResult.records, parseResult, importMode);
    } catch (err: any) {
      const msg = err?.message || 'Live API sync failed.';
      setParseError(msg);
      if (onUpdateApiConfig) {
        onUpdateApiConfig({
          ...apiConfig,
          lastSyncAt: new Date().toISOString(),
          lastSyncStatus: 'ERROR',
          lastSyncMessage: msg
        });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSampleApiSync = () => {
    setParseError(null);
    try {
      const normalized = normalizeApiPayload(SAMPLE_FLIPKART_SANDBOX_PAYLOAD, apiConfig);
      const report: ParseResult = {
        records: normalized.records,
        sheets: ['API:SANDBOX_SAMPLE'],
        selectedSheet: apiConfig.endpointPath,
        detectedHeaderRow: 1,
        columnMapping: {
          orderId: apiConfig.fieldMapping.orderId,
          orderItemId: apiConfig.fieldMapping.orderItemId,
          sku: apiConfig.fieldMapping.sku,
          saleAmount: apiConfig.fieldMapping.saleAmount,
          bankSettlementValue: apiConfig.fieldMapping.bankSettlementValue
        },
        totalRows: normalized.totalRows,
        validRows: normalized.validRows,
        skippedRows: normalized.skippedRows,
        duplicateRows: normalized.duplicateRows,
        negativeSettlementRows: normalized.negativeSettlementRows,
        returnRows: normalized.returnRows,
        fileName: 'Flipkart Sandbox Sample Payload (API)',
        fileSize: JSON.stringify(SAMPLE_FLIPKART_SANDBOX_PAYLOAD).length
      };
      setLastReport(report);
      onImportSuccess(report.records, report, importMode);
    } catch (err: any) {
      setParseError(err?.message || 'Failed to normalize sample API payload.');
    }
  };

  const apiValidationErrors = validateApiConfig(apiConfig);

  return (
    <div className="settlement-upload-view">
      {/* Auto-Mapping Intelligence Banner */}
      {autoMappingSummary && (
        <div
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--primary)',
            borderRadius: 'var(--radius-lg)',
            padding: '20px 24px',
            marginBottom: 24,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            boxShadow: '0 4px 20px -2px rgba(99, 102, 241, 0.15)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                backgroundColor: 'var(--primary-subtle)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <CheckCircle2 size={24} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>
                Auto-Mapped {autoMappingSummary.autoMappedCount.toLocaleString('en-IN')} of{' '}
                {autoMappingSummary.totalSkusInReport.toLocaleString('en-IN')} SKUs (
                {autoMappingSummary.autoMappedPercentage}%)
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                Landed costs and GST slabs were automatically linked from your persistent Master Catalog.
                {autoMappingSummary.newSkusCount > 0 ? (
                  <span style={{ color: 'var(--warning-text)', fontWeight: 600, marginLeft: 6 }}>
                    • {autoMappingSummary.newSkusCount} new SKUs detected without custom cost.
                  </span>
                ) : (
                  <span style={{ color: 'var(--success-text)', fontWeight: 600, marginLeft: 6 }}>
                    • 100% of your products are mapped and ready!
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {autoMappingSummary.newSkusCount > 0 && onNavigateToCosting && (
              <button
                className="btn btn-primary"
                onClick={() => onNavigateToCosting('UNCONFIGURED')}
                style={{ fontSize: 13, padding: '8px 16px' }}
              >
                <Layers size={15} />
                <span>Configure {autoMappingSummary.newSkusCount} New SKUs</span>
              </button>
            )}
            {onNavigateToDashboard && (
              <button
                className="btn btn-secondary"
                onClick={onNavigateToDashboard}
                style={{ fontSize: 13, padding: '8px 16px' }}
              >
                <span>Go to Executive Dashboard</span>
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Upload Box */}
      <div className="upload-card" aria-busy={isProcessing}>
        {/* Dual-Mode Data Source Switcher */}
        <div
          role="group"
          aria-label="Settlement data source"
          style={{
            display: 'flex',
            gap: 10,
            marginBottom: 16,
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: 14,
            flexWrap: 'wrap',
            justifyContent: 'center'
          }}
        >
          <button
            type="button"
            aria-pressed={sourceMode === 'excel'}
            className={`btn ${sourceMode === 'excel' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setSourceMode('excel');
              setParseError(null);
            }}
          >
            <FileSpreadsheet size={16} aria-hidden="true" />
            <span>Excel / CSV Report</span>
          </button>
          <button
            type="button"
            aria-pressed={sourceMode === 'api'}
            className={`btn ${sourceMode === 'api' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setSourceMode('api');
              setParseError(null);
            }}
          >
            <Link2 size={16} aria-hidden="true" />
            <span>Live Flipkart / Custom API</span>
          </button>
        </div>

        {/* Import Mode Selector */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 16,
            padding: '12px 18px',
            backgroundColor: 'var(--bg-subtle)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          <div style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>
            Upload Mode:
          </div>
          <div role="group" aria-label="Upload mode" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              aria-pressed={importMode === 'REPLACE'}
              className={`btn btn-sm ${importMode === 'REPLACE' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setImportMode('REPLACE')}
              style={{ fontSize: 12 }}
            >
              Replace Current Data ({currentRecordsCount.toLocaleString('en-IN')} orders)
            </button>
            <button
              type="button"
              aria-pressed={importMode === 'APPEND'}
              className={`btn btn-sm ${importMode === 'APPEND' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setImportMode('APPEND')}
              style={{ fontSize: 12 }}
            >
              + Append &amp; Merge Months (Combine Data)
            </button>
          </div>
        </div>

        {sourceMode === 'excel' ? (
          <div
            className={`drop-zone ${isDragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv,.xls"
              aria-label="Upload Flipkart settlement Excel or CSV file"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />

            <div
              role="button"
              tabIndex={0}
              aria-label="Drop your Flipkart settlement Excel or CSV file here, or press Enter to browse"
              onClick={() => !isProcessing && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                cursor: isProcessing ? 'not-allowed' : 'pointer',
                width: '100%'
              }}
            >
              <div className="drop-icon-wrap">
                <UploadCloud size={32} aria-hidden="true" />
              </div>

              <h3 className="drop-title" aria-live="polite">
                {isProcessing ? 'Parsing Settlement Report…' : 'Drop your Flipkart Settlement Excel or CSV'}
              </h3>

              <p className="drop-hint">
                Drag &amp; drop your official Flipkart settlement report here, or click to browse.
                {masterCatalogCount > 0 && (
                  <strong style={{ display: 'block', color: 'var(--primary)', marginTop: 4 }}>
                    Your {masterCatalogCount.toLocaleString('en-IN')} saved SKU costs will auto-map instantly!
                  </strong>
                )}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
              >
                <FileSpreadsheet size={16} aria-hidden="true" />
                <span>Browse Files (.xlsx, .csv)</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                disabled={isProcessing}
                onClick={onResetDemo}
              >
                <Sparkles size={16} color="var(--primary)" aria-hidden="true" />
                <span>Load Attached 1,250-Order Sample</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: 28,
              borderRadius: 'var(--radius-lg)',
              border: '1px dashed var(--border-strong)',
              backgroundColor: 'var(--bg-elevated)',
              textAlign: 'center'
            }}
          >
            <div className="drop-icon-wrap" style={{ margin: '0 auto 14px' }}>
              <Link2 size={30} aria-hidden="true" />
            </div>
            <h3 className="drop-title" aria-live="polite">
              {isProcessing ? 'Syncing Live API Data…' : 'Live API Settlement & Shipment Sync'}
            </h3>
            <p className="drop-hint" style={{ maxWidth: 620, margin: '8px auto 18px' }}>
              Environment: <strong>{apiConfig.environment.toUpperCase()}</strong> • Endpoint:{' '}
              <code>{apiConfig.httpMethod} {apiConfig.baseUrl}{apiConfig.endpointPath}</code>
              {apiConfig.lastSyncAt && (
                <span style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
                  Last sync: {new Date(apiConfig.lastSyncAt).toLocaleString()} — {apiConfig.lastSyncMessage}
                </span>
              )}
            </p>

            {apiValidationErrors.length > 0 && (
              <div
                role="status"
                style={{
                  maxWidth: 540,
                  margin: '0 auto 16px',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--warning-subtle)',
                  color: 'var(--warning-text)',
                  fontSize: 12.5
                }}
              >
                {apiValidationErrors[0]} Configure your credentials in Settings before syncing.
              </div>
            )}

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={isProcessing || apiValidationErrors.length > 0}
                onClick={handleLiveApiSync}
              >
                <RefreshCw size={16} aria-hidden="true" />
                <span>{isProcessing ? 'Syncing…' : 'Sync Live API Data'}</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                disabled={isProcessing}
                onClick={handleSampleApiSync}
              >
                <FlaskConical size={16} aria-hidden="true" />
                <span>Test with Sandbox Sample</span>
              </button>

              {onNavigateToSettings && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onNavigateToSettings}
                >
                  <Settings size={16} aria-hidden="true" />
                  <span>Configure API in Settings</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Error message */}
        {parseError && (
          <div
            role="alert"
            style={{
              marginTop: 18,
              padding: '12px 20px',
              backgroundColor: 'var(--danger-subtle)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--danger-text)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 13
            }}
          >
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{parseError}</span>
          </div>
        )}
      </div>

      {/* Import Result / Summary Report */}
      {lastReport && (
        <div className="table-card" style={{ marginBottom: 24 }}>
          <div className="table-header-bar">
            <div className="table-title-area">
              <h2>Last Import Summary: {lastReport.fileName}</h2>
              <p>Processed with automatic sheet and header alignment</p>
            </div>
            <span className="badge-tag success">
              <CheckCircle2 size={13} />
              <span>Imported Successfully</span>
            </span>
          </div>

          <div style={{ padding: 24 }}>
            <div className="metrics-grid" style={{ marginBottom: 20 }}>
              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  padding: 16,
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Valid Orders Parsed
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                  {lastReport.validRows.toLocaleString('en-IN')}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  padding: 16,
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Sheet Auto-Detected
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, marginTop: 6, color: 'var(--primary)' }}>
                  {lastReport.selectedSheet}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  padding: 16,
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Header Row Detected
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                  Row {lastReport.detectedHeaderRow}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  padding: 16,
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Return / Negative Rows
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: 'var(--warning-text)' }}>
                  {lastReport.returnRows} returns · {lastReport.negativeSettlementRows} negative
                </div>
              </div>
            </div>

            {/* Column Mapping Table Preview */}
            <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>
              Intelligent Column Mapping Preview
            </h4>
            <div className="table-scroll-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Target Internal Field</th>
                    <th scope="col">Matched Flipkart Header</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(lastReport.columnMapping).map(([key, colName]) => (
                    <tr key={key}>
                      <td style={{ fontWeight: 600 }}>{key}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{colName || '—'}</td>
                      <td>
                        <span className="badge-tag success">Matched</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Privacy and Architecture Notice */}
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
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--primary-subtle)',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <ShieldCheck size={22} />
        </div>
        <div>
          <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
            Zero Cloud Uploads · 100% Client-Side Privacy
          </h4>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Your sales numbers, bank settlements, customer information, and SKU costs are parsed
            directly inside your browser runtime via SheetJS. No files or financial data are ever sent
            to an external server. Your data persists only in your browser's private IndexedDB sandbox.
          </p>
        </div>
      </div>
    </div>
  );
};
