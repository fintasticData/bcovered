import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArticleBody } from '../components/ArticleBody'
import { websiteImage } from '../content/assets'
import { articleHref } from '../content/seo'
import type { NewsSource } from '../lib/websiteApi'
import { adminApi, when, type Article, type ArticleStatus, type ImageMeta, type Settings } from './adminApi'
import { Problem } from './Problem'
import { ProfileEditor, toDraft, toStored } from './ProfileEditor'

const STATUS: Record<ArticleStatus, string> = { draft: 'Draft', held: 'Held for editing', published: 'Published', unpublished: 'Unpublished' }
const IMAGES = Array.from({ length: 12 }, (_, i) => websiteImage(`news-${i + 1}.webp`))
const ARTICLES = ['website-admin', 'articles']
const PHOTO_WAIT_MS = 3 * 60_000
/** A freshly generated article that is still waiting for its own image. */
const awaitingPhoto = (a: Article) => a.origin === 'generated' && !a.image_meta?.url && IMAGES.includes(a.image_url ?? '') && Date.now() - Date.parse(a.created_at) < PHOTO_WAIT_MS

const slugify = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '') || 'article'
const sourcesToText = (s: NewsSource[]) => s.map((x) => `${x.title} | ${x.url}`).join('\n')
function textToSources(t: string): NewsSource[] {
  return t.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const cut = l.lastIndexOf('|')
    const url = (cut >= 0 ? l.slice(cut + 1) : l).trim()
    if (!/^https?:\/\/\S+$/.test(url)) throw new Error(`Check the source link: ${l}`)
    return { title: cut >= 0 ? l.slice(0, cut).trim() || url : url, url }
  })
}

