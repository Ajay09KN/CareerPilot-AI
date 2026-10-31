import ReactMarkdown from 'react-markdown';

/** Safe markdown (no raw HTML). Links open in a new tab. */
export function Markdown({ children }) {
  return (
    <div className="prose-chat text-sm">
      <ReactMarkdown components={{ a: ({ node, ...p }) => <a {...p} target="_blank" rel="noopener noreferrer" /> }}>{children}</ReactMarkdown>
    </div>
  );
}
