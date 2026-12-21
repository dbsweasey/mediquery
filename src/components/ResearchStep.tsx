import type { ResearchUIMessage } from '@/agent/research-agent';

type ToolPart = Extract<ResearchUIMessage['parts'][number], { type: 'tool-searchPubMed' | 'tool-getAbstracts' }>;

const boxStyle = 'my-2 rounded-lg border border-border bg-background p-2.5 text-sm text-muted print:hidden';

export function ResearchStep({ part }: { part: ToolPart }) {
  if (part.state === 'output-error') {
    return <div className={boxStyle}>⚠️ Step failed:{part.errorText}</div>
  }

  if (part.type === 'tool-searchPubMed') {
    if (part.state !== 'output-available') {
      return <div className={boxStyle}>🔍 Searching PubMed: {part.input?.query}</div>;
    }
    return (
      <details className={boxStyle}>
        <summary className="cursor-pointer">
          🔍 Searched &quot;{part.output.query}&quot;: {part.output.count} articles
        </summary>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
          {part.output.articles.map((article) => (
            <li key={article.pmid}>
              <a href={article.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                {article.title}
              </a>{' '}
              ({article.journal}, {article.year})
            </li>
          ))}
        </ul>
      </details>
    );
  }

  const count = part.input?.pmids?.length ?? 0;
  return (
    <div className={boxStyle}>
      📄 {part.state === 'output-available' ? 'Read' : 'Reading'} {count} abstracts
    </div>
  );
}