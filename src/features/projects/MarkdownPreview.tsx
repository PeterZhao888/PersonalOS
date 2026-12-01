import Markdown from 'react-markdown'

export default function MarkdownPreview({ source }: { source: string }) {
  return <div className="markdown-content" aria-label="Markdown 预览">
    <Markdown skipHtml components={{
      a: ({ children }) => <span className="markdown-reference">{children}</span>,
      img: ({ alt }) => alt ? <span className="markdown-reference">{alt}</span> : null,
    }}>{source}</Markdown>
  </div>
}