function Generator({ onOpen }: { onOpen: (id: string) => void }) {
  const qc = useQueryClient()
  const settings = useQuery({ queryKey: ['website-admin', 'settings'], queryFn: adminApi.settings })
  const runs = useQuery({ queryKey: ['website-admin', 'runs'], queryFn: adminApi.runs })
  const run = useMutation({
    mutationFn: adminApi.runGenerator,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ARTICLES })
      void qc.invalidateQueries({ queryKey: ['website-admin', 'runs'] })
      void qc.invalidateQueries({ queryKey: ['website'] })
    },
    onSuccess: (r) => r.article && onOpen(r.article.id),
  })
  return (
    <div className="wa-card" style={{ marginBottom: '1.25rem' }}>
      <div className="wa-row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 className="mig-account-h">Daily news generator</h2>
          <p className="wa-meta">{settings.data ? (settings.data.news_enabled ? 'Runs every day at 06:00 SAST.' : 'Switched off.') : 'Loading…'}</p>
        </div>
        <button type="button" className="mig-btn mig-btn-navy" disabled={run.isPending} onClick={() => run.mutate()}>
          {run.isPending ? 'Researching and writing…' : 'Run generator now'}
        </button>
      </div>
      {run.isPending && <p className="mig-account-note" role="status">This can take a minute or two.</p>}
      <Problem error={run.error} />
      {run.data && (
        <p className={run.data.article ? 'mig-auth-ok' : 'field-error'} role="status">
          {run.data.article ? `${run.data.article.status === 'published' ? 'Published' : 'Held for editing'}: ${run.data.article.title}${run.data.image_pending ? '. Its image is being made and will appear shortly.' : ''}` : run.data.message}
        </p>
      )}
      <details style={{ marginTop: '.75rem' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Generator settings and recent runs</summary>
        {settings.data && <GeneratorSettings initial={settings.data} />}
        <Problem error={settings.error ?? runs.error} />
        <ul style={{ listStyle: 'none', padding: 0, marginTop: '1rem' }}>
          {(runs.data ?? []).map((r) => (
            <li key={r.id} className="wa-meta" style={{ padding: '.25rem 0' }}>
              {when(r.created_at)} · {r.status} · ${Number(r.cost_usd).toFixed(3)} · {r.summary}
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}

function GeneratorSettings({ initial }: { initial: Settings }) {
  const qc = useQueryClient()
  const [on, setOn] = useState(initial.news_enabled)
  const [photos, setPhotos] = useState(initial.news_images_enabled)
  const [topics, setTopics] = useState(initial.news_topics.join('\n'))
  const [budget, setBudget] = useState(String(initial.news_daily_budget_usd))
  const m = useMutation({
    mutationFn: () => {
      const list = topics.split('\n').map((t) => t.trim()).filter(Boolean)
      const b = Number(budget)
      if (!list.length) throw new Error('Add at least one topic.')
      if (!(b >= 0 && b <= 10)) throw new Error('Set a daily limit between $0 and $10.')
      return adminApi.saveSettings({ news_enabled: on, news_images_enabled: photos, news_topics: list, news_daily_budget_usd: b })
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['website-admin', 'settings'] }),
  })
  return (
    <form className="wa-form" style={{ marginTop: '1rem', maxWidth: 640 }} onSubmit={(e) => { e.preventDefault(); m.mutate() }}>
      <label className="wa-row">
        <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> Run automatically every day
      </label>
      <label className="wa-row">
        <input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} /> Generate a thumbnail for each new article
      </label>
      <div>
        <label className="field-label" htmlFor="gen-topics">Topics (one per line)</label>
        <textarea id="gen-topics" className="field" rows={6} value={topics} onChange={(e) => setTopics(e.target.value)} />
      </div>
      <div>
        <label className="field-label" htmlFor="gen-budget">Daily cost limit (USD)</label>
        <input id="gen-budget" type="number" min={0} max={10} step={0.05} className="field" value={budget} onChange={(e) => setBudget(e.target.value)} />
      </div>
      <Problem error={m.error} />
      {m.isSuccess && <p className="mig-auth-ok" role="status">Generator settings saved.</p>}
      <div className="wa-row">
        <button className="mig-btn mig-btn-navy" type="submit" disabled={m.isPending}>{m.isPending ? 'Saving…' : 'Save generator settings'}</button>
      </div>
    </form>
  )
}

function Editor({ article, taken, onSaved, photoPending }: { article: Article | null; taken: Set<string>; onSaved: (id: string) => void; photoPending: boolean }) {
  const qc = useQueryClient()
  const [title, setTitle] = useState(article?.title ?? '')
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? '')
  const [body, setBody] = useState(article?.body ?? '')
  const [image, setImageState] = useState(article?.image_url ?? IMAGES[0])
  const [imageEdited, setImageEdited] = useState(false)
  const [metas, setMetas] = useState<ImageMeta[]>([])
  const [photoOpen, setPhotoOpen] = useState(false)
  const [photoNote, setPhotoNote] = useState('')
  const [seen, setSeen] = useState<string[]>([])
  const setImage = (u: string) => {
    setSeen((s) => [...new Set([...s, image, u])])
    setImageState(u)
    setImageEdited(true)
  }
  const storedImage = article?.image_url
  useEffect(() => {
    if (!imageEdited && storedImage) setImageState(storedImage)
  }, [storedImage, imageEdited])
  const [sources, setSources] = useState(sourcesToText(article?.sources ?? []))
  const [profile, setProfile] = useState(() => toDraft(article?.profile, { title: article?.title ?? '', excerpt: article?.excerpt ?? '', body: article?.body ?? '' }))
  const [preview, setPreview] = useState(false)
  const [notice, setNotice] = useState('')
  const revisions = useQuery({ queryKey: ['website-admin', 'revisions', article?.id], queryFn: () => adminApi.revisions(article!.id), enabled: Boolean(article) })

  const known = [...metas, ...(article?.image_meta?.url ? [article.image_meta] : [])]
  const photo = useMutation({
    mutationFn: () => {
      const a = { title: title.trim(), excerpt: excerpt.trim(), body: body.trim() }
      if (a.title.length < 3) throw new Error('Add a title before generating an image.')
      const last = known[0]
      return adminApi.draftImage({ ...a, article_id: article?.id, note: photoNote.trim(), profile: toStored(profile, a), previous: last?.shot ? { shot: last.shot, look: last.look, concept: last.concept } : undefined })
    },
    onSuccess: (r) => {
      setMetas((m) => [r.image_meta, ...m])
      setImage(r.image_url)
      setPhotoOpen(false)
      setPhotoNote('')
      setNotice('New image selected. Save to keep it.')
    },
  })
  const custom = [...new Set([...known.map((m) => m.url), storedImage, ...seen, image])].filter((u): u is string => Boolean(u) && !IMAGES.includes(u!))

  const save = useMutation({
    mutationFn: (status: ArticleStatus) => {
      if (title.trim().length < 3) throw new Error('Add a title.')
      if (status === 'published' && !body.trim()) throw new Error('Add the article text before publishing.')
      const v: Partial<Article> = { title: title.trim(), excerpt: excerpt.trim(), body: body.trim(), sources: textToSources(sources), profile: toStored(profile, { title: title.trim(), excerpt: excerpt.trim(), body: body.trim() }), status }
      // Leave an untouched image alone so an image still being made is not overwritten.
      if (!article || imageEdited) {
        v.image_url = image
        const meta = metas.find((m) => m.url === image)
        if (meta) v.image_meta = meta
      }
      if (!article) {
        const base = slugify(title)
        let path = `/news/${base}`
        for (let n = 2; taken.has(path); n++) path = `/news/${base}-${n}`
        Object.assign(v, { path, origin: 'staff' })
      }
      return adminApi.saveArticle(article?.id ?? null, v)
    },
    onMutate: () => setNotice(''),
    onSuccess: (a) => {
      setImageEdited(false)
      setNotice(a.status === 'published' ? 'Saved and published.' : `Saved as ${STATUS[a.status].toLowerCase()}.`)
      qc.setQueryData<Article[]>(ARTICLES, (old = []) => [a, ...old.filter((x) => x.id !== a.id)])
      void qc.invalidateQueries({ queryKey: ARTICLES })
      void qc.invalidateQueries({ queryKey: ['website-admin', 'revisions', a.id] })
      void qc.invalidateQueries({ queryKey: ['website'] })
      onSaved(a.id)
    },
  })

  const status = article?.status ?? 'draft'
  const issues = [...(article?.checks.sources ?? []), ...(article?.checks.duplicate ?? []), ...(article?.checks.wording ?? [])]

  return (
    <form className="wa-card wa-form" onSubmit={(e) => { e.preventDefault(); save.mutate(status) }}>
      <div className="wa-row" style={{ justifyContent: 'space-between' }}>
        <h2 className="mig-account-h">{article ? 'Edit article' : 'New article'}</h2>
        {article && <span className={`wa-pill is-${status}`}>{STATUS[status]}</span>}
      </div>
      {article && (
        <p className="wa-meta">
          {article.path} · {article.origin} · updated {when(article.updated_at)}{' '}
          {status === 'published' && <Link to={articleHref(article.path)} style={{ textDecoration: 'underline' }}>View on site</Link>}
        </p>
      )}
      {issues.length > 0 && (
        <div className="wa-issues">
          <strong>Generator checks</strong>
          <ul>{issues.map((i) => <li key={i}>{i}</li>)}</ul>
        </div>
      )}
      <div>
        <label className="field-label" htmlFor="art-title">Title</label>
        <input id="art-title" className="field" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label className="field-label" htmlFor="art-excerpt">Summary</label>
        <textarea id="art-excerpt" className="field" rows={2} maxLength={400} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
      </div>
      <div>
        <div className="wa-row" style={{ justifyContent: 'space-between' }}>
          <span className="field-label">Image</span>
          {!photoOpen && <button type="button" className="mig-auth-link" style={{ marginTop: 0 }} onClick={() => { photo.reset(); setPhotoOpen(true) }}>Generate image</button>}
        </div>
        {custom.length > 0 && (
          <div className="wa-images wa-images-own" role="group" aria-label="Generated images">
            {custom.map((u, i) => (
              <button key={u} type="button" aria-pressed={image === u} aria-label={`Article image ${i + 1}`} title={known.find((m) => m.url === u)?.concept} onClick={() => setImage(u)}>
                <img src={u} alt="" />
              </button>
            ))}
          </div>
        )}
        {photoPending && <p className="mig-account-note" role="status">An image for this article is being made.</p>}
        {photoOpen && (
          <div className="wa-photo">
            <label className="field-label" htmlFor="art-photo-note">Image note (optional)</label>
            <input id="art-photo-note" className="field" maxLength={300} placeholder="Leave blank to use the article" value={photoNote} disabled={photo.isPending}
              onChange={(e) => setPhotoNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); photo.mutate() } }} />
            <p className="wa-meta" role={photo.isPending ? 'status' : undefined}>{photo.isPending ? 'Making the image. This can take a minute or two.' : 'Costs about $0.01 from the daily limit. The image goes live when you save.'}</p>
            <Problem error={photo.error} />
            <div className="wa-row">
              <button type="button" className="mig-btn mig-btn-mint" disabled={photo.isPending} onClick={() => photo.mutate()}>{photo.isPending ? 'Generating…' : 'Create image'}</button>
              <button type="button" className="mig-btn mig-btn-ghost" disabled={photo.isPending} onClick={() => setPhotoOpen(false)}>Cancel</button>
            </div>
          </div>
        )}
        <div className="wa-images" role="group" aria-label="Article image">
          {IMAGES.map((u, i) => (
            <button key={u} type="button" aria-pressed={image === u} aria-label={`Image ${i + 1}`} onClick={() => setImage(u)}>
              <img src={u} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="wa-row" style={{ justifyContent: 'space-between' }}>
          <label className="field-label" htmlFor="art-body">Article text</label>
          <button type="button" className="mig-auth-link" style={{ marginTop: 0 }} onClick={() => setPreview((p) => !p)}>{preview ? 'Edit text' : 'Preview'}</button>
        </div>
        {preview ? (
          <div className="wa-preview"><ArticleBody body={body} /></div>
        ) : (
          <textarea id="art-body" className="field" rows={18} value={body} onChange={(e) => setBody(e.target.value)} />
        )}
        <p className="wa-meta">Start a line with “## ” for a heading or “- ” for a bullet. Leave a blank line between paragraphs.</p>
      </div>
      <div>
        <label className="field-label" htmlFor="art-sources">Sources (one per line: Title | https://…)</label>
        <textarea id="art-sources" className="field" rows={4} value={sources} onChange={(e) => setSources(e.target.value)} />
      </div>
      <ProfileEditor value={profile} onChange={setProfile} article={{ title: title.trim(), excerpt: excerpt.trim(), body: body.trim() }} />
      <Problem error={save.error} />
      {notice && <p className="mig-auth-ok" role="status">{notice}</p>}
      <div className="wa-row">
        <button className="mig-btn mig-btn-navy" type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        {status === 'published' ? (
          <button className="mig-btn mig-btn-ghost" type="button" disabled={save.isPending} onClick={() => save.mutate('unpublished')}>Unpublish</button>
        ) : (
          <button className="mig-btn mig-btn-mint" type="button" disabled={save.isPending} onClick={() => save.mutate('published')}>Publish</button>
        )}
      </div>
      {article && (
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Earlier versions ({revisions.data?.length ?? 0})</summary>
          <Problem error={revisions.error} />
          {revisions.data?.length === 0 && <p className="wa-meta">No earlier versions yet.</p>}
          <ul className="wa-list">
            {(revisions.data ?? []).map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    setTitle(r.title); setExcerpt(r.excerpt); setBody(r.body); setImage(r.image_url ?? IMAGES[0]); setSources(sourcesToText(r.sources)); setProfile(toDraft(r.profile, r))
                    setNotice('Earlier version loaded. Save to keep it.')
                  }}
                >
                  <strong>{r.title}</strong>
                  <span className="wa-meta">{when(r.created_at)} · {STATUS[r.status]} · Load into editor</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </form>
  )
}

export function NewsAdmin() {
  const settings = useQuery({ queryKey: ['website-admin', 'settings'], queryFn: adminApi.settings })
  const photosOn = Boolean(settings.data?.news_images_enabled)
  const q = useQuery({ queryKey: ARTICLES, queryFn: adminApi.articles, refetchInterval: (query) => (photosOn && query.state.data?.some(awaitingPhoto) ? 5000 : false) })
  const [selected, setSelected] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const all = [...(q.data ?? [])].sort((a, b) => (b.published_at ?? b.created_at).localeCompare(a.published_at ?? a.created_at))
  const items = all.filter((a) => !filter || a.status === filter)
  const current = all.find((a) => a.id === selected) ?? null
  return (
    <>
      <Generator onOpen={setSelected} />
      <div className="wa-grid">
        <div className="wa-card">
          <button type="button" className="mig-btn mig-btn-mint" style={{ marginBottom: '.75rem' }} onClick={() => setSelected('new')}>New article</button>
          <label className="field-label" htmlFor="art-filter">Show</label>
          <select id="art-filter" className="field" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All articles</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {q.isPending && <p className="mig-account-note">Loading…</p>}
          <Problem error={q.error} />
          <ul className="wa-list">
            {items.map((a) => (
              <li key={a.id}>
                <button type="button" aria-current={a.id === selected} onClick={() => setSelected(a.id)}>
                  <strong>{a.title}</strong>
                  <span className="wa-meta">{when(a.published_at ?? a.created_at)}</span>
                  <span className={`wa-pill is-${a.status}`}>{STATUS[a.status]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {selected === 'new' || current ? (
          <Editor key={selected} article={current} taken={new Set(all.map((a) => a.path))} onSaved={setSelected} photoPending={photosOn && Boolean(current && awaitingPhoto(current))} />
        ) : (
          <div className="wa-card"><p className="mig-account-note">Choose an article to edit, or create a new one.</p></div>
        )}
      </div>
    </>
  )
}
