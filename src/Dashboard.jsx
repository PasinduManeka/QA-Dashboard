import { useCallback, useEffect, useMemo, useState } from 'react';

const REFRESH_MS = 60_000;

function formatUpdated(value) {
  if (!value) return 'Not updated yet';
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' }).format(new Date(value));
}

function relativeDate(value) {
  if (!value) return '—';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

function ServerSection({ server, onCopy, copied }) {
  return (
    <section className="server-card" aria-labelledby={`server-${server.name}`}>
      <div className="server-heading">
        <div className="server-name-wrap">
          <span className="server-mark" aria-hidden="true" />
          <h2 id={`server-${server.name}`}>{server.name}</h2>
          <span className="count-pill">{server.items.length}</span>
        </div>
        <button className="copy-button" type="button" onClick={() => onCopy(server)} disabled={!server.items.length}>
          <span aria-hidden="true">{copied === server.name ? '✓' : '▢'}</span>
          {copied === server.name ? 'Copied links' : 'Copy links'}
        </button>
      </div>
      {server.items.length ? (
        <div className={`table-scroll ${server.items.length > 5 ? 'table-scroll-limited' : ''}`}>
          <table>
            <thead><tr><th className="id-col">ID</th><th>Work item type</th><th>Title</th><th>Developer</th><th className="updated-col">Updated</th><th className="action-col">Action</th></tr></thead>
            <tbody>{server.items.map((item) => (
              <tr key={item.id}>
                <td className="id-cell">#{item.id}</td>
                <td><span className="type-label">{item.type}</span></td>
                <td className="title-cell">{item.title}</td>
                <td className="developer-cell"><span className="avatar">{(item.developer || '?').trim().charAt(0).toUpperCase()}</span>{item.developer}</td>
                <td className="updated-cell" title={item.changedDate ? new Date(item.changedDate).toLocaleString() : ''}>{relativeDate(item.changedDate)}</td>
                <td><a className="view-link" href={item.url} target="_blank" rel="noreferrer">View <span aria-hidden="true">↗</span></a></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="empty-server"><span className="empty-check">✓</span><span>No committed work waiting for QA</span></div>}
    </section>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastSuccess, setLastSuccess] = useState(null);
  const [copied, setCopied] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All types');

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const response = await fetch('/api/work-items');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load work items.');
      setData(result);
      setLastSuccess(result.updatedAt);
      setError('');
    } catch (problem) {
      setError(problem.message || 'Could not load work items.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => refresh(true), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const total = useMemo(() => data?.servers.reduce((sum, server) => sum + server.items.length, 0) || 0, [data]);
  const types = useMemo(() => [...new Set((data?.servers || []).flatMap((server) => server.items.map((item) => item.type)))].sort(), [data]);
  const filteredServers = useMemo(() => (data?.servers || []).map((server) => ({
    ...server,
    items: server.items.filter((item) => {
      const query = search.trim().toLowerCase();
      return (typeFilter === 'All types' || item.type === typeFilter) && (!query || [item.id, item.title, item.developer, item.type].some((value) => String(value || '').toLowerCase().includes(query)));
    }),
  })), [data, search, typeFilter]);
  const visibleTotal = filteredServers.reduce((sum, server) => sum + server.items.length, 0);

  async function copyLinks(server) {
    const links = server.items.map((item) => item.url).join('\n');
    try {
      await navigator.clipboard.writeText(links);
      setCopied(server.name);
      window.setTimeout(() => setCopied(''), 1800);
    } catch {
      setError('Clipboard access was blocked. Allow clipboard access and try again.');
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="QA Dashboard home"><span className="brand-icon">Q</span><span>QA <b>Dashboard</b></span></a>
        <div className="topbar-right"><span className="scope"><span className="scope-dot" />CISI project</span><span className="topbar-divider" /><span className="team-label">QA Team</span></div>
      </header>

      <div className="content" id="top">
        <section className="page-intro">
          <div>
            <div className="eyebrow"><span /> WORK QUEUE</div>
            <h1>Committed work</h1>
            <p className="intro-copy">A clear view of work ready for QA pickup across your environments.</p>
          </div>
          <div className="refresh-control">
            <div className="sync-status"><span className={`sync-dot ${loading ? 'is-loading' : error ? 'has-error' : ''}`} />{error ? 'Refresh issue' : loading ? 'Updating work items' : 'Live · refreshes every minute'}</div>
            <div className="updated-time">Last updated <strong>{formatUpdated(lastSuccess)}</strong></div>
            <button type="button" className="refresh-button" onClick={() => refresh()} disabled={loading} aria-label="Refresh work items"><span className={loading ? 'spin' : ''}>↻</span> Refresh</button>
          </div>
        </section>

        {error && <div className="error-banner" role="alert"><span>!</span><div><strong>Couldn’t refresh the work queue</strong><p>{error}</p>{error.includes('ADO_PAT') && <p>Copy <code>.env.example</code> to <code>.env</code>, add your read-only PAT, and restart the API.</p>}</div></div>}

        <section className="summary-row" aria-label="Queue summary">
          <article className="summary-card summary-primary"><span className="summary-icon">▤</span><div><span className="summary-label">Waiting for QA</span><strong>{loading && !data ? '—' : total}</strong></div><span className="summary-note">across all servers</span></article>
          <article className="summary-card"><span className="summary-icon icon-soft">◉</span><div><span className="summary-label">Environments</span><strong>{data?.servers.length ?? 6}</strong></div><span className="summary-note">being monitored</span></article>
          <article className="summary-card"><span className="summary-icon icon-soft">◷</span><div><span className="summary-label">Refresh interval</span><strong>1 <small>min</small></strong></div><span className="summary-note">automatic updates</span></article>
        </section>

        <div className="section-title-row"><div><h2>By environment</h2><p>Items without a QA member tag, newest updates first.</p></div><span className="sort-chip"><span>↓</span> Recently updated</span></div>
        {data && <div className="queue-filters"><label>Search queue<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ID, title, developer…" /></label><label>Work item type<select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option>All types</option>{types.map((type) => <option key={type}>{type}</option>)}</select></label><span>{visibleTotal} of {total} items</span></div>}
        {data ? <div className="server-list">{filteredServers.map((server) => <ServerSection key={server.name} server={server} onCopy={copyLinks} copied={copied} />)}</div> : loading ? <div className="loading-panel"><span className="loader" />Loading work items from Azure DevOps…</div> : <div className="loading-panel muted">The dashboard will show your queue when the connection is ready.</div>}
        <footer><span>Data from Azure DevOps · CISI</span><span>QA Work Dashboard <i>·</i> Local preview</span></footer>
      </div>
    </main>
  );
}
