import Markdown from 'react-markdown';

function linkCitations(text: string) {
  return text.replace(/\[(PMID:[^\]]+)\](?!\()/g, (match, inside: string) => {
    const pmids = inside.match(/\d+/g);
    if (!pmids) return match;
    return pmids.map((id) => `[[PMID:${id}]](https://pubmed.ncbi.nlm.nih.gov/${id}/)`).join(' ');
  });
}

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