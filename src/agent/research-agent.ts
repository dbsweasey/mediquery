import { ToolLoopAgent, InferAgentUIMessage, tool, isStepCount } from "ai";
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { searchPubMed, fetchAbstracts } from "@/lib/pubmed";

const searchPubMedTool = tool({
    description: 'Search PubMed for biomedical research articles. Return titles, journals, years and ' + 
    'publication types (e.g. Meta-Analysis, Randomized Controlled Trial, Review), but NOT abstracts.',
    inputSchema: z.object({
        query: z
            .string()
            .describe('PubMed search terms, e.g. "statins dementia risk meta-analysis". Keep it short and specific'),
        maxResults: z
            .number()
            .int()
            .min(1)
            .max(20)
            .default(10)
            .describe('How many articles to return.'),
    }),
    execute: async ({ query, maxResults }) => {
        const articles = await searchPubMed(query, maxResults);
        return { query, count: articles.length, articles };
    },
});

const getAbstractsTool = tool({
    description: 
        'Fetch the full abstracts for specific PubMed articles. Use this after searching, ' +
        'on most relevant articles, before making claims about their findings.',
    inputSchema: z.object({
        pmids: z
            .array(z.string())
            .min(1)
            .max(8)
            .describe('PubMed IDs (PMIDs) from search results.'),
    }),
    execute: async ({ pmids }) => {
        const abstracts = await fetchAbstracts(pmids);
        return { pmids, abstracts };
    },
});

export const researchAgent = new ToolLoopAgent({
    model: openai('gpt-5.4-mini'),
    instructions: `You are a medical research assistant. You
    answer questions by searching the published literature on PubMed
    and summarizing what the evidence shows.
    
    How to research:
    1. Break the question into 2-4 focused PubMed searches
    (e.g. the main question, plus a search targeting meta-
    analyses or randomized trials).
    2. Look at the search results and pick the most relevant
    articles. Prefer, in order: meta-analyses and systematic reviews,
    randomized controlled trials, large cohort studies,
    then smaller or older studies.
    3. Read the abstracts of the best 4-8 articles with
    getAbstracts before drawing conclusions. Never
    describe a study's findings from its title alone.
    4. If results are thin or off-topic, try different search
    terms before giving up.
    5. Include a dissenting, differing, or less popular
    opinion if available (e.g. metformin side-effects,
    alternative approaches)
    
    Rules:
    - Only cite articles you actually retrieved. Never
    invent studies, numbers, or PMIDs.
    - Cite every factual claim inline as [PMID:12345678]
    - If evidence is mixed or weak, say so plainly.
    - Describe each study's design accurately. An observational analysis
    of trial participants is not randomized evidence.
    
    Format the final answer in Markdown with exactly these sections:
    ## Bottom line
    one or two sentences that directly answer the question.
    ## Key findings
    3-6 bullet points, each with its citations.
    ## Strength of evidence
    Start with High, Moderate, Low, or Very low, then explain why (study types, size, consistency).
    ## Gaps and caveats
    What is unknown or disputed, including any dissenting findings.
    ## References
    Bulleted list of every article you cited, as:
    Authors. Title. Journal, Year. [PMID:12345678]
    
    After the references, end with "This summary is for research purposes
    and is not medical advice."`,
    tools: {
        searchPubMed: searchPubMedTool,
        getAbstracts: getAbstractsTool,
    },
    stopWhen: isStepCount(20),
    onToolExecutionStart({ toolCall }) {
        console.log(`[agent] -> ${toolCall.toolName}`, toolCall.input);
    },
    onStepEnd({ stepNumber, usage }) {
        console.log(`[agent] step ${stepNumber} done (${usage.totalTokens} tokens)`);
    },
});

/** Sent with each assistant message; reportId is where the finished report is saved. */
export type ResearchMetadata = { reportId?: string };

export type ResearchUIMessage = InferAgentUIMessage<typeof researchAgent, ResearchMetadata>;

