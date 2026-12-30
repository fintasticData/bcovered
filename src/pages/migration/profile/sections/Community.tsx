import { useEffect, useState, type FormEvent } from 'react';
import type { CommunityKind, CommunityPost } from '../types';
import { formatDate } from '../rules';
import { Status, useAction, useProfile } from '../shared';
import { communityPrivacyProblem } from '../privacy';
import { draftCommunityPost, loadCommunityFeed, publishCommunityPost } from '../profileApi';

const FILTERS: { id: 'all' | CommunityKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'news', label: 'News' },
  { id: 'promotion', label: 'Promotions' },
  { id: 'update', label: 'Updates' },
];

export function Community({ canPublish }: { canPublish?: boolean }) {
  const { Link } = useProfile();
  const load = useAction();
  const draft = useAction();
  const publish = useAction();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [filter, setFilter] = useState<'all' | CommunityKind>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [brief, setBrief] = useState('');
  const [kind, setKind] = useState<CommunityKind>('update');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [articleBody, setArticleBody] = useState('');
  const [asNews, setAsNews] = useState(false);
  const [ready, setReady] = useState(false);

  const reload = async () => {
    const rows = await loadCommunityFeed();
    setPosts(rows);
  };

  useEffect(() => {
    void load.run(reload, '', 'Community posts could not be loaded.').finally(() => setReady(true));
    // Load once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = posts.filter((p) => filter === 'all' || p.kind === filter);

  const makeDraft = async () => {
    const result = await draft.run(async () => {
      const next = await draftCommunityPost(brief, kind);
      setTitle(next.title);
      setBody(next.post);
      setArticleBody(next.articleBody);
    }, 'Draft ready. Check it before publishing.', 'The draft could not be created.');
    return result;
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const problem = communityPrivacyProblem(`${title}\n${body}\n${articleBody}`);
    if (problem) {
      publish.say(problem, true);
      return;
    }
    const ok = await publish.run(
      () => publishCommunityPost({ kind, title, body, publishNews: asNews, articleBody }),
      asNews ? 'Published to Community and News.' : 'Published to Community.',
      'The post could not be published.',
    );
    if (!ok) return;
    setTitle('');
    setBody('');
    setArticleBody('');
    setBrief('');
    setAsNews(false);
    await reload();
  };

  return (
    <div className="bcp-stack">
      <p className="bcp-notice">News, promotions and updates for everyone. Personal details stay in your private inbox.</p>
      <div className="bcp-mailbar" role="tablist" aria-label="Community filters">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} className={`bcp-button${filter === f.id ? '' : ' bcp-button--outline'}`} onClick={() => setFilter(f.id)}>{f.label}</button>
        ))}
      </div>
      <Status message={load.message} failed={load.failed} />
      {!ready && <p className="bcp-panel">Loading community posts…</p>}
      {canPublish && (
        <form className="bcp-card bcp-card--padded bcp-form" onSubmit={(e) => void send(e)}>
          <h2>Publish to Community</h2>
          <p className="bcp-muted">Staff only. Keep posts general: no names, ID numbers, phones, or policy details.</p>
          <div className="bcp-field">
            <label htmlFor="community-brief">What should this post cover?</label>
            <input id="community-brief" value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Hail season reminder" />
          </div>
          <div className="bcp-field">
            <label htmlFor="community-kind">Type</label>
            <select id="community-kind" value={kind} onChange={(e) => setKind(e.target.value as CommunityKind)}>
              <option value="news">News</option>
              <option value="promotion">Promotion</option>
              <option value="update">Update</option>
            </select>
          </div>
          <button type="button" className="bcp-button bcp-button--outline" disabled={draft.busy || brief.trim().length < 4} onClick={() => void makeDraft()}>Draft with AI</button>
          <Status message={draft.message} failed={draft.failed} />
          <div className="bcp-field">
            <label htmlFor="community-title">Title</label>
            <input id="community-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="bcp-field">
            <label htmlFor="community-body">Community post</label>
            <textarea id="community-body" rows={6} value={body} onChange={(e) => setBody(e.target.value)} required />
          </div>
          <label className="bcp-toggle">
            <input type="checkbox" checked={asNews} onChange={(e) => setAsNews(e.target.checked)} />
            Also publish as news article
          </label>
          {asNews && (
            <div className="bcp-field">
              <label htmlFor="community-article">News article</label>
              <textarea id="community-article" rows={8} value={articleBody} onChange={(e) => setArticleBody(e.target.value)} required />
            </div>
          )}
          <Status message={publish.message} failed={publish.failed} />
          <button type="submit" className="bcp-button bcp-button--primary" disabled={publish.busy}>Publish</button>
        </form>
      )}
      {ready && !visible.length && <p className="bcp-panel">There are no community posts yet.</p>}
      {visible.map((post) => {
        const open = openId === post.id;
        return (
          <article key={post.id} className="bcp-card bcp-card--padded">
            <p className="bcp-pill">{post.kind === 'promotion' ? 'Promotion' : post.kind === 'news' ? 'News' : 'Update'}</p>
            <h2>{post.title}</h2>
            <p className="bcp-muted">{formatDate(post.sentAt)}</p>
            <p>{open ? post.body : `${post.body.slice(0, 180)}${post.body.length > 180 ? '…' : ''}`}</p>
            <div className="bcp-actions">
              <button type="button" className="bcp-textbutton" onClick={() => setOpenId(open ? null : post.id)}>{open ? 'Show less' : 'Read more'}</button>
              {post.newsPath && <Link href={post.newsPath} className="bcp-button bcp-button--outline">Open news article</Link>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
