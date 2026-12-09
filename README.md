# Alex Companion

Alex Morgan is a fictional 24-year-old software developer in London. The dashboard combines AI-powered chat, persistent memories, changing mood, fictional daily life events, and UK headlines.

## Requirements

- Node.js 22 or newer and npm
- PostgreSQL 16, or Docker Compose for a local database
- A Gemini or Groq API key for chat. Anthropic is optional
- A NewsAPI.org developer key for headlines

## Local setup

From the project root, start PostgreSQL and seed the database.

```sh
docker compose up -d --wait
cd backend
cp .env.example .env
npm ci
npm run db:deploy
npm run db:seed
npm run dev
```

If you already run PostgreSQL, create a database and set `DATABASE_URL` in `backend/.env`. Set `NEWS_API_KEY` to enable headlines and configure a chat provider below. The database-backed panels work without provider keys.

In a second terminal, from the project root:

```sh
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. Vite proxies `/api` to Express on port 4000. When changing the backend port, also update the proxy target in `frontend/vite.config.ts` or set `VITE_API_URL` to a full API base URL ending in `/api`. Set `FRONTEND_URL` to the browser origin when calling Express across origins.

## Chat providers

- **Gemini (default)**. Create a key in [Google AI Studio](https://aistudio.google.com/apikey). Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` in `backend/.env`. The default model is `gemini-2.5-flash`. Free-tier availability and quotas depend on the account and region.
- **Groq**. Create a key in the [Groq Console](https://console.groq.com/keys). Set `AI_PROVIDER=groq` and `GROQ_API_KEY`. The default model is `llama-3.3-70b-versatile`. Groq applies free-tier rate limits.
- **Anthropic (optional)**. Set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` to use your Anthropic account.

For ordered failover, set `AI_PROVIDER=gemini,groq` and supply both keys. Configure model overrides with `GEMINI_MODEL`, `GROQ_MODEL`, and `ANTHROPIC_MODEL`. Keep keys in the backend environment and restart the backend after changes.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `AI_PROVIDER` | Comma-separated providers in priority order. Defaults to `gemini` |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Google AI Studio credentials and optional model |
| `GROQ_API_KEY` / `GROQ_MODEL` | Groq credentials and optional model |
| `ANTHROPIC_API_KEY` | Server-side Claude credentials |
| `NEWS_API_KEY` | Server-side NewsAPI credentials |
| `PORT` | Express port. Defaults to 4000 |
| `FRONTEND_URL` | Browser origin for CORS. Defaults to `http://localhost:3000` |
| `ANTHROPIC_MODEL` | Defaults to `claude-haiku-4-5`. The legacy Claude 3 Haiku ID was `claude-3-haiku-20240307` and has been retired from the Anthropic API |
| `ENABLE_DEMO_TOOLS` | Set to `true` to enable reviewers to advance Alex’s life on demand. The example enables this feature, and an unset value disables it |
| `HOST` | Optional Express bind address. Defaults to `127.0.0.1` |

Anthropic lists the retirement date and replacement in its [model deprecation reference](https://platform.claude.com/docs/en/about-claude/model-deprecations).

## API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check that Express is running |
| GET | `/api/character` | Read Alex’s seeded profile |
| GET | `/api/chat` | Read the latest 50 messages in chronological order |
| POST | `/api/chat` | Save `{ "message": "..." }`, apply sentiment, and attempt a reply |
| POST | `/api/chat/retry` | Regenerate the last unanswered turn without reapplying sentiment |
| GET | `/api/chat/opener` | Check for an initiative opener and evaluate overdue openers |
| POST | `/api/chat/:id/feedback` | Set a vote to `1` or `-1`, or clear it with `0` |
| GET | `/api/memory` | Read the latest 100 memories |
| POST | `/api/memory` | Add a memory with `type`, `content`, `importance` and optional `tags` |
| DELETE | `/api/memory/:id` | Remove one memory |
| GET | `/api/mood` | Read current mood and up to five recent life events |
| GET | `/api/mood/current` | Read the latest mood state |
| GET | `/api/mood/history` | Read up to 20 mood states, newest first |
| GET | `/api/mood/explain` | List the latest ten mood records with deltas and reasons |
| POST | `/api/mood/reset` | Append the default mood and return it |
| GET | `/api/news` | Read headlines and provider status |
| GET, PUT | `/api/adaptation` | Read or replace topic weights, initiative, formality, and reply length |
| GET | `/api/adaptation/log` | Read the last 20 adaptation changes |
| POST | `/api/adaptation/reset` | Restore initial preferences and log the reset |
| GET | `/api/story-arcs` | Read story progress and the most recent stage for each arc |
| GET | `/api/config` | Check whether demo tools are enabled |
| POST | `/api/life/advance` | Advance one life step under the advisory lock when demo tools are enabled |

The seed is safe to rerun. Reading the dashboard mood or sending a chat can create a fictional life event when no event was created in the previous six hours. Each event, mood update, and memory is saved in one database transaction. Initiative influences when Alex introduces a subject in a reply.

NewsAPI requests are cached in memory for 30 minutes. The NewsAPI developer plan is for development and testing. Live chat sends recent conversation context and selected memories to the selected AI provider. If generation fails, the user message remains in history. Use Retry to resolve the unanswered turn before sending the next message.

## How a reply is built

| Context | What it contributes to the prompt |
| --- | --- |
| Profile | Fixed character traits, background, interests, and friends guide Alex’s voice. |
| Mood | Current mood, energy, and openness inform the tone of the next reply. |
| Memory | Relevant events and previously saved user facts give the conversation continuity. |
| Arcs | Active stages and resolved summaries ground ongoing fictional stories. The five most recent life events add context with timestamps. |
| Adaptation | Current topic weights and initiative guide when Alex introduces a subject. Formality and reply length guide the writing style. |
| News | Available headlines and outlet names ground real news. Only exact URLs from the supplied headlines become source chips. |

Reviewers can use **Next moment in Alex’s life** to advance an active arc by one stage without waiting six hours. After the last arc resolves, the button produces a regular life event. Set `ENABLE_DEMO_TOOLS=true` in the backend environment to show the control.

## Adaptation signals

| Signal | Change | Initial value and limits |
| --- | --- | --- |
| Thumbs up, thumbs down, or clear | Add or subtract 0.10 for the reply’s topic. Replacing or clearing a vote reverses its previous applied effect first. The topic `other` is ignored. | All topic weights start at 1.00 and stay within 0.20–2.00. |
| Shorter or longer request | Move reply length one step. Recognizes common English, Russian, and Uzbek phrases. | MEDIUM, with SHORT and LONG as endpoints. |
| More formal or more casual request | Shift formality by 0.15. | Starts at 0.20. The personality limit caps formality at 0.70 and the minimum is 0.00. |
| Reply to an Alex opener within 30 minutes | Increase initiative by 0.05 once for that opener. | Starts at 0.60 and stays within 0.20–1.00. |
| No reply to an opener for 24 hours | Decrease initiative by 0.05. Evaluation happens the next time the opener endpoint runs. | Uses the same initiative limits. |

PostgreSQL stores current preferences in `AdaptationSettings` and changes in `AdaptationLog`. Preferences shows the initial values, current values, and the last 20 changes. **Reset adaptation** restores the defaults after confirmation, logs one reset, and preserves the conversation, votes, memories, and mood history. Mood has its own reset endpoint.

## Known limitations

- The app uses one shared character and conversation. Public multi-user operation requires authentication and data isolation.
- Sentiment and style signals match words and phrases. Sarcasm and indirect requests may be missed.
- Citation checks verify URLs against the supplied headlines. Alex’s wording still depends on the AI model, and headline context is limited to the available feed.
- Adaptation and life progression are request-driven. Opener feedback is evaluated when the opener endpoint runs, and the NewsAPI developer plan has quotas and coverage limits.
- Free-tier AI providers enforce rate limits. NewsAPI’s developer plan has coverage and usage restrictions.
- The separation between fictional life and real news relies on verified source links and the model following its prompt.

## Build

Run `npm run build` in both packages. Start the compiled API with `npm start` in `backend` and serve `frontend/dist` with a web server that proxies `/api` to Express. Vite preview can serve the local build for development checks.

The database holds one shared companion and conversation. Run this starter locally or behind private access. Add authentication and per-user data isolation before making it publicly accessible.

## PostgreSQL commands

Docker Compose in `docker-compose.yml` runs PostgreSQL only. Run these commands from the project root.

```sh
docker compose -f docker-compose.yml up -d --wait
docker compose -f docker-compose.yml ps
docker compose -f docker-compose.yml stop
```

Run `npm run db:deploy` and `npm run db:seed` from `backend/` once the database is healthy. Run `npm test` there for backend unit tests. See the [reviewer walkthrough](docs/REVIEW.md) and the [AI workflow](docs/AI-WORKFLOW.md).

## Architecture

```mermaid
flowchart LR
  Profile[Character profile] --> Prompt[Prompt builder]
  Mood[Current mood] --> Prompt
  Memory[Memory and life events] --> Prompt
  Arcs[Story arcs] --> Prompt
  Adaptation[Adaptation settings] --> Prompt
  Headlines[NewsAPI headlines] --> Prompt
  Prompt --> Providers[Configured provider chain]
  Providers --> Verify[Parse reply and verify exact source URLs]
  Headlines --> Verify
  Verify --> Response[Chat response and verified sources]
```

## Data and state storage

| Data | Storage | Lifecycle |
| --- | --- | --- |
| Character profile and story arcs | PostgreSQL via Prisma | Seeded. Story stages advance under an advisory lock. |
| Mood, life events and memories | PostgreSQL via Prisma | Mood history appends snapshots. Memories survive reloads. |
| Conversation, verified sources and feedback | PostgreSQL via Prisma | User messages are saved before generation. An unanswered turn can be retried. |
| Adaptation and audit log | PostgreSQL via Prisma | Feedback and style requests change settings. Reset logs the action while preserving conversation and mood. |
| UK headlines and London/UK fallback | Backend memory | Cached for 30 minutes. A stale cache may be displayed if the live feed fails. |
| View state and draft input | Browser memory | The draft, panel state and loading indicators are session-local UI state. |

## Screenshots

Place reviewer evidence at these paths:

- `docs/screenshots/mobile-375.png`
- `docs/screenshots/mood-reason.png`
- `docs/screenshots/story-arc.png`
- `docs/screenshots/news-source.png`
- `docs/screenshots/adaptation-log.png`
- `docs/screenshots/reply-retry.png`
