/**
 * js/radar-data.js — AI & Market Radar data (single source of truth).
 * Curated/evergreen entries are human-reviewed and PRESERVED by the update
 * bot; bot-added signals carry curated:false and are refreshed daily.
 * HOW TO UPDATE MANUALLY: edit an entry, keep the official source URL, never
 * state a price/token amount you have not just read on that page, bump
 * lastUpdated and add an updateLog line. Or run: node scripts/update-verse.mjs
 */
'use strict';

export const RADAR_META = {
  "lastUpdated": "2026-12-31",
  "cadence": "Reviewed weekly; offers verified against official pages before any amount is published.",
  "updateLog": [
    {
      "date": "2026-12-31",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-30",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-29",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-28",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-27",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-26",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-25",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-24",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-23",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-22",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-21",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    },
    {
      "date": "2026-12-20",
      "note": "Auto-update bot: 36 job listings refreshed; 5 new radar signals added; 19 curated entries preserved."
    }
  ]
};

export const RADAR_CATEGORIES = ["Models","Agents","Tools","Free credits","Markets","Research","Open source"];

export const RADAR_ENTRIES = [
  {
    "id": "arxiv-2612-47763v1",
    "date": "2026-12-30",
    "category": "Research",
    "signal": 3,
    "curated": false,
    "title": "From $\\mathcal{A}$ to $(\\mathcal{A} \\mid \\boldsymbol{s})$: State-Conditioned Optimization Algorithm Design with Large Language Models",
    "tags": [
      "arxiv",
      "cs.AI",
      "paper"
    ],
    "summary": "New arXiv cs.AI paper. Skim the abstract and method before believing benchmark claims.",
    "source": {
      "name": "arXiv",
      "url": "https://arxiv.org/abs/2612.47763v1"
    }
  },
  {
    "id": "arxiv-2612-47759v1",
    "date": "2026-12-30",
    "category": "Research",
    "signal": 3,
    "curated": false,
    "title": "SQLAct: SQL as the Action Space for Web Agents",
    "tags": [
      "arxiv",
      "cs.AI",
      "paper"
    ],
    "summary": "New arXiv cs.AI paper. Skim the abstract and method before believing benchmark claims.",
    "source": {
      "name": "arXiv",
      "url": "https://arxiv.org/abs/2612.47759v1"
    }
  },
  {
    "id": "arxiv-2612-47757v1",
    "date": "2026-12-30",
    "category": "Research",
    "signal": 3,
    "curated": false,
    "title": "AirDive: Selective Corrections for Frozen Robot Policies",
    "tags": [
      "arxiv",
      "cs.AI",
      "paper"
    ],
    "summary": "New arXiv cs.AI paper. Skim the abstract and method before believing benchmark claims.",
    "source": {
      "name": "arXiv",
      "url": "https://arxiv.org/abs/2612.47757v1"
    }
  },
  {
    "id": "arxiv-2612-47753v1",
    "date": "2026-12-30",
    "category": "Research",
    "signal": 3,
    "curated": false,
    "title": "Predictive Energy-Based Attractors for Open-Ended Streaming Visual Memory",
    "tags": [
      "arxiv",
      "cs.AI",
      "paper"
    ],
    "summary": "New arXiv cs.AI paper. Skim the abstract and method before believing benchmark claims.",
    "source": {
      "name": "arXiv",
      "url": "https://arxiv.org/abs/2612.47753v1"
    }
  },
  {
    "id": "arxiv-2612-47747v1",
    "date": "2026-12-30",
    "category": "Research",
    "signal": 3,
    "curated": false,
    "title": "Placement, Not Variance: Redefining the Axis of Security for Multi-Agent AI Systems",
    "tags": [
      "arxiv",
      "cs.AI",
      "paper"
    ],
    "summary": "New arXiv cs.AI paper. Skim the abstract and method before believing benchmark claims.",
    "source": {
      "name": "arXiv",
      "url": "https://arxiv.org/abs/2612.47747v1"
    }
  },
  {
    "id": "openai-platform",
    "date": "2026-12-20",
    "category": "Models",
    "signal": 5,
    "evergreen": true,
    "title": "OpenAI API platform & pricing",
    "tags": [
      "llm",
      "api",
      "pricing",
      "gpt"
    ],
    "summary": "Frontier model APIs, embeddings, realtime and batch processing. Track model releases, context limits and per-token pricing on the official pricing page before budgeting.",
    "source": {
      "name": "OpenAI",
      "url": "https://openai.com/api/pricing/"
    }
  },
  {
    "id": "anthropic-claude",
    "date": "2026-12-20",
    "category": "Models",
    "signal": 5,
    "evergreen": true,
    "title": "Anthropic Claude models & pricing",
    "tags": [
      "llm",
      "claude",
      "agents",
      "pricing"
    ],
    "summary": "Claude family for reasoning, coding and long-context work, with tool use and prompt caching. Verify current model names, limits and prices officially.",
    "source": {
      "name": "Anthropic",
      "url": "https://www.anthropic.com/pricing"
    }
  },
  {
    "id": "google-gemini",
    "date": "2026-12-20",
    "category": "Free credits",
    "signal": 5,
    "evergreen": true,
    "title": "Google AI Studio / Gemini API free tier watch",
    "tags": [
      "gemini",
      "free tier",
      "api",
      "multimodal"
    ],
    "summary": "Google AI Studio is the usual entry point for experimenting with Gemini models. Free-tier quotas and rate limits change — check the official pricing/limits page for today’s terms.",
    "source": {
      "name": "Google AI for Developers",
      "url": "https://ai.google.dev/pricing"
    }
  },
  {
    "id": "groq",
    "date": "2026-12-20",
    "category": "Free credits",
    "signal": 4,
    "evergreen": true,
    "title": "Groq fast inference & developer limits",
    "tags": [
      "inference",
      "llama",
      "speed",
      "free tier"
    ],
    "summary": "Very fast open-model inference with a developer console. Watch rate limits and any free usage allowance on the official console/docs — terms change.",
    "source": {
      "name": "Groq",
      "url": "https://console.groq.com/"
    }
  },
  {
    "id": "cloudflare-workers-ai",
    "date": "2026-12-20",
    "category": "Free credits",
    "signal": 4,
    "evergreen": true,
    "title": "Cloudflare Workers AI pricing & allowances",
    "tags": [
      "edge",
      "inference",
      "workers",
      "free tier"
    ],
    "summary": "Run models at the edge inside Cloudflare Workers. Check the official pricing page for current included usage, neuron pricing and model catalogue.",
    "source": {
      "name": "Cloudflare Docs",
      "url": "https://developers.cloudflare.com/workers-ai/platform/pricing/"
    }
  },
  {
    "id": "github-models",
    "date": "2026-12-20",
    "category": "Tools",
    "signal": 4,
    "evergreen": true,
    "title": "GitHub Models — prototype inside GitHub",
    "tags": [
      "github",
      "prototyping",
      "models",
      "developers"
    ],
    "summary": "Experiment with hosted models from your GitHub workflow, then move to production keys. Availability and limits are governed by GitHub’s official docs.",
    "source": {
      "name": "GitHub",
      "url": "https://github.com/features/models"
    }
  },
  {
    "id": "huggingface",
    "date": "2026-12-20",
    "category": "Open source",
    "signal": 5,
    "evergreen": true,
    "title": "Hugging Face — open models, datasets & Spaces",
    "tags": [
      "open source",
      "models",
      "datasets",
      "spaces"
    ],
    "summary": "The home of open weights: model hub, datasets, inference providers and Spaces demos. Track trending models and licences before shipping anything commercial.",
    "source": {
      "name": "Hugging Face",
      "url": "https://huggingface.co/"
    }
  },
  {
    "id": "mcp",
    "date": "2026-12-20",
    "category": "Agents",
    "signal": 5,
    "evergreen": true,
    "title": "Model Context Protocol (MCP)",
    "tags": [
      "agents",
      "tools",
      "protocol",
      "anthropic"
    ],
    "summary": "Open protocol for connecting AI apps to tools and data sources — the plumbing behind many agentic workflows. Follow the spec and server ecosystem officially.",
    "source": {
      "name": "Model Context Protocol",
      "url": "https://modelcontextprotocol.io/"
    }
  },
  {
    "id": "langchain",
    "date": "2026-12-20",
    "category": "Agents",
    "signal": 4,
    "evergreen": true,
    "title": "LangChain / LangGraph agent frameworks",
    "tags": [
      "agents",
      "rag",
      "framework",
      "orchestration"
    ],
    "summary": "Graph-based agent orchestration, retrieval tooling and tracing. Useful reference architecture even if you build your own loop — see the Agentic AI Lab.",
    "source": {
      "name": "LangChain",
      "url": "https://www.langchain.com/"
    }
  },
  {
    "id": "openrouter",
    "date": "2026-12-20",
    "category": "Tools",
    "signal": 4,
    "evergreen": true,
    "title": "OpenRouter — one API, many models",
    "tags": [
      "routing",
      "models",
      "api",
      "credits"
    ],
    "summary": "Unified API across many providers with per-model pricing shown live on their site. Always confirm the exact model price and data policy before routing production traffic.",
    "source": {
      "name": "OpenRouter",
      "url": "https://openrouter.ai/"
    }
  },
  {
    "id": "together",
    "date": "2026-12-20",
    "category": "Models",
    "signal": 3,
    "evergreen": true,
    "title": "Together AI — open-model inference & fine-tuning",
    "tags": [
      "open models",
      "fine-tuning",
      "inference"
    ],
    "summary": "Hosted open models, embeddings and fine-tuning. Compare official per-token prices against self-hosting before committing volume.",
    "source": {
      "name": "Together AI",
      "url": "https://www.together.ai/pricing"
    }
  },
  {
    "id": "mistral",
    "date": "2026-12-20",
    "category": "Models",
    "signal": 3,
    "evergreen": true,
    "title": "Mistral AI models & La Plateforme",
    "tags": [
      "llm",
      "europe",
      "open weights",
      "api"
    ],
    "summary": "European frontier/open-weight mix with coding and reasoning models. Track releases and pricing on Mistral’s official pages.",
    "source": {
      "name": "Mistral AI",
      "url": "https://mistral.ai/"
    }
  },
  {
    "id": "deepseek",
    "date": "2026-12-20",
    "category": "Open source",
    "signal": 4,
    "evergreen": true,
    "title": "DeepSeek open models & API",
    "tags": [
      "open weights",
      "reasoning",
      "api",
      "china"
    ],
    "summary": "Open-weight reasoning/coding models with an official API platform. Check licence, pricing and data terms carefully for your region and use case.",
    "source": {
      "name": "DeepSeek Platform",
      "url": "https://platform.deepseek.com/"
    }
  },
  {
    "id": "hf-papers",
    "date": "2026-12-20",
    "category": "Research",
    "signal": 4,
    "evergreen": true,
    "title": "Daily research feed — Hugging Face Papers",
    "tags": [
      "research",
      "papers",
      "arxiv",
      "trends"
    ],
    "summary": "A practical daily scan of notable ML papers with community discussion. Pair with arXiv for primary sources; treat social summaries as leads, not facts.",
    "source": {
      "name": "Hugging Face Papers",
      "url": "https://huggingface.co/papers"
    }
  },
  {
    "id": "arxiv-cs-ai",
    "date": "2026-12-20",
    "category": "Research",
    "signal": 3,
    "evergreen": true,
    "title": "arXiv cs.AI / cs.CL — primary sources",
    "tags": [
      "research",
      "arxiv",
      "nlp",
      "agents"
    ],
    "summary": "Where agent, RAG and evaluation research appears first. Skim abstracts weekly; replicate claims before believing benchmark tables.",
    "source": {
      "name": "arXiv",
      "url": "https://arxiv.org/list/cs.AI/recent"
    }
  },
  {
    "id": "ai-infra-markets",
    "date": "2026-12-20",
    "category": "Markets",
    "signal": 4,
    "evergreen": true,
    "title": "AI infrastructure theme — chips, cloud & capex",
    "tags": [
      "markets",
      "nvidia",
      "cloud",
      "capex",
      "chips"
    ],
    "summary": "The market story behind the models: GPU supply, hyperscaler capex, power and data-centre build-out. Track primary filings and investor relations, not hype threads. Not financial advice.",
    "source": {
      "name": "NVIDIA Investor Relations",
      "url": "https://investor.nvidia.com/"
    }
  },
  {
    "id": "cloud-capex",
    "date": "2026-12-20",
    "category": "Markets",
    "signal": 3,
    "evergreen": true,
    "title": "Hyperscaler earnings — where AI money flows",
    "tags": [
      "markets",
      "microsoft",
      "alphabet",
      "amazon",
      "earnings"
    ],
    "summary": "Quarterly earnings from Microsoft, Alphabet and Amazon reveal AI revenue, capex and capacity constraints. Read official investor pages and filings. Not financial advice.",
    "source": {
      "name": "Microsoft Investor Relations",
      "url": "https://www.microsoft.com/en-us/Investor"
    }
  },
  {
    "id": "vector-db-market",
    "date": "2026-12-20",
    "category": "Markets",
    "signal": 3,
    "evergreen": true,
    "title": "Vector database & RAG tooling landscape",
    "tags": [
      "vector",
      "rag",
      "databases",
      "market"
    ],
    "summary": "Pinecone, Qdrant, Weaviate, pgvector and friends compete on retrieval quality, hybrid search and cost. Compare them in the Verse Map, then verify pricing officially.",
    "source": {
      "name": "DatabaseVerse Verse Map",
      "url": "database/index.html#verse-map"
    }
  },
  {
    "id": "free-credits-rule",
    "date": "2026-12-20",
    "category": "Free credits",
    "signal": 5,
    "evergreen": true,
    "title": "Free tokens & credits — how this tracker works",
    "tags": [
      "free credits",
      "tokens",
      "offers",
      "verify"
    ],
    "summary": "We only list an offer with an amount after reading it on the provider’s official page, with the verification date shown. Until then, entries point you to the official free-tier/pricing page — terms, quotas and eligibility change often, so always verify before building on them.",
    "source": {
      "name": "DatabaseVerse Radar policy",
      "url": "radar.html#free-credits"
    }
  }
];
