import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import api, { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import Icon from '../../components/Icons.jsx';
import { PriorityBadge, StatusBadge } from '../../components/Badges.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/Feedback.jsx';

const statuses = ['open', 'in_progress', 'resolved', 'closed'];
const priorities = ['low', 'medium', 'high', 'critical'];
const categories = ['hardware', 'software', 'network', 'access', 'cloud', 'other'];

function displayAssignee(ticket, usersById, isAdmin) {
  if (!ticket.assignedTo) return <span className="unassigned">Unassigned</span>;
  const user = usersById[ticket.assignedTo];
  if (user) return <span className="assignee-cell"><span className="avatar avatar-small">{user.name.slice(0, 1)}</span>{user.name}</span>;
  return <span className="assignee-cell">{isAdmin ? ticket.assignedTo : `User ${ticket.assignedTo.slice(-6)}`}</span>;
}

export default function TicketsPage() {
  const { isAdmin } = useAuth();
  const { setNotice } = useOutletContext();
  const [filters, setFilters] = useState({ q: '', status: '', priority: '', category: '', sort: 'createdAt', order: 'desc' });
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [usersById, setUsersById] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTickets = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const params = { ...filters, page, limit: 10 };
      Object.keys(params).forEach((key) => params[key] === '' && delete params[key]);
      const { data } = await api.get('/tickets', { params });
      setTickets(data.tickets);
      setPagination(data.pagination);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Tickets could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { loadTickets(1); }, [loadTickets]);
  useEffect(() => {
    if (!isAdmin) return;
    api.get('/users').then(({ data }) => {
      setUsersById(Object.fromEntries(data.users.map((user) => [user._id, user])));
    }).catch(() => setUsersById({}));
  }, [isAdmin]);

  const updateFilter = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  const resetFilters = () => setFilters({ q: '', status: '', priority: '', category: '', sort: 'createdAt', order: 'desc' });
  const toggleOrder = () => setFilters((current) => ({ ...current, order: current.order === 'desc' ? 'asc' : 'desc' }));

  return (
    <div className="page-stack">
      <div className="page-heading heading-row">
        <div><p className="eyebrow">SUPPORT QUEUE</p><h1>Tickets</h1><p className="page-subtitle">Track and manage your support requests.</p></div>
        <Link className="button button-primary" to="/tickets/new"><Icon name="plus" size={18} /> New ticket</Link>
      </div>
      <section className="panel ticket-panel">
        <div className="ticket-toolbar">
          <label className="search-field">
            <Icon name="search" size={18} />
            <input aria-label="Search tickets" name="q" value={filters.q} onChange={updateFilter} placeholder="Search tickets…" />
            {filters.q && <button aria-label="Clear search" onClick={() => setFilters((current) => ({ ...current, q: '' }))}>×</button>}
          </label>
          <label className="compact-select"><span className="sr-only">Filter by status</span><select name="status" value={filters.status} onChange={updateFilter}><option value="">All statuses</option>{statuses.map((value) => <option value={value} key={value}>{value.replace('_', ' ')}</option>)}</select></label>
          <label className="compact-select"><span className="sr-only">Filter by priority</span><select name="priority" value={filters.priority} onChange={updateFilter}><option value="">All priorities</option>{priorities.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="compact-select"><span className="sr-only">Filter by category</span><select name="category" value={filters.category} onChange={updateFilter}><option value="">All categories</option>{categories.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="compact-select sort-select"><span className="sr-only">Sort tickets</span><select name="sort" value={filters.sort} onChange={updateFilter}><option value="createdAt">Newest first</option><option value="updatedAt">Recently updated</option><option value="priority">Priority</option><option value="status">Status</option><option value="title">Title</option></select></label>
          <button className="button button-quiet reset-button" aria-label={`Sort ${filters.order === 'desc' ? 'ascending' : 'descending'}`} onClick={toggleOrder}>{filters.order === 'desc' ? '↓' : '↑'}</button>
          <button className="button button-quiet reset-button" onClick={resetFilters}>Reset</button>
        </div>
        {loading ? <LoadingState label="Loading tickets…" /> : error ? <ErrorState message={error} onRetry={() => loadTickets(pagination.page)} /> : tickets.length === 0 ? (
          <EmptyState title="No tickets found" message={filters.q || filters.status || filters.priority || filters.category ? 'Try adjusting your search or filters.' : 'Your queue is clear. Create a ticket when you need support.'} action={filters.q || filters.status || filters.priority || filters.category ? <button className="button button-secondary" onClick={resetFilters}>Clear filters</button> : <Link className="button button-primary" to="/tickets/new">Create ticket</Link>} />
        ) : (
          <>
            <div className="table-scroll">
              <table className="ticket-table">
                <thead><tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Status</th><th>Created</th><th>Assignee</th><th /></tr></thead>
                <tbody>
                  {tickets.map((ticket) => (
                    <tr key={ticket.id}>
                      <td><Link className="ticket-title-link" to={`/tickets/${ticket.id}`}><span className="ticket-row-icon"><Icon name="ticket" size={17} /></span><span><b>{ticket.title}</b><small>#{ticket.id.slice(-6).toUpperCase()}</small></span></Link></td>
                      <td><span className="category-label">{ticket.category}</span></td>
                      <td><PriorityBadge priority={ticket.priority} /></td>
                      <td><StatusBadge status={ticket.status} /></td>
                      <td className="date-cell">{new Date(ticket.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                      <td>{displayAssignee(ticket, usersById, isAdmin)}</td>
                      <td><Link className="row-arrow" aria-label={`View ${ticket.title}`} to={`/tickets/${ticket.id}`}><Icon name="chevron" size={16} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-footer">
              <span>Showing <b>{pagination.total ? (pagination.page - 1) * pagination.limit + 1 : 0}–{Math.min(pagination.page * pagination.limit, pagination.total)}</b> of <b>{pagination.total}</b> tickets</span>
              <div className="pagination">
                <button className="button button-secondary button-small" disabled={pagination.page <= 1} onClick={() => loadTickets(pagination.page - 1)}>Previous</button>
                <span>Page {pagination.page} of {Math.max(pagination.pages, 1)}</span>
                <button className="button button-secondary button-small" disabled={pagination.page >= pagination.pages} onClick={() => loadTickets(pagination.page + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
