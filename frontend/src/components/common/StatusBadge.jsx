import { getStatusColor } from '../../utils/formatters';

export default function StatusBadge({ status }) {
  return (
    <span className={`status-badge ${getStatusColor(status)}`}>
      {status?.replace('_', ' ')}
    </span>
  );
}
