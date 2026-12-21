import Markdown from 'react-markdown';
import { linkCitations } from '@/lib/citations';

export function Report({ text }: { text: string }) {
  return (
    <div className="prose prose-slate max-w-none dark:prose-invert prose-a:text-primary prose-a:no-underline hover:prose-a:underline">
      <Markdown
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {linkCitations(text)}
      </Markdown>
    </div>
  )
}