import { AppWindow, BriefcaseBusiness, MessageCircle } from 'lucide-react'
import { Hero, HubCard } from './components/site'
import { OTHER_GROUPS } from './content/website'

const ICONS = { business: BriefcaseBusiness, ava: MessageCircle, app: AppWindow }

export default function OtherPage() {
  return (
    <>
      <Hero title="Other" lead="More from BCovered, including business cover and helpful tools." />
      <section className="band tight">
        <div className="wrap">
          {OTHER_GROUPS.map((g) => (
            <div key={g.title} className="hub">
              <h2>{g.title}</h2>
              <div className={`hub-grid${g.links.length === 1 ? ' one' : ''}`}>
                {g.links.map((l) => {
                  const I = ICONS[l.icon]
                  return <HubCard key={l.to} to={l.to} title={l.title} body={l.body} icon={<I />} />
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
