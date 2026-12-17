import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import api, { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import Icon from '../../components/Icons.jsx';
import { PriorityBadge, StatusBadge } from '../../components/Badges.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/Feedback.jsx';

const cards = [
  { key: 'total', label: 'Total tickets', icon: 'ticket', tone: 'blue' },
  { key: 'open', label: 'Open', icon: 'clock', tone: 'amber' },
  { key: 'in_progress', label: 'In progress', icon: 'refresh', tone: 'violet' },
  { key: 'resolved', label: 'Resolved', icon: 'grid', tone: 'green' },
  { key: 'closed', label: 'Closed', icon: 'close', tone: 'slate' },
  { key: 'critical', label: 'Critical priority', icon: 'ticket', tone: 'red' },
];

function shortId(id) {
  return id ? `User ${id.slice(-6)}` : 'Unassigned';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { setNotice } = useOutletContext();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/dashboard/stats');
      setStats(data.stats);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Dashboard data could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (setNotice) setNotice(null);
  }, [setNotice]);

  return (
    <div className="page-stack">
      <div className="page-heading heading-row">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Good day, {user?.name?.split(' ')[0]}</h1>
          <p className="page-subtitle">Here’s what’s happening across your support queue.</p>
        </div>
        <button className="button button-secondary" onClick={load} disabled={loading}><Icon name="refresh" size={17} /> Refresh</button>
      </div>
      {loading ? <LoadingState label="Loading your dashboard…" /> : error ? <ErrorState message={error} onRetry={load} /> : (
        <>
          <div className="stats-grid">
            {cards.map((card) => (
              <article className="stat-card" key={card.key}>
                <div className={`stat-icon tone-${card.tone}`}><Icon name={card.icon} size={19} /></div>
                <span className="stat-label">{card.label}</span>
                <strong className="stat-value">{stats?.[card.key] ?? 0}</strong>
                <span className="stat-foot">{card.key === 'total' ? 'Visible to you' : 'Current tickets'}</span>
              </article>
            ))}
          </div>
          <div className="dashboard-grid">
            <section className="panel priority-panel">
              <div className="panel-heading">
                <div><h2>Priority distribution</h2><p>Tickets grouped by urgency</p></div>
                <span className="panel-icon"><Icon name="grid" size={18} /></span>
              </div>
              <div className="priority-list">
                {['critical', 'high', 'medium', 'low'].map((priority) => {
                  const count = stats?.priorityDistribution?.[priority] || 0;
                  const total = stats?.total || 0;
                  return (
                    <div className="priority-row" key={priority}>
                      <div className="priority-row-top"><PriorityBadge priority={priority} /><strong>{count}</strong></div>
                      <div className="progress-track"><span className={`progress-fill fill-${priority}`} style={{ width: `${total ? Math.max((count / total) * 100, count ? 4 : 0) : 0}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </section>
            <section className="panel recent-panel">
              <div className="panel-heading">
                <div><h2>Recent tickets</h2><p>Your latest support activity</p></div>
                <Link to="/tickets" className="text-link">View all <Icon name="chevron" size={15} /></Link>
              </div>
              {!stats?.recentTickets?.length ? (
                <EmptyState title="No tickets yet" message="Create a ticket to start tracking support work." action={<Link className="button button-primary" to="/tickets/new">Create ticket</Link>} />
              ) : (
                <div className="recent-list">
                  {stats.recentTickets.map((ticket) => (
                    <Link className="recent-item" to={`/tickets/${ticket.id}`} key={ticket.id}>
                      <span className="recent-mark"><Icon name="ticket" size={17} /></span>
                      <span className="recent-copy"><b>{ticket.title}</b><small>{ticket.category} · {new Date(ticket.createdAt).toLocaleDateString()}</small></span>
                      <span className="recent-badges"><PriorityBadge priority={ticket.priority} /><StatusBadge status={ticket.status} /></span>
                      <Icon name="chevron" size={17} className="muted-icon" />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
          <div className="dashboard-footer"><span className="online-dot" /> Statistics reflect tickets visible to your account.</div>
        </>
      )}
    </div>
  );
}
