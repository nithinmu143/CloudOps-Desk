import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import api, { getErrorMessage } from '../../services/api.js';
import Icon from '../../components/Icons.jsx';
import TicketForm from './TicketForm.jsx';

export default function CreateTicketPage() {
  const navigate = useNavigate();
  const { setNotice } = useOutletContext();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (payload) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/tickets', payload);
      setNotice({ message: 'Ticket created successfully.', type: 'success' });
      navigate(`/tickets/${data.ticket.id}`);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not create ticket.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-stack page-narrow">
      <div className="page-heading">
        <Link to="/tickets" className="back-link"><Icon name="chevron" size={16} /> Back to tickets</Link>
        <p className="eyebrow">NEW REQUEST</p>
        <h1>Create a ticket</h1>
        <p className="page-subtitle">Tell us what’s happening and we’ll get the right team on it.</p>
      </div>
      <section className="panel form-panel">
        {error && <div className="form-error" role="alert">{error}</div>}
        <TicketForm onSubmit={submit} busy={busy} submitLabel="Submit ticket" />
      </section>
      <div className="form-note"><span className="online-dot" /> Your request will be visible to you and the support team.</div>
    </div>
  );
}
