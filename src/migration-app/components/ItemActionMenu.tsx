import { actionsForScope, type ActionKey } from '../config/actionMatrix'

type Props = {
  allowed: ActionKey[]
  onAction: (key: ActionKey) => void
  dense?: boolean
}

export function ItemActionMenu({ allowed, onAction, dense }: Props) {
  const actions = actionsForScope('item').filter((a) => allowed.includes(a.key))
  return (
    <div className="flex flex-wrap gap-2" style={{ gap: dense ? 4 : 8 }}>
      {actions.map((a) => (
        <button key={a.key} type="button" className="mig-btn secondary" onClick={() => onAction(a.key)}>
          {a.label}
        </button>
      ))}
    </div>
  )
}
