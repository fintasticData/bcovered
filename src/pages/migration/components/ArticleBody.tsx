import type { ReactNode } from 'react'
import { blocksOf, type Block } from '../lib/articleProfile'

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>
    const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part)
    if (link)
      return (
        <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer nofollow">
          {link[1]}
        </a>
      )
    return part
  })
}

/** Renders the article text format: "## heading", "- bullet", **bold** and [links](https://…). */
export function ArticleBody({ body }: { body: string }) {
  return <ArticleBlocks blocks={blocksOf(body)} />
}

export function ArticleBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="article-body">
      {blocks.map((b, i) =>
        b.kind === 'heading' ? (
          <h3 key={i}>{inline(b.text)}</h3>
        ) : b.kind === 'list' ? (
          <ul key={i}>
            {b.items.map((l, k) => (
              <li key={k}>{inline(l)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{inline(b.text)}</p>
        ),
      )}
    </div>
  )
}
