export function LoadingState({ label = 'Loading…' }) {
  return <div className="state-panel" role="status"><span className="spinner" />{label}</div>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state-panel state-error" role="alert">
      <span>{message}</span>
      {onRetry && <button className="button button-quiet" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">–</span>
      <h3>{title}</h3>
      <p>{message}</p>
      {action}
    </div>
  );
}

export function Notice({ notice, onDismiss }) {
  if (!notice) return null;
  return (
    <div className={`notice notice-${notice.type || 'success'}`} role="status">
      <span>{notice.message}</span>
      <button aria-label="Dismiss notification" onClick={onDismiss}>×</button>
    </div>
  );
}
