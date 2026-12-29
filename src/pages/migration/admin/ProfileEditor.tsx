import { useMutation } from '@tanstack/react-query'
import { blocksOf, CATEGORIES, hasProfile, HIGHLIGHT_ICONS, normaliseProfile, unsupportedFigures, type ArticleProfile, type Category, type HighlightIcon } from '../lib/articleProfile'
import { adminApi } from './adminApi'
import { Problem } from './Problem'

type Text = { title: string; excerpt: string; body: string }

export const toDraft = (raw: unknown, a: Text): ArticleProfile => {
  const p = normaliseProfile(raw, a)
  return hasProfile(raw) ? p : { ...p, big_picture: '' }
}

/** What gets stored: nothing when the profile is still empty. */
export function toStored(p: ArticleProfile, a: Text): Partial<ArticleProfile> {
  const empty = !p.big_picture.trim() && !p.facts.length && !p.highlights.length && !p.audience.length && !p.checklist.length
  return empty ? {} : normaliseProfile(p, a)
}

const lines = (s: string) => s.split('\n')

export function ProfileEditor({ value, onChange, article }: { value: ArticleProfile; onChange: (p: ArticleProfile) => void; article: Text }) {
  const set = (patch: Partial<ArticleProfile>) => onChange({ ...value, ...patch })
  const make = useMutation({ mutationFn: () => adminApi.draftProfile(article), onSuccess: onChange })
  const stale = value.blocks !== blocksOf(article.body).length
  const figures = unsupportedFigures(value, article)
  const patchAt = <K extends 'facts' | 'highlights' | 'sections'>(k: K, i: number, patch: Partial<ArticleProfile[K][number]>) =>
    set({ [k]: value[k].map((x, n) => (n === i ? { ...x, ...patch } : x)) } as Partial<ArticleProfile>)
  const drop = (k: 'facts' | 'highlights', i: number) => set({ [k]: value[k].filter((_, n) => n !== i) } as Partial<ArticleProfile>)

  return (
    <details className="wa-profile">
      <summary>At-a-glance profile{value.highlights.length ? ` (${value.highlights.length} highlights)` : ' (not set)'}</summary>
      <div className="wa-form" style={{ marginTop: '.75rem' }}>
        <div className="wa-row">
          <button type="button" className="mig-btn mig-btn-ghost" disabled={make.isPending} onClick={() => make.mutate()}>
            {make.isPending ? 'Creating profile…' : value.highlights.length ? 'Regenerate from article' : 'Create from article'}
          </button>
          {make.isSuccess && <span className="wa-meta" role="status">New profile loaded. Save to keep it.</span>}
        </div>
        <Problem error={make.error} />
        {stale && <p className="field-error">The article layout has changed. Regenerate the profile so its sections line up.</p>}
        {figures.length > 0 && <p className="field-error">These figures are not in the article: {figures.join(', ')}.</p>}

        <div>
          <label className="field-label" htmlFor="pf-cat">Category</label>
          <select id="pf-cat" className="field" value={value.category} onChange={(e) => set({ category: e.target.value as Category })}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="pf-big">The big picture</label>
          <textarea id="pf-big" className="field" rows={2} maxLength={280} value={value.big_picture} onChange={(e) => set({ big_picture: e.target.value })} />
        </div>

        <fieldset>
          <legend className="field-label">Key facts</legend>
          {value.facts.map((f, i) => (
            <div key={i} className="wa-pf-row">
              <input className="field" aria-label={`Fact ${i + 1} figure`} placeholder="44%" maxLength={18} value={f.value} onChange={(e) => patchAt('facts', i, { value: e.target.value })} />
              <input className="field" aria-label={`Fact ${i + 1} label`} placeholder="What the figure means" maxLength={90} value={f.label} onChange={(e) => patchAt('facts', i, { label: e.target.value })} />
              <button type="button" className="mig-auth-link" onClick={() => drop('facts', i)}>Remove</button>
            </div>
          ))}
          {value.facts.length < 4 && <button type="button" className="mig-auth-link" onClick={() => set({ facts: [...value.facts, { value: '', label: '' }] })}>Add fact</button>}
        </fieldset>

        <fieldset>
          <legend className="field-label">Highlights</legend>
          {value.highlights.map((h, i) => (
            <div key={i} className="wa-pf-card">
              <input className="field" aria-label={`Highlight ${i + 1} headline`} placeholder="Headline" maxLength={70} value={h.title} onChange={(e) => patchAt('highlights', i, { title: e.target.value })} />
              <textarea className="field" rows={2} aria-label={`Highlight ${i + 1} text`} placeholder="One sentence" maxLength={200} value={h.text} onChange={(e) => patchAt('highlights', i, { text: e.target.value })} />
              <div className="wa-pf-row">
                <select className="field" aria-label={`Highlight ${i + 1} icon`} value={h.icon} onChange={(e) => patchAt('highlights', i, { icon: e.target.value as HighlightIcon })}>
                  {HIGHLIGHT_ICONS.map((x) => <option key={x}>{x}</option>)}
                </select>
                <select className="field" aria-label={`Highlight ${i + 1} section`} value={h.section} onChange={(e) => patchAt('highlights', i, { section: Number(e.target.value) })}>
                  <option value={-1}>No linked section</option>
                  {value.sections.map((s, n) => <option key={n} value={n}>{n + 1}. {s.title}</option>)}
                </select>
                <button type="button" className="mig-auth-link" onClick={() => drop('highlights', i)}>Remove</button>
              </div>
            </div>
          ))}
          {value.highlights.length < 5 && <button type="button" className="mig-auth-link" onClick={() => set({ highlights: [...value.highlights, { icon: 'document', title: '', text: '', section: -1 }] })}>Add highlight</button>}
        </fieldset>

        <div>
          <label className="field-label" htmlFor="pf-who">Who this affects (one per line)</label>
          <textarea id="pf-who" className="field" rows={3} value={value.audience.join('\n')} onChange={(e) => set({ audience: lines(e.target.value) })} />
        </div>
        <div>
          <label className="field-label" htmlFor="pf-check">Worth checking (one per line)</label>
          <textarea id="pf-check" className="field" rows={4} value={value.checklist.join('\n')} onChange={(e) => set({ checklist: lines(e.target.value) })} />
        </div>

        <fieldset>
          <legend className="field-label">Sections</legend>
          {value.sections.map((s, i) => (
            <div key={s.start} className="wa-pf-card">
              <input className="field" aria-label={`Section ${i + 1} title`} maxLength={90} value={s.title} onChange={(e) => patchAt('sections', i, { title: e.target.value })} />
              <textarea className="field" rows={2} aria-label={`Section ${i + 1} summary`} maxLength={220} value={s.summary} onChange={(e) => patchAt('sections', i, { summary: e.target.value })} />
            </div>
          ))}
        </fieldset>
      </div>
    </details>
  )
}
