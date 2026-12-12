# Reel to Recipe

**Your saved reels, finally cooked.**

Paste a TikTok, Instagram or YouTube food video link and Reel to Recipe turns it into something you can actually use. It reads the real video data (caption, transcript, creator, views, date) through [Oriane](https://oriane.xyz) and sorts the link into one of three kinds:

| Link | What you get |
|---|---|
| **Recipe video** | A recipe in an animated 3D cookbook: ingredient checklist, numbered method, creator credit and a link to the original video. |
| **Food video with no recipe** (mukbang, food review) | The dish name (including from Persian or Arabic captions), where to eat it in Dubai from real geotagged videos with map links, why it's special, and a written recipe borrowed from another creator, crediting both. |
| **Not food** (e.g. a gym reel) | A guardrail: "This reel isn't about food." It never makes up a recipe. |

Every recipe also shows a **Proven by the feed** badge: how many creators made the same dish, e.g. Marry Me Chicken has 802 videos and 295.8M views. **Add to my week** builds a meal plan and grocery list.

Built solo at the Gather the Feeds hackathon in Dubai with Oriane (social data), Mobbin (UI references) and Devin (AI engineer).

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS (`app/`). `/` is the landing page with the paste-a-link flow and cookbook animation; `/app` is the mobile cookbook app.
- **Backend:** a single Python file with no dependencies (`server.py`). It serves the built frontend and `GET /api/lookup?url=<social link>`, which calls the Oriane MCP API.
- **Data:** `app/src/recipes.json` holds 10 curated recipes built from real Oriane videos. Meal plans, cooked recipes and groceries are saved in the browser's localStorage.

## Run it

You need Node 20+, Python 3.10+ and an Oriane API key.

```bash
cd app && npm install && npm run build && cd ..
ORIANE_API_KEY=your_key python3 server.py 8787
```

Open http://localhost:8787. For frontend-only work, run `npm run dev` in `app/`. The live link lookup needs `server.py` running.

## Rebuild the curated dataset (optional)

```bash
K=your_key python3 scripts/fetch.py         # pull videos from Oriane into data/raw.json
python3 scripts/build_recipes.py            # build app/src/recipes.json
```

`scripts/fetch_heroes.py` refreshes the hero videos shown on the landing page.

## Project layout

```
server.py              backend: static files + /api/lookup (Oriane)
app/src/Landing.tsx    landing page, processing animation, cookbook, food and not-food results
app/src/App.tsx        mobile cookbook app (/app)
app/src/recipes.json   curated recipe data
scripts/               Oriane data pipeline
data/raw.json          raw Oriane results used to build recipes.json
```

## Notes

- The API key is read from the environment and is never committed.
- Recipes come only from public captions and transcripts. Creators are always credited and linked; paid content is never bypassed.

## Deploy on Vercel

`vercel.json` builds the frontend from `app/` and serves `/api/lookup` as a Python function (`api/lookup.py`, which reuses `server.py`). Import the repo in Vercel, add `ORIANE_API_KEY` under **Settings → Environment Variables**, then deploy.
