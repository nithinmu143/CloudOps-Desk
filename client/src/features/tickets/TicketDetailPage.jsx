import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import Icon from '../../components/Icons.jsx';
import { PriorityBadge, StatusBadge } from '../../components/Badges.jsx';
import { ErrorState, LoadingState } from '../../components/Feedback.jsx';
import TicketForm from './TicketForm.jsx';

export default function TicketDetailPage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const { setNotice } = useOutletContext();
  const [ticket, setTicket] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/tickets/${id}`);
      setTicket(data.ticket);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Ticket could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (isAdmin) api.get('/users').then(({ data }) => setUsers(data.users)).catch(() => setUsers([]));
  }, [isAdmin]);

  if (loading) return <LoadingState label="Loading ticket…" />;
  if (error || !ticket) return <ErrorState message={error || 'Ticket not found.'} onRetry={load} />;

  const assignedUser = users.find((person) => person._id === ticket.assignedTo);
  const isCreator = ticket.createdBy === user?.id;
  const isAssignee = ticket.assignedTo === user?.id;
  const canEdit = isAdmin || (isCreator && ticket.status === 'open');
  const canChangeStatus = isAdmin || (isAssignee && !['resolved', 'closed'].includes(ticket.status));
  const update = async (payload, successMessage) => {
    setSaving(true);
    setActionError('');
    try {
      const { data } = await api.patch(`/tickets/${id}`, payload);
      setTicket(data.ticket);
      setEditing(false);
      setNotice({ message: successMessage, type: 'success' });
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Ticket update failed.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-stack page-narrow">
      <div className="page-heading">
        <Link to="/tickets" className="back-link"><Icon name="chevron" size={16} /> Back to tickets</Link>
        <div className="detail-heading-row">
          <div><p className="eyebrow">TICKET · #{ticket.id.slice(-6).toUpperCase()}</p><h1>{ticket.title}</h1></div>
          {canEdit && !editing && <button className="button button-secondary" onClick={() => setEditing(true)}>Edit ticket</button>}
        </div>
        <div className="detail-badges"><StatusBadge status={ticket.status} /><PriorityBadge priority={ticket.priority} /><span className="category-label">{ticket.category}</span></div>
      </div>
      <section className="panel detail-panel">
        {actionError && <div className="form-error" role="alert">{actionError}</div>}
        {editing ? (
          <TicketForm
            initial={ticket}
            busy={saving}
            submitLabel="Save changes"
            onSubmit={(payload) => update(payload, 'Ticket details updated.')}
          />
        ) : (
          <>
            <div className="detail-section">
              <h2>Description</h2>
              <p className="ticket-description">{ticket.description}</p>
            </div>
            <div className="detail-meta-grid">
              <div><span>Created</span><b>{new Date(ticket.createdAt).toLocaleString()}</b></div>
              <div><span>Last updated</span><b>{new Date(ticket.updatedAt).toLocaleString()}</b></div>
              <div><span>Created by</span><b>{isCreator ? 'You' : `User ${ticket.createdBy.slice(-6)}`}</b></div>
              <div><span>Assigned to</span><b>{assignedUser?.name || (ticket.assignedTo ? `User ${ticket.assignedTo.slice(-6)}` : 'Unassigned')}</b></div>
              {ticket.resolvedAt && <div><span>Resolved</span><b>{new Date(ticket.resolvedAt).toLocaleString()}</b></div>}
            </div>
            {isAdmin && (
              <div className="admin-controls">
                <label className="field"><span>Assign to</span>
                  <select value={ticket.assignedTo || ''} disabled={saving} onChange={(event) => update({ assignedTo: event.target.value || null }, 'Ticket assignment updated.')}>
                    <option value="">Unassigned</option>
                    {users.map((person) => <option value={person._id} key={person._id}>{person.name} · {person.role}</option>)}
                  </select>
                </label>
                <label className="field"><span>Manage status</span>
                  <select value={ticket.status} disabled={saving} onChange={(event) => update({ status: event.target.value }, 'Ticket status updated.')}>
                    {['open', 'in_progress', 'resolved', 'closed'].map((status) => <option value={status} key={status}>{status.replace('_', ' ')}</option>)}
                  </select>
                </label>
              </div>
            )}
            {!isAdmin && canChangeStatus && (
              <div className="status-actions">
                {ticket.status === 'open' && <button className="button button-secondary" disabled={saving} onClick={() => update({ status: 'in_progress' }, 'Ticket marked in progress.')}>Start work</button>}
                <button className="button button-primary" disabled={saving} onClick={() => update({ status: 'resolved' }, 'Ticket marked resolved.')}>Mark resolved</button>
              </div>
            )}
          </>
        )}
      </section>
      <p className="permission-note">Changes are checked by the support service when submitted.</p>
    </div>
  );
}
