<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/9ba7b14f-1219-40c8-8442-29c40f0fec42

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## AI Features

**Multi-provider agents** — Settings → *Agents & Models*. Four agents ship by default
(HBX Autonomous Agent, Credit Analyst, Portfolio Risk Officer, Local Offline Assistant);
add your own with a custom system prompt, tool permissions, and either Gemini (cloud) or
a local Ollama model.

**Local models via Ollama** — install [Ollama](https://ollama.com), run `ollama serve`,
then pull models straight from the *Agents & Models* page (Qwen 2.5 0.5B/1.5B/3B/7B, Phi-3,
Llama 3.2, Gemma 2, or any other tag). The server proxies `/api/ollama/*` to
`OLLAMA_HOST` (default `http://127.0.0.1:11434`) so the browser never talks to it directly.

**Knowledge base + RAG** — *Knowledge Base* page. Pull a page from a URL (server-side
fetch + text extraction) or paste content manually. Items are embedded with
`nomic-embed-text` via Ollama when it's online (semantic search), and fall back to
keyword search otherwise. Every RAG-enabled agent automatically retrieves and cites
relevant knowledge before answering.

**Persistent memory** — every agent's conversation, the knowledge base, and the agent
registry are stored in Firestore (`memory/{key}`) with a localStorage cache, so they
survive reloads and follow the signed-in user across sessions/devices.

**Proposal Engine** — *Proposal Engine* page. Generates a structured, RAG-grounded credit
proposal (recommendation, risk score, suggested terms, rationale with citations) for any
customer, using either Gemini or a local Ollama model. Proposals go through an
approve/reject workflow that updates the customer's status and writes an audit entry.

