import type { ReactNode } from 'react'
export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) =>
  <div className={`rounded-2xl border border-[#232a38] bg-[#12161f] p-5 ${className}`}>{children}</div>
export const Badge = ({ children, tone = 'slate' }: { children: ReactNode; tone?: string }) => {
  const c: Record<string, string> = { slate: 'bg-slate-700/60 text-slate-200', green: 'bg-emerald-500/20 text-emerald-300',
    amber: 'bg-amber-500/20 text-amber-300', violet: 'bg-violet-500/20 text-violet-300', red: 'bg-red-500/20 text-red-300' }
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${c[tone] ?? c.slate}`}>{children}</span>
}
export const PhaseNote = ({ phase, text }: { phase: number; text: string }) =>
  <Card className="border-dashed"><p className="text-sm text-slate-300"><Badge tone="violet">Phase {phase}</Badge> <span className="ml-2">{text}</span></p></Card>
