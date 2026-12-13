import React from 'react'
import { CheckCircle2, Clock, ChefHat, PackageCheck, Bike, Home, XCircle } from 'lucide-react'

const STEPS = [
  { key: 'placed', label: 'Placed', icon: Clock },
  { key: 'accepted', label: 'Accepted', icon: CheckCircle2 },
  { key: 'preparing', label: 'Preparing', icon: ChefHat },
  { key: 'ready_for_pickup', label: 'Ready', icon: PackageCheck },
  { key: 'picked_up', label: 'Picked Up', icon: Bike },
  { key: 'out_for_delivery', label: 'On the Way', icon: Bike },
  { key: 'delivered', label: 'Delivered', icon: Home },
]

export default function OrderTimeline({ status }) {
  if (status === 'cancelled' || status === 'rejected') {
    return (
      <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs font-semibold">
        <XCircle className="w-4 h-4" />
        Order was {status}.
      </div>
    )
  }

  const normalized = status === 'assigned' ? 'ready_for_pickup' : status
  const activeIdx = STEPS.findIndex((s) => s.key === normalized)

  return (
    <div className="flex items-center justify-between gap-1 overflow-x-auto no-scrollbar py-2">
      {STEPS.map((step, idx) => {
        const Icon = step.icon
        const done = idx <= activeIdx
        const current = idx === activeIdx
        return (
          <div key={step.key} className="flex items-center flex-1 min-w-[68px] last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center border transition ${
                  current
                    ? 'bg-brand-500 border-brand-500 text-white ring-4 ring-brand-100'
                    : done
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              <span
                className={`text-[10px] mt-1 font-medium whitespace-nowrap ${
                  current ? 'text-brand-600 font-bold' : done ? 'text-navy-800' : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={`h-0.5 flex-1 mx-1 -mt-4 rounded ${
                  idx < activeIdx ? 'bg-emerald-400' : 'bg-slate-200'
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
