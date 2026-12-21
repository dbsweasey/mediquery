# MediQuery

![GitHub](https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white)![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)![NextJS](https://img.shields.io/badge/next%20js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)![Zod](https://img.shields.io/badge/Zod-000000?style=for-the-badge&logo=zod&logoColor=3068B7)![Claude](https://img.shields.io/badge/Claude-D97757?style=for-the-badge&logo=claude&logoColor=white)![PubMed](https://img.shields.io/badge/PubMed-326599?style=for-the-badge&logo=pubmed&logoColor=white)

An AI research agent that answers medical questions based on published literature from PubMed. Compiles hours of research in mere seconds.

![MediQuery Demo](./docs/demo.gif)

## Overview
MediQuery is designed to provide seamless research summaries about medical research topics. The agent grounds itself in PubMed articles and their abstracts, reads and compiles its findings, analyzes trial strengths and weaknesses, provides citations, and returns an in-depth report.

Medical research is difficult. Finding reliable literature with strong clinical results that align to a mutual conclusion remains challenging. Studies are verbose, and parsing through multiple is time-consuming. MediQuery handles this for you; searching, parsing, and compiling findings from a multitude of articles into one summarized report. 

It is currently in its pilot phase where a few select users are exploring its practicality. If you're interested, email me at [davidbsweasey@gmail.com](mailto:davidbsweasey@gmail.com).

## Features
- Agentic PubMed search (gpt-5.4-mini, upgrades to come)
- Equipped with tools enabling PubMed API use
- Streamed research actions and results
- Linked citations and an evidence-strength rating
- Saved history
- Print and email export of report
- Accounts and authentication
- In-app feedback
- Light and dark themes

## How it works
```mermaid
flowchart TD
    Q(["User asks a medical question"]) --> API["API route<br/>verifies the session"]
    API --> Agent

    subgraph Loop["Agent loop (up to 20 steps)"]
        Agent{{"Research agent<br/>gpt-5.4-mini via Vercel AI SDK"}}
        Agent -- "searchPubMed" --> Search["PubMed E-utilities<br/>esearch + esummary"]
        Search -- "titles, journals, study types" --> Agent
        Agent -- "getAbstracts" --> Fetch["PubMed E-utilities<br/>efetch"]
        Fetch -- "full abstracts" --> Agent
    end

    Agent -- "streams the final answer" --> Report["Markdown report<br/>every claim cited by PMID"]
    Report --> UI["Rendered live in the browser<br/>citations link to PubMed"]
    Report -- "saved when the stream ends" --> DB[("Postgres<br/>user's report history")]
    DB --> Export["Print or email<br/>via Resend"]
```

## Tech Stack
- Next.js 16
- React 19
- Vercel AI SDK w/ OpenAI
- Better Auth
- PostreSQL on Neon
- Resend
- Tailwind
- Vercel for hosting and deployments
- GitHub for version control

## Highlights
- Every DB query is scoped to the signed-in user. No accessing reports from someone else.
- HTML is sanitized, only safe links are trusted.
- Vercel previews only trusts its own address. Ease of feature previews without allowing all of *.vercel.app.
- Secrets removed from logs. Resend API key was leaked because of a failure. I have since ensured no secrets will be revealed.
- Feedback endpoint has a rate limit (so you cannot spam me), and email endpoint has a cooldown (so you can't spam yourself)
- Agent results are streamed. You can follow its progress

## Future Features
- Email verification
- Database-backend sign-in rate limiting
- Support for intuitive follow-up questions
- Personalized suggested prompts

## Disclaimer
This product is for research purposes, only. Claims, findings, and output from this app are not medical advice.

## Contact
Check out more of my stuff at [davidbsweasey.ai](https://davidbsweasey.ai)
