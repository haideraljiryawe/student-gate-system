import type { ApprovalOut } from '../types/request'

interface Props {
  approvals: ApprovalOut[]
}

function stepLabel(approval: ApprovalOut): string {
  const { step_key, approver_role, faculty } = approval
  if (step_key === 'instructor_marks') return 'Course Instructor (Marks)'
  if (step_key === 'registrar_enter') return 'Registrar — Enter'
  if (step_key === 'registrar_confirm') return 'Registrar — Confirm'
  const base = approver_role.charAt(0).toUpperCase() + approver_role.slice(1)
  return faculty ? `${base} (${faculty})` : base
}

function dotClass(decision: string): string {
  if (decision === 'approved')
    return 'bg-green-500 border-green-500 text-white'
  if (decision === 'rejected')
    return 'bg-red-500 border-red-500 text-white'
  return 'bg-white border-gray-300 text-gray-400'
}

function lineClass(decision: string): string {
  if (decision === 'approved') return 'bg-green-200'
  if (decision === 'rejected') return 'bg-red-200'
  return 'bg-gray-200'
}

function badgeClass(decision: string): string {
  if (decision === 'approved')
    return 'bg-green-50 text-green-700 border border-green-200'
  if (decision === 'rejected')
    return 'bg-red-50 text-red-700 border border-red-200'
  return 'bg-gray-100 text-gray-500 border border-gray-200'
}

function decisionIcon(decision: string): string {
  if (decision === 'approved') return '✓'
  if (decision === 'rejected') return '✗'
  return '○'
}

export default function ApprovalStepper({ approvals }: Props) {
  const sorted = [...approvals].sort((a, b) => a.sequence_order - b.sequence_order)

  if (!sorted.length) {
    return <p className="text-sm text-gray-400 italic">No approval steps recorded yet.</p>
  }

  return (
    <div className="flex flex-col">
      {sorted.map((step, i) => {
        const isLast = i === sorted.length - 1
        return (
          <div key={i} className="flex gap-4">
            {/* Dot + connector line */}
            <div className="flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-full border-2 flex items-center justify-center flex-shrink-0 text-xs font-bold transition-colors ${dotClass(step.decision)}`}
              >
                {decisionIcon(step.decision)}
              </div>
              {!isLast && (
                <div className={`w-0.5 flex-1 min-h-[20px] mt-1 mb-0 ${lineClass(step.decision)}`} />
              )}
            </div>

            {/* Step details */}
            <div className="pb-5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <span className="text-sm font-semibold text-gray-900">
                  {stepLabel(step)}
                </span>
                <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${badgeClass(step.decision)}`}>
                  {step.decision}
                </span>
              </div>
              {step.approver_name && step.decision !== 'pending' && (
                <p className="text-xs text-gray-500">{step.approver_name}</p>
              )}
              {step.comment && (
                <p className="text-xs text-gray-600 mt-0.5 italic">"{step.comment}"</p>
              )}
              {step.decided_at && (
                <p className="text-xs text-gray-400 mt-0.5">
                  {new Date(step.decided_at).toLocaleString()}
                </p>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
