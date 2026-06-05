import type { HealthStatus } from '../hooks/useHealth'

interface StatusBadgeProps {
  status: HealthStatus
}

const config: Record<HealthStatus, { label: string; dot: string; pill: string }> = {
  loading: {
    label: 'Checking…',
    dot: 'animate-pulse bg-yellow-500',
    pill: 'bg-yellow-50 text-yellow-800 border border-yellow-200',
  },
  ok: {
    label: 'Online',
    dot: 'bg-green-500',
    pill: 'bg-green-50 text-green-800 border border-green-200',
  },
  error: {
    label: 'Unreachable',
    dot: 'bg-red-500',
    pill: 'bg-red-50 text-red-800 border border-red-200',
  },
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const { label, dot, pill } = config[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide ${pill}`}
    >
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  )
}
