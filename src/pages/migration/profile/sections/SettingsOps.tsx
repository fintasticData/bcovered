import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ACCOUNT } from '@/lib/routes'
import { adminApi } from '../../admin/adminApi'
import { loadProfileOps, saveProfileOpsSettings } from '../profileApi'
import { Status, useAction } from '../shared'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function SettingsOps() {
  const website = useAction()
  const profile = useAction()
  const news = useAction()
  const [assignees, setAssignees] = useState<{ id: string; full_name: string }[]>([])
  const [assignee, setAssignee] = useState('')
  const [privacyEmail, setPrivacyEmail] = useState('')
  const [days, setDays] = useState(30)
  const [allInOne, setAllInOne] = useState(true)
  const [retention, setRetention] = useState(365)
  const [newsOn, setNewsOn] = useState(true)
  const [photosOn, setPhotosOn] = useState(true)
  const [budget, setBudget] = useState('1')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let live = true
    Promise.all([adminApi.settings(), adminApi.assignees(), loadProfileOps()])
      .then(([settings, people, ops]) => {
        if (!live) return
        setAssignees(people)
        setAssignee(settings.assignee_member_id ?? '')
        setPrivacyEmail(settings.privacy_email ?? '')
        setNewsOn(settings.news_enabled)
        setPhotosOn(settings.news_images_enabled)
        setBudget(String(settings.news_daily_budget_usd ?? 1))
        const row = ops.settings as { quoteValidDays?: number; allInOneVisible?: boolean; documentRetentionDays?: number } | undefined
        setDays(row?.quoteValidDays ?? 30)
        setAllInOne(row?.allInOneVisible !== false)
        setRetention(row?.documentRetentionDays ?? 365)
      })
      .catch((err: Error) => { if (live) setLoadError(err.message) })
    return () => { live = false }
  }, [])

  const saveWebsite = (e: FormEvent) => {
    e.preventDefault()
    void website.run(async () => {
      const email = privacyEmail.trim()
      if (email && !EMAIL.test(email)) throw new Error('Enter a valid privacy email address.')
      if (!assignee) throw new Error('Choose who receives new enquiries.')
      await adminApi.saveSettings({ assignee_member_id: assignee, privacy_email: email || null })
    }, 'Website settings saved.', 'We could not save the website settings.')
  }

  const saveProfile = (e: FormEvent) => {
    e.preventDefault()
    void profile.run(() => saveProfileOpsSettings(days, allInOne, retention), 'Profile settings saved.', 'We could not save the profile settings.')
  }

  const saveNews = (e: FormEvent) => {
    e.preventDefault()
    void news.run(async () => {
      const daily = Number(budget)
      if (!Number.isFinite(daily) || daily < 0 || daily > 10) throw new Error('Daily cost limit must be between 0 and 10.')
      await adminApi.saveSettings({ news_enabled: newsOn, news_images_enabled: photosOn, news_daily_budget_usd: daily })
    }, 'News settings saved.', 'We could not save the news settings.')
  }

  return (
    <div className="bcp-stack">
      {loadError ? <Status message={loadError} failed /> : null}

      <form className="bcp-card bcp-card--padded bcp-form" onSubmit={saveWebsite}>
        <h2>Website enquiries</h2>
        <p className="bcp-muted">Who receives new website forms, and the privacy contact shown on the site.</p>
        <div className="bcp-field">
          <label htmlFor="bcp-assignee">New enquiries go to</label>
          <select id="bcp-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Choose a team member</option>
            {assignees.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        </div>
        <div className="bcp-field">
          <label htmlFor="bcp-privacy">Privacy email</label>
          <input id="bcp-privacy" type="email" value={privacyEmail} onChange={(e) => setPrivacyEmail(e.target.value)} placeholder="privacy@example.co.za" />
        </div>
        <button type="submit" className="bcp-button" disabled={website.busy}>Save website settings</button>
        <Status message={website.message} failed={website.failed} />
      </form>

      <form className="bcp-card bcp-card--padded bcp-form" onSubmit={saveProfile}>
        <h2>Quotes and documents</h2>
        <p className="bcp-muted">How long quotes stay visible, whether all-in-one appears on My items, and how long documents are kept.</p>
        <div className="bcp-field">
          <label htmlFor="bcp-quote-days">Quote validity (days)</label>
          <input id="bcp-quote-days" type="number" min={1} max={90} value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </div>
        <label className="bcp-toggle">
          <input type="checkbox" checked={allInOne} onChange={(e) => setAllInOne(e.target.checked)} />
          Show all-in-one on My items
        </label>
        <div className="bcp-field">
          <label htmlFor="bcp-retain">Document retention (days)</label>
          <input id="bcp-retain" type="number" min={30} max={3650} value={retention} onChange={(e) => setRetention(Number(e.target.value))} />
        </div>
        <button type="submit" className="bcp-button" disabled={profile.busy}>Save quote settings</button>
        <Status message={profile.message} failed={profile.failed} />
      </form>

      <form className="bcp-card bcp-card--padded bcp-form" onSubmit={saveNews}>
        <h2>News generator</h2>
        <p className="bcp-muted">Daily news can run automatically. Topics stay on Website admin.</p>
        <label className="bcp-toggle">
          <input type="checkbox" checked={newsOn} onChange={(e) => setNewsOn(e.target.checked)} />
          Run automatically every day
        </label>
        <label className="bcp-toggle">
          <input type="checkbox" checked={photosOn} onChange={(e) => setPhotosOn(e.target.checked)} />
          Generate a thumbnail for each new article
        </label>
        <div className="bcp-field">
          <label htmlFor="bcp-news-budget">Daily cost limit (USD)</label>
          <input id="bcp-news-budget" type="number" min={0} max={10} step={0.05} value={budget} onChange={(e) => setBudget(e.target.value)} />
        </div>
        <button type="submit" className="bcp-button" disabled={news.busy}>Save news settings</button>
        <Status message={news.message} failed={news.failed} />
      </form>

      <nav className="bcp-settings-links" aria-label="Admin queues">
        <Link to={`${ACCOUNT}/website`}>Website admin</Link>
        <Link to={`${ACCOUNT}/profile-ops`}>Profile records</Link>
        <Link to={`${ACCOUNT}/mail`}>Desk mail</Link>
      </nav>
    </div>
  )
}
