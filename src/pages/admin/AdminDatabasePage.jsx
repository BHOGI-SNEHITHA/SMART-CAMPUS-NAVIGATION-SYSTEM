import { useCallback, useEffect, useState } from 'react';
import {
  Database,
  Table2,
  Download,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  Layers,
  Rows3,
  AlertCircle,
  FileJson,
  FileSpreadsheet,
  KeyRound,
  Info,
  Cloud,
  CheckCircle2,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { databaseApi, IS_FIREBASE_DIRECT } from '../../api/client.js';

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminDatabasePage() {
  const [overview, setOverview] = useState(null);
  const [selectedTable, setSelectedTable] = useState('');
  const [tableFilter, setTableFilter] = useState('');
  const [tableData, setTableData] = useState(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showSchema, setShowSchema] = useState(false);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState('');
  const [firebaseStatus, setFirebaseStatus] = useState(null);
  const [syncingFirebase, setSyncingFirebase] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    setError('');
    try {
      const [data, fb] = await Promise.all([
        databaseApi.getOverview(),
        databaseApi.getFirebaseStatus().catch(() => null),
      ]);
      setOverview(data);
      if (fb) setFirebaseStatus(fb);
      setSelectedTable((prev) => {
        if (prev && data.tables.some((t) => t.name === prev)) return prev;
        return data.tables.find((t) => t.name === 'campus_locations')?.name || data.tables[0]?.name || '';
      });
    } catch (err) {
      setError(err?.message || 'Unable to load database overview.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const handleSyncFirebase = async () => {
    setSyncingFirebase(true);
    setError('');
    setSyncMessage('');
    try {
      const res = await databaseApi.syncToFirebase();
      const total = Object.values(res.counts || {}).reduce((acc, n) => acc + Number(n || 0), 0);
      setSyncMessage(
        `Synced ${total} document(s) to Firebase project "${res.projectId}" (students: ${res.counts?.students ?? 0}, faculty: ${res.counts?.faculty ?? 0}, locations: ${res.counts?.campus_locations ?? 0}, edges: ${res.counts?.campus_edges ?? 0}, departments: ${res.counts?.departments ?? 0}).`
      );
      setFirebaseStatus((prev) => ({ ...(prev || {}), connected: true, status: 'connected' }));
    } catch (err) {
      setError(err?.message || 'Firebase sync failed.');
    } finally {
      setSyncingFirebase(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadTable = useCallback(async () => {
    if (!selectedTable) return;
    setLoadingRows(true);
    setError('');
    try {
      const res = await databaseApi.getTableRows(selectedTable, {
        page,
        limit: 25,
        q: debouncedSearch,
      });
      setTableData(res);
    } catch (err) {
      setError(err?.message || `Unable to load table "${selectedTable}".`);
    } finally {
      setLoadingRows(false);
    }
  }, [selectedTable, page, debouncedSearch]);

  useEffect(() => {
    loadTable();
  }, [loadTable]);

  const handleSelectTable = (name) => {
    setSelectedTable(name);
    setPage(1);
    setSearch('');
    setDebouncedSearch('');
    setShowSchema(false);
  };

  const visibleTables = (overview?.tables || []).filter((t) =>
    t.name.toLowerCase().includes(tableFilter.trim().toLowerCase())
  );

  return (
    <AdminLayout
      pageTitle="Database Viewer & Backups"
      headerActions={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { loadOverview(); loadTable(); }}>
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          {!IS_FIREBASE_DIRECT && (
            <a href={databaseApi.getBackupUrl()} className="btn btn-primary btn-sm" download>
              <Download size={15} />
              <span>Backup (.db)</span>
            </a>
          )}
        </>
      }
    >
      <div className="module-stack">
        {error && (
          <div className="alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {syncMessage && (
          <div className="alert-success">
            <CheckCircle2 size={18} />
            <span>{syncMessage}</span>
          </div>
        )}

        {/* Firebase Cloud Firestore Integration Strip */}
        <section className="nav-panel" style={{ padding: '1rem 1.2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.8rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                className="icon-box"
                style={{
                  background: firebaseStatus?.connected ? '#DCFCE7' : '#FEF3C7',
                  color: firebaseStatus?.connected ? '#15803D' : '#A16207',
                }}
              >
                <Cloud size={20} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong style={{ color: 'var(--navy-900)', fontSize: '0.95rem' }}>
                    Firebase Cloud Firestore
                  </strong>
                  <code className="code-pill">campus-navigation-b1797</code>
                  <span className={`badge ${firebaseStatus?.connected ? 'badge-teal' : 'badge-amber'}`}>
                    {firebaseStatus
                      ? firebaseStatus.connected
                        ? 'Connected'
                        : `Action Needed (${firebaseStatus.status})`
                      : 'Checking...'}
                  </span>
                </div>
                <p style={{ fontSize: '0.79rem', color: 'var(--ink-500)', marginTop: '0.15rem' }}>
                  {firebaseStatus?.connected
                    ? 'Students, faculty, cabin availability, departments, and campus locations can sync live to Firestore.'
                    : firebaseStatus?.message || 'Verifying live connection to Cloud Firestore...'}
                </p>
              </div>
            </div>

            {!IS_FIREBASE_DIRECT && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSyncFirebase}
                disabled={syncingFirebase}
              >
                <Cloud size={15} />
                <span>{syncingFirebase ? 'Syncing...' : 'Sync to Firebase'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Database KPI Strip */}
        <section className="admin-kpi-grid">
          <div className="stat-tile">
            <div className="icon-box"><Database size={20} /></div>
            <div>
              <div className="stat-tile-label">Database Engine</div>
              <div className="stat-tile-value" style={{ fontSize: '0.96rem' }}>
                {overview ? `SQLite ${overview.sqliteVersion}` : 'SQLite'}
              </div>
            </div>
          </div>
          <div className="stat-tile">
            <div className="icon-box icon-box-navy"><HardDrive size={20} /></div>
            <div>
              <div className="stat-tile-label">Database Size</div>
              <div className="stat-tile-value">{overview ? formatBytes(overview.sizeBytes) : '—'}</div>
            </div>
          </div>
          <div className="stat-tile">
            <div className="icon-box"><Layers size={20} /></div>
            <div>
              <div className="stat-tile-label">Total Tables</div>
              <div className="stat-tile-value">{overview?.totalTables ?? '—'}</div>
            </div>
          </div>
          <div className="stat-tile">
            <div className="icon-box"><Rows3 size={20} /></div>
            <div>
              <div className="stat-tile-label">Total Records</div>
              <div className="stat-tile-value">{overview?.totalRows ?? '—'}</div>
            </div>
          </div>
        </section>

        <div className="db-viewer-grid">
          {/* Sidebar Table List */}
          <section className="nav-panel" style={{ padding: '0.95rem' }}>
            <div className="nav-panel-head" style={{ marginBottom: '0.65rem' }}>
              <h2 style={{ fontSize: '0.98rem' }}>
                <Table2 size={16} /> Tables
              </h2>
              {overview && (
                <span className="badge badge-blue">{overview.journalMode}</span>
              )}
            </div>

            <div className="input-wrapper" style={{ marginBottom: '0.65rem' }}>
              <span className="input-icon"><Search size={14} /></span>
              <input
                className="form-input"
                style={{ paddingTop: '0.45rem', paddingBottom: '0.45rem', fontSize: '0.84rem' }}
                placeholder="Filter tables..."
                value={tableFilter}
                onChange={(e) => setTableFilter(e.target.value)}
              />
            </div>

            {loadingOverview ? (
              <div className="nav-loading-card" style={{ padding: '1.5rem' }}><div className="spinner" /></div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', maxHeight: '62vh', overflowY: 'auto' }}>
                {visibleTables.map((t) => {
                  const active = t.name === selectedTable;
                  return (
                    <button
                      key={t.name}
                      type="button"
                      onClick={() => handleSelectTable(t.name)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        width: '100%',
                        textAlign: 'left',
                        padding: '0.5rem 0.65rem',
                        borderRadius: '0.5rem',
                        border: active ? '1px solid #1554A1' : '1px solid transparent',
                        background: active ? '#EFF6FF' : 'transparent',
                        color: active ? '#0B3568' : 'var(--ink-700)',
                        fontWeight: active ? 700 : 500,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.name}
                      </span>
                      <span
                        className={`badge ${t.rowCount > 0 ? 'badge-blue' : ''}`}
                        style={{
                          flexShrink: 0,
                          fontSize: '0.72rem',
                          padding: '0.1rem 0.45rem',
                          background: t.rowCount > 0 ? undefined : '#F1F5F9',
                          color: t.rowCount > 0 ? undefined : '#64748B',
                        }}
                      >
                        {t.rowCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Table Data Viewer */}
          <section className="admin-table-card" style={{ minWidth: 0 }}>
            <div className="admin-table-toolbar" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <code className="code-pill" style={{ fontSize: '0.9rem' }}>
                  {selectedTable || '—'}
                </code>
                {tableData && (
                  <span style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>
                    {tableData.total} row(s) • {tableData.columns.length} columns
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginLeft: 'auto' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${showSchema ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setShowSchema((v) => !v)}
                >
                  <Info size={14} /> Schema
                </button>
                {selectedTable && !IS_FIREBASE_DIRECT && (
                  <>
                    <a href={databaseApi.getTableExportUrl(selectedTable, 'csv')} className="btn btn-secondary btn-sm" download>
                      <FileSpreadsheet size={14} /> CSV
                    </a>
                    <a href={databaseApi.getTableExportUrl(selectedTable, 'json')} className="btn btn-secondary btn-sm" download>
                      <FileJson size={14} /> JSON
                    </a>
                  </>
                )}
              </div>
            </div>

            {showSchema && tableData && (
              <div style={{ padding: '0.75rem 1rem', background: '#F8FAFC', borderBottom: '1px solid var(--border)' }}>
                <div className="table-scroll">
                  <table className="admin-table" style={{ fontSize: '0.8rem' }}>
                    <thead>
                      <tr><th>Column</th><th>Type</th><th>Constraints</th><th>Default</th></tr>
                    </thead>
                    <tbody>
                      {tableData.columns.map((col) => (
                        <tr key={col.name}>
                          <td>
                            <code className="code-pill">{col.name}</code>{' '}
                            {col.redacted && <span className="badge badge-amber" style={{ fontSize: '0.68rem' }}>Redacted</span>}
                          </td>
                          <td>{col.type}</td>
                          <td>
                            {col.primaryKey && <span className="badge badge-teal" style={{ marginRight: 4 }}><KeyRound size={11} /> PK</span>}
                            {col.notNull && <span className="badge badge-blue">NOT NULL</span>}
                          </td>
                          <td style={{ color: 'var(--ink-500)' }}>{col.defaultValue ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="admin-table-toolbar" style={{ borderTop: 'none', paddingTop: '0.55rem', paddingBottom: '0.55rem' }}>
              <div className="input-wrapper" style={{ flex: 1, minWidth: 200 }}>
                <span className="input-icon"><Search size={15} /></span>
                <input
                  className="form-input"
                  placeholder={`Search rows in ${selectedTable || 'table'}...`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            {loadingRows ? (
              <div className="nav-loading-card"><div className="spinner" /></div>
            ) : !tableData || tableData.rows.length === 0 ? (
              <p style={{ padding: '2rem 1.25rem', textAlign: 'center', color: 'var(--ink-500)', fontSize: '0.88rem' }}>
                {debouncedSearch ? 'No records match your search query.' : 'This table currently has 0 rows.'}
              </p>
            ) : (
              <div className="table-scroll">
                <table className="admin-table" style={{ fontSize: '0.8rem' }}>
                  <thead>
                    <tr>
                      {tableData.columns.map((col) => (
                        <th key={col.name} style={{ whiteSpace: 'nowrap' }}>{col.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableData.rows.map((row, idx) => (
                      <tr key={idx}>
                        {tableData.columns.map((col) => {
                          const val = row[col.name];
                          if (val === '[REDACTED]') {
                            return (
                              <td key={col.name}>
                                <span className="badge badge-amber" style={{ fontSize: '0.68rem' }}>[REDACTED]</span>
                              </td>
                            );
                          }
                          if (val === null || val === undefined || val === '') {
                            return (
                              <td key={col.name} style={{ color: '#94A3B8', fontStyle: 'italic' }}>
                                {val === '' ? '""' : 'NULL'}
                              </td>
                            );
                          }
                          const str = String(val);
                          return (
                            <td
                              key={col.name}
                              title={str}
                              style={{ maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                            >
                              {str}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tableData && tableData.totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.7rem 1rem',
                  borderTop: '1px solid var(--border)',
                  fontSize: '0.82rem',
                  color: 'var(--ink-600)',
                }}
              >
                <span>
                  Page <strong>{tableData.page}</strong> of <strong>{tableData.totalPages}</strong>
                </span>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page >= tableData.totalPages}
                    onClick={() => setPage((p) => Math.min(tableData.totalPages, p + 1))}
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        <p style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
          Database file: <code>data/{overview?.fileName || 'aitam_campus.db'}</code> • Password and session token hashes are automatically redacted in both table views and CSV/JSON exports. Full <code>.db</code> backups are WAL-consistent snapshots generated via <code>VACUUM INTO</code>.
        </p>
      </div>
    </AdminLayout>
  );
}
