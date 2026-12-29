import { ACCESS_ROLE_LABEL, ACCESS_ROLE_SUMMARY } from '@/lib/access'
import { Hero, HubCard } from './components/site'
import { useRestrictedLinks } from './lib/useRestrictedLinks'

export default function SystemsPage() {
  const { access, links } = useRestrictedLinks()
  return (
    <>
      <Hero title="Systems" lead={access.role ? `${ACCESS_ROLE_LABEL[access.role]}: ${ACCESS_ROLE_SUMMARY[access.role]}` : undefined} />
      <section className="band tight">
        <div className="wrap hub">
          <h2>Your systems</h2>
          <div className="hub-grid hub-sys">
            {links.map(({ to, label, body, icon: I }) => (
              <HubCard key={to} to={to} title={label} body={body} icon={<I />} />
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
