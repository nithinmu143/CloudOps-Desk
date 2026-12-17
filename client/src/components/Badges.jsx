const labels = {
  in_progress: 'In progress',
};

export function StatusBadge({ status }) {
  return <span className={`badge badge-status status-${status}`}>{labels[status] || status?.replaceAll('_', ' ')}</span>;
}

export function PriorityBadge({ priority }) {
  return <span className={`badge badge-priority priority-${priority}`}>{priority}</span>;
}
