import type { ReactNode } from 'react'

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
  const out: ReactNode[] = []
  let para: string[] = []
  let list: string[] = []
  const flush = () => {
    if (para.length) out.push(<p key={out.length}>{inline(para.join(' '))}</p>)
    if (list.length)
      out.push(
        <ul key={out.length}>
          {list.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>,
      )
    para = []
    list = []
  }
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) {
      flush()
    } else if (/^#{1,4}\s/.test(line)) {
      flush()
      out.push(<h2 key={out.length}>{inline(line.replace(/^#+\s+/, ''))}</h2>)
    } else if (/^[-*•]\s/.test(line)) {
      if (para.length) flush()
      list.push(line.replace(/^[-*•]\s+/, ''))
    } else {
      if (list.length) flush()
      para.push(line)
    }
  }
  flush()
  return <div className="article-body">{out}</div>
}
