const BASE_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';

// Article search result
export type PubMedArticle = {
    pmid: string;
    title: string;
    journal: string;
    year: string;
    authors: string;
    publicationTypes: string[];
    url: string;
};

// Usable piece of of PubMed summary
type EsummaryDoc = {
    uid: string;
    title: string;
    source: string;
    pubdate: string;
    authors?: { name: string }[];
    pubtype?: string[];
}

let nextSlot = 0;

async function waitForSlot() {
    const slot = Math.max(Date.now(), nextSlot);
    nextSlot = slot + 500;
    await new Promise((resolve) => setTimeout(resolve, slot - Date.now()));
}

async function ncbiFetch(endpoint: string, params: Record<string, string>) {
    const url = new URL(`${BASE_URL}/${endpoint}`);
    url.search = new URLSearchParams({ ...params, tool: 'mediquery'}).toString();

    const maxAttempts = 3;
    for (let attempt = 1; ; attempt++) {
        await waitForSlot();
        const response = await fetch(url);
        if (response.ok) return response;

        if (response.status === 429 && attempt < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
            continue;
        }
        throw new Error(`PubMed ${endpoint} failed with status ${response.status}`);
    }
}

export async function searchPubMed(query: string, maxResults = 10): Promise<PubMedArticle[]> {
    // Find article IDs
    const searchResponse = await ncbiFetch('esearch.fcgi', {
        db: 'pubmed',
        term: query,
        retmode: 'json',
        sort: 'relevance',
        retmax: String(maxResults),
    });
    const searchData = await searchResponse.json();
    const ids: string[] = searchData.esearchresult?.idlist ?? [];
    if (ids.length === 0) return [];

    // Look up title, journal, for those IDs
    const summaryResponse = await ncbiFetch('esummary.fcgi', {
        db: 'pubmed',
        id: ids.join(','),
        retmode: 'json',
    });
    const summaryData = await summaryResponse.json();

    return ids
        .map((id) => summaryData.result?.[id] as EsummaryDoc | undefined)
        .filter((doc): doc is EsummaryDoc => doc !== undefined)
        .map((doc) => {
            const names = (doc.authors ?? []).map((a) => a.name);
            return {
                pmid: doc.uid,
                title: doc.title,
                journal: doc.source,
                year: doc.pubdate.slice(0, 4),
                authors: names.slice(0, 3).join(', ') + (names.length > 3 ? ', et al.': ''),
                publicationTypes: doc.pubtype ?? [],
                url: `https://pubmed.ncbi.nlm.nih.gov/${doc.uid}/`
            };
        });
}

export async function fetchAbstracts(pmids: string[], maxChars = 20000): Promise<string> {
    if (pmids.length === 0) return '';

    const response = await ncbiFetch('efetch.fcgi', {
        db: 'pubmed',
        id: pmids.join(','),
        rettype: 'abstract',
        retmode: 'text',
    });
    const text = await response.text();

    // Truncated
    return text.length > maxChars ? text.slice(0, maxChars) + '\n\n[...truncated]' : text;
}