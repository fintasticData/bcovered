import { useEffect, useRef, useState } from 'react'
import { isImageFile } from '../attachments'

interface Props {
  fileName: string
  mimeType?: string | null
  loadUrl: () => Promise<string>
  size?: 'thumb' | 'card' | 'hero'
  onOpen?: () => void
}

export function AttachmentPreview({ fileName, mimeType, loadUrl, size = 'thumb', onOpen }: Props) {
  const image = isImageFile(fileName, mimeType)
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const loadRef = useRef(loadUrl)
  loadRef.current = loadUrl

  useEffect(() => {
    if (!image) return
    let live = true
    setUrl(null)
    setFailed(false)
    void loadRef.current()
      .then((next) => { if (live) setUrl(next) })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [image, fileName, mimeType])

  if (!image || failed) return null

  const picture = url
    ? <img src={url} alt="" />
    : <span className="bcp-attach-preview__wait">Loading image…</span>

  if (!onOpen) {
    return <span className={`bcp-attach-preview bcp-attach-preview--${size}`}>{picture}</span>
  }

  return (
    <button type="button" className={`bcp-attach-preview bcp-attach-preview--${size}`} onClick={onOpen} aria-label={`Open ${fileName}`}>
      {picture}
    </button>
  )
}
