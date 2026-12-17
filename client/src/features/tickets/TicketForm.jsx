import { useState } from 'react';

const categories = ['hardware', 'software', 'network', 'access', 'cloud', 'other'];
const priorities = ['low', 'medium', 'high', 'critical'];

export default function TicketForm({ initial = {}, onSubmit, submitLabel = 'Create ticket', busy = false }) {
  const [values, setValues] = useState({
    title: initial.title || '',
    description: initial.description || '',
    category: initial.category || 'software',
    priority: initial.priority || 'medium',
  });
  const [validation, setValidation] = useState('');

  const change = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const title = values.title.trim();
    const description = values.description.trim();
    if (title.length < 3 || title.length > 160) {
      setValidation('Title must be between 3 and 160 characters.');
      return;
    }
    if (description.length < 5 || description.length > 10000) {
      setValidation('Description must be between 5 and 10,000 characters.');
      return;
    }
    setValidation('');
    await onSubmit({ ...values, title, description });
  };

  return (
    <form className="ticket-form form-stack" onSubmit={submit}>
      {validation && <div className="form-error" role="alert">{validation}</div>}
      <label className="field">
        <span>Title <i>Required</i></span>
        <input autoFocus name="title" value={values.title} onChange={change} maxLength={160} minLength={3} required placeholder="Summarize the issue" />
        <small>3–160 characters</small>
      </label>
      <label className="field">
        <span>Description <i>Required</i></span>
        <textarea name="description" rows={6} value={values.description} onChange={change} maxLength={10000} minLength={5} required placeholder="Describe the issue and any steps already taken…" />
        <small>5–10,000 characters</small>
      </label>
      <div className="form-row">
        <label className="field">
          <span>Category</span>
          <select name="category" value={values.category} onChange={change} required>
            {categories.map((category) => <option key={category} value={category}>{category[0].toUpperCase() + category.slice(1)}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Priority</span>
          <select name="priority" value={values.priority} onChange={change} required>
            {priorities.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}
          </select>
        </label>
      </div>
      <div className="form-actions">
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}
