/** Turns [PMID:123] / [PMID:1, PMID:2] citations into markdown links to PubMed. */
export function linkCitations(text: string) {
  return text.replace(/\[(PMID:[^\]]+)\](?!\()/g, (match, inside: string) => {
    const pmids = inside.match(/\d+/g);
    if (!pmids) return match;
    return pmids.map((id) => `[[PMID:${id}]](https://pubmed.ncbi.nlm.nih.gov/${id}/)`).join(' ');
  });
}
