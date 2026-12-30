import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CommunityKind, CommunityPost } from '../types';
import { formatDate } from '../rules';
import { Chevron, Status, useAction, useProfile } from '../shared';
import { communityPrivacyProblem } from '../privacy';
import { draftCommunityPost, loadCommunityFeed, publishCommunityPost } from '../profileApi';
import { ShareArticle } from '../../components/ShareArticle';

const FILTERS: { id: 'all' | CommunityKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'news', label: 'News' },
  { id: 'promotion', label: 'Promotions' },
  { id: 'update', label: 'Updates' },
];

const IMAGE_WAIT_MS = 150_000;
const waitingForImage = (post: CommunityPost) => !post.imageUrl && Date.now() - Date.parse(post.sentAt) < IMAGE_WAIT_MS;

export function Community({
  canPublish, composing = false, onComposingChange,
}: {
  canPublish?: boolean;
  composing?: boolean;
  onComposingChange?: (open: boolean) => void;
}) {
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
  const formRef = useRef<HTMLFormElement>(null);
  const setComposing = (open: boolean) => onComposingChange?.(open);

  const reload = async () => {
    const rows = await loadCommunityFeed();
    setPosts(rows);
  };

  useEffect(() => {
    void load.run(reload, '', 'Community posts could not be loaded.').finally(() => setReady(true));
    // Load once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !posts.some(waitingForImage)) return;
    const timer = window.setInterval(() => {
      void loadCommunityFeed().then(setPosts).catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, posts]);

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
      asNews ? 'Published to Community and News. The image is being created.' : 'Published to Community. The image is being created.',
      'The post could not be published.',
    );
    if (!ok) return;
    setTitle('');
    setBody('');
    setArticleBody('');
    setBrief('');
    setAsNews(false);
    setComposing(false);
    await reload();
  };

  const toggleCreate = () => {
    const next = !composing;
    setComposing(next);
    if (next) window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  return (
    <div className="bcp-stack">
      <p className="bcp-notice">News, promotions and updates for everyone. Personal details stay in your private inbox.</p>
      <div className="bcp-community-bar">
        <div className="bcp-mailbar" role="tablist" aria-label="Community filters">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} className={`bcp-button${filter === f.id ? '' : ' bcp-button--outline'}`} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
      </div>
      <Status message={load.message} failed={load.failed} />
      {!ready && <p className="bcp-panel">Loading community posts…</p>}
      {ready && !visible.length && <p className="bcp-panel">There are no community posts yet.</p>}
      {visible.map((post) => {
        const open = openId === post.id;
        return (
          <article key={post.id} className="bcp-card bcp-card--padded bcp-community-post">
            {post.imageUrl
              ? <img className="bcp-community-image" src={post.imageUrl} alt="" width={640} height={360} />
              : waitingForImage(post)
                ? <p className="bcp-community-image bcp-community-image--wait" role="status">Creating image…</p>
                : null}
            <p className="bcp-pill">{post.kind === 'promotion' ? 'Promotion' : post.kind === 'news' ? 'News' : 'Update'}</p>
            <h2>{post.title}</h2>
            <p className="bcp-muted">{formatDate(post.sentAt)}</p>
            <p>{open ? post.body : `${post.body.slice(0, 180)}${post.body.length > 180 ? '…' : ''}`}</p>
            <div className="bcp-actions">
              <button type="button" className="bcp-textbutton" onClick={() => setOpenId(open ? null : post.id)}>{open ? 'Show less' : 'Read more'}</button>
              {post.newsPath && <Link href={post.newsPath} className="bcp-button bcp-button--outline">Open news article</Link>}
              <ShareArticle title={post.title} path={post.newsPath} excerpt={post.body} text={post.body} imageUrl={post.imageUrl} variant="profile" />
            </div>
          </article>
        );
      })}
      {canPublish && (
        <form ref={formRef} id="community-create" className="bcp-card bcp-card--padded bcp-form" onSubmit={(e) => void send(e)}>
          <button type="button" className="bcp-community-toggle" aria-expanded={composing} aria-controls="community-create-fields" onClick={toggleCreate}>
            <span>
              <strong>Create post</strong>
              <small>{composing ? 'Hide this form' : 'Show the publish form'}</small>
            </span>
            <span className="bcp-community-toggle__action">{composing ? 'Hide' : 'Show'}<Chevron open={composing} /></span>
          </button>
          {composing && (
          <div id="community-create-fields" className="bcp-form">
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
          <button type="button" className="bcp-button bcp-button--outline" disabled={draft.busy || brief.trim().length < 4} aria-busy={draft.busy} onClick={() => void makeDraft()}>{draft.busy ? 'Creating draft…' : 'Draft with AI'}</button>
          {draft.busy && <p className="bcp-status bcp-status--busy" role="status">Creating your community draft. This can take a few seconds.</p>}
          <Status message={draft.message} failed={draft.failed} />
          <div className="bcp-field">
            <label htmlFor="community-title">Title</label>
            <input id="community-title" value={title} onChange={(e) => setTitle(e.target.value)} required readOnly={draft.busy} />
          </div>
          <div className="bcp-field">
            <label htmlFor="community-body">Community post</label>
            <textarea id="community-body" rows={6} value={body} onChange={(e) => setBody(e.target.value)} required readOnly={draft.busy} />
          </div>
          <label className="bcp-toggle">
            <input type="checkbox" checked={asNews} disabled={draft.busy} onChange={(e) => setAsNews(e.target.checked)} />
            Also publish as news article
          </label>
          {asNews && (
            <div className="bcp-field">
              <label htmlFor="community-article">News article</label>
              <textarea id="community-article" rows={8} value={articleBody} onChange={(e) => setArticleBody(e.target.value)} required readOnly={draft.busy} />
            </div>
          )}
          <Status message={publish.message} failed={publish.failed} />
          <div className="bcp-actions">
            <button type="submit" className="bcp-button bcp-button--primary" disabled={publish.busy || draft.busy}>Publish</button>
            <button type="button" className="bcp-button bcp-button--outline" disabled={publish.busy || draft.busy} onClick={() => setComposing(false)}>Hide</button>
          </div>
          </div>
          )}
        </form>
      )}
    </div>
  );
}
