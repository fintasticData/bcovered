import { useState, type FormEvent } from 'react'
import { usePets } from '../PetsSession'
import { EnquiryForm } from './EnquiryForm'
import { AreaField, Notice, SelectField, useAction } from './ui'

/** Broker assistance: a task on the pet for signed-in customers, otherwise a website enquiry. */
export function AssistForm({ topic, petId, context, onDone }: { topic: string; petId?: string; context?: string; onDone?: () => void }) {
  const { api, household, refresh } = usePets()
  const pets = household?.pets ?? []
  const [chosen, setChosen] = useState(petId ?? pets[0]?.id ?? '')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState<{ reference: string; replayed: boolean } | null>(null)
  const action = useAction()

  if (!api || !pets.length) return <EnquiryForm interest={`Pet insurance · ${topic}`} context={context} />

  if (done)
    return (
      <div className="mig-form">
        <Notice tone="success">
          {done.replayed ? 'A broker already has this request.' : 'Your request has been sent to a broker.'} Reference {done.reference}.
        </Notice>
        {onDone && <button type="button" className="mig-btn mig-btn-navy" onClick={onDone}>Continue</button>}
      </div>
    )

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void action.run(async () => {
      setDone(await api.assist(chosen, topic, [context, message].filter(Boolean).join('\n')))
      await refresh()
    })
  }

  return (
    <form className="mig-form" onSubmit={submit}>
      {household?.broker && <p className="pets-fine">Your broker is {household.broker.name}.</p>}
      {context && <p className="pets-fine">{context}</p>}
      {!petId && pets.length > 1 && <SelectField label="Pet" value={chosen} onChange={setChosen} options={pets.map((p) => [p.id, p.name])} />}
      <AreaField label="What would you like help with?" value={message} onChange={setMessage} />
      {action.error && <Notice tone="error">{action.error}</Notice>}
      <div><button className="mig-btn mig-btn-navy" disabled={action.busy}>{action.busy ? 'Sending…' : 'Send to broker'}</button></div>
    </form>
  )
}
