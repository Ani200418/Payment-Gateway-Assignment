import { CircleCheck, CircleX, Clock, LoaderCircle } from 'lucide-react';
import { TX_STATUS } from '../utils/transactionUtils';

const CONFIG = {
  [TX_STATUS.SUCCESS]: { label: 'Successful', Icon: CircleCheck },
  [TX_STATUS.FAILED]: { label: 'Failed', Icon: CircleX },
  [TX_STATUS.TIMEOUT]: { label: 'Timed out', Icon: Clock },
  [TX_STATUS.PROCESSING]: { label: 'Processing', Icon: LoaderCircle },
};

export default function StatusBadge({ status }) {
  const config = CONFIG[status];
  if (!config) return null;
  const { label, Icon } = config;
  return (
    <span className={`badge badge--${status}`}>
      <Icon size={14} aria-hidden="true" className={status === TX_STATUS.PROCESSING ? 'spin' : undefined} />
      {label}
    </span>
  );
}
