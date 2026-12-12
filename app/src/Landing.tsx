import { useEffect, useRef, useState } from "react";
import { RECIPES, bySlug, fmt, fmtDate, platformName, platformColor, proofTier, type Recipe, type Video } from "./data";

const ALL_VIDEOS = RECIPES.flatMap((r) => [{ v: r.source as Video, r }, ...r.alsoMadeBy.map((v) => ({ v, r }))]);
const TOTAL_VIDEOS = RECIPES.reduce((a, r) => a + r.proof.videos, 0);
const TOTAL_VIEWS = RECIPES.reduce((a, r) => a + r.proof.totalViews, 0);
const CREATORS = new Set(ALL_VIDEOS.map(({ v }) => v.platform + v.handle)).size;
const TRY = ["marry-me-chicken", "dubai-chocolate", "birria-tacos"].map(bySlug);

type Spot = { name: string; venueUrl: string | null; area: string; maps: string; quote: string; video: Video };
type Food = { why: string[]; spots: Spot[]; dubaiVideos: number; recipeBy: Video | null; curatedSlug: string | null };
type Match = { r: Recipe; v: Video; live?: string; food?: Food };
type NotFood = { video: Video; tags: string[]; caption: string };
type Lookup = { error?: string; kind?: "recipe" | "food" | "notfood"; source?: string; video?: Video; slug?: string; recipe?: Recipe; food?: Food; tags?: string[]; caption?: string };
const isLink = (s: string) => /^(https?:\/\/|www\.)|(tiktok|instagram|youtube|youtu)\.(com|be)/i.test(s.trim());
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));

function findMatch(input: string): Match | null {
  const s = input.trim().toLowerCase();
  if (!s) return null;
  for (const { v, r } of ALL_VIDEOS) {
    const id = v.url.split("?")[0].split("/").filter(Boolean).pop()!.toLowerCase();
    if (id.length > 5 && s.includes(id)) return { r, v };
  }
  const norm = s.replace(/[-_+.]|%20/g, " ");
  for (const r of RECIPES) {
    const words = r.proof.query.toLowerCase().split(/\s+/);
    if (words.every((w) => norm.includes(w)) || norm.includes(r.title.toLowerCase())) return { r, v: r.source };
  }
  return null;
}

function Img({ src, className = "", alt = "" }: { src: string | null; className?: string; alt?: string }) {
  return src ? <img src={src} alt={alt} referrerPolicy="no-referrer" loading="lazy" className={`object-cover ${className}`} /> : <div className={`bg-line ${className}`} />;
}
function Pill({ p, small }: { p: string; small?: boolean }) {
  return <span className={`${platformColor(p)} ${small ? "text-[10px] px-1.5 py-0.5" : "text-[11px] px-2 py-0.5"} rounded-full font-semibold`}>{platformName(p)}</span>;
}
function Arrow() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

export default function Landing() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "processing" | "book" | "notfood">("idle");
  const [notFood, setNotFood] = useState<NotFood | null>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const runId = useRef(0);

  const run = async (value: string) => {
    const local = findMatch(value);
    const link = isLink(value);
    if (!link && !local) { setError(`Paste a TikTok, Instagram or YouTube link, or type a dish like "birria tacos".`); return; }
    const id = ++runId.current;
    setError(null); setMatch(link ? null : local); setPhase("processing");
    setTimeout(() => stage.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    const minDelay = wait(3600);
    let next: Match | null = local;
    let failure: string | null = null;
    let nf: NotFood | null = null;
    if (link) {
      try {
        const res = await fetch(`/api/lookup?url=${encodeURIComponent(value.trim())}`);
        const d: Lookup = await res.json();
        if (id !== runId.current) return;
        if (res.ok && d.video && d.kind === "notfood") {
          nf = { video: d.video, tags: d.tags ?? [], caption: d.caption ?? "" };
          next = null;
        } else if (res.ok && d.video) {
          const r = d.recipe ?? (d.slug ? bySlug(d.slug) : undefined);
          if (r) next = { r, v: d.video, live: d.source, food: d.food };
        } else failure = d.error ?? "Oriane couldn't read that link.";
      } catch {
        failure = "Couldn't reach Oriane. Check your connection and try again.";
      }
      if (id !== runId.current) return;
      if (next) setMatch(next);
    }
    await minDelay;
    if (id !== runId.current) return;
    if (nf) { setNotFood(nf); setPhase("notfood"); return; }
    if (!next) { setPhase("idle"); setError(failure ?? "We couldn't read that link."); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    setPhase("book");
  };
  const tryOne = (r: Recipe, v: Video = r.source) => { setUrl(v.url); run(v.url); };
  const paste = async () => { try { const t = await navigator.clipboard.readText(); if (t) setUrl(t); } catch { /* clipboard blocked */ } };
  const reset = () => { runId.current++; setNotFood(null); setPhase("idle"); setMatch(null); setUrl(""); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return (
    <div className="bg-cream text-ink min-h-full overflow-x-hidden">
      <nav className="sticky top-0 z-40 bg-cream/85 backdrop-blur border-b border-line/70">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2 font-serif text-xl"><BookIcon /> Reel to Recipe</a>
          <div className="hidden md:flex items-center gap-8 text-sm text-muted">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#proven" className="hover:text-ink">Proven recipes</a>
            <a href="#plan" className="hover:text-ink">Meal plan</a>
          </div>
          <a href="/app" className="bg-ink text-cream text-sm font-medium px-4 py-2 rounded-full hover:bg-black">Open the app</a>
        </div>
      </nav>

      <header className="relative overflow-hidden">
        <div className="max-w-4xl mx-auto px-6 pt-20 pb-10 text-center">
          <div className="inline-flex items-center gap-2 text-xs font-medium bg-white border border-line rounded-full pl-1.5 pr-3 py-1 rise">
            <span className="bg-basil text-white rounded-full px-2 py-0.5">Live data</span>
            {fmt(TOTAL_VIDEOS)} real cooking videos from TikTok, Instagram and YouTube
          </div>
          <h1 className="font-serif text-5xl md:text-7xl leading-[1.02] tracking-tight mt-6 rise">
            Your saved reels,<br /><em className="text-tomato">finally</em> cooked.
          </h1>
          <p className="mt-6 text-lg text-muted max-w-xl mx-auto rise">
            Paste any food video. Recipe reels become a cookbook page. Mukbangs and food reviews tell you what the dish is, where to eat it in Dubai, and how to make it at home.
          </p>

          <form onSubmit={(e) => { e.preventDefault(); run(url); }} className="mt-10 max-w-2xl mx-auto rise">
            <div className={`flex items-center gap-2 bg-white rounded-2xl p-2 shadow-[0_20px_60px_-20px_rgba(31,26,23,0.25)] border ${error ? "border-tomato" : "border-line"} focus-within:border-ink transition`}>
              <span className="pl-3 text-muted"><LinkIcon /></span>
              <input
                value={url}
                onChange={(e) => { setUrl(e.target.value); setError(null); }}
                placeholder="Paste a recipe, mukbang or food review link"
                className="flex-1 min-w-0 bg-transparent outline-none text-[15px] py-3 placeholder:text-muted/70"
                aria-label="Recipe video link"
              />
              <button type="button" onClick={paste} className="hidden sm:inline-flex items-center gap-1.5 text-sm text-muted border border-line rounded-xl px-3 py-2 hover:text-ink"><ClipIcon /> Paste</button>
              <button type="submit" disabled={phase === "processing"} className="inline-flex items-center gap-2 bg-tomato text-white font-semibold rounded-xl px-5 py-3 hover:brightness-95 disabled:opacity-60">
                <span className="hidden sm:inline">Make it a recipe</span><span className="sm:hidden">Convert</span> <Arrow />
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-3 text-sm text-tomato">{error}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="text-muted">Try one:</span>
              {TRY.map((r) => (
                <button key={r.slug} type="button" onClick={() => tryOne(r)} className="flex items-center gap-2 bg-white border border-line rounded-full pl-1 pr-3 py-1 hover:border-ink transition">
                  <Img src={r.source.avatar} className="w-6 h-6 rounded-full" />
                  <span className="font-medium">{r.title}</span>
                  <span className="text-muted">@{r.source.handle}</span>
                </button>
              ))}
            </div>
          </form>
        </div>

        <Marquee onPick={tryOne} />
      </header>

      <div ref={stage} className="scroll-mt-20">
        {phase === "notfood" && notFood && (
          <section className="max-w-6xl mx-auto px-6 py-16"><NotFoodCard nf={notFood} onTry={(r) => { setNotFood(null); tryOne(r); }} onReset={reset} /></section>
        )}
        {(phase === "processing" || (phase === "book" && match)) && (
          <section className="max-w-6xl mx-auto px-6 py-16">
            {phase === "processing" ? <Processing m={match} /> : match!.food ? <FoodBook key={match!.r.slug} m={match!} onReset={reset} /> : <Book key={match!.r.slug + match!.v.url} m={match!} onReset={reset} />}
          </section>
        )}
      </div>

      <section className="border-y border-line bg-white/60">
        <div className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[[fmt(TOTAL_VIDEOS), "cooking videos analysed"], [fmt(TOTAL_VIEWS), "combined views"], [String(CREATORS), "creators credited by name"], ["3", "platforms: TikTok, Instagram, YouTube"]].map(([n, l]) => (
            <div key={l}><div className="font-serif text-4xl md:text-5xl">{n}</div><div className="mt-1 text-sm text-muted">{l}</div></div>
          ))}
        </div>
      </section>

      <section id="how" className="max-w-6xl mx-auto px-6 py-24 scroll-mt-16">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-tomato">How it works</div>
        <h2 className="font-serif text-4xl md:text-5xl mt-3 max-w-2xl">From a 60-second reel to a recipe you'll actually cook.</h2>
        <div className="mt-14 grid md:grid-cols-3 gap-6">
          {[
            ["01", "Paste the link", "Any TikTok, Instagram Reel or YouTube Short you saved and never made."],
            ["02", "We read the video", "Caption and spoken transcript become ingredients and steps. Then we count how many other creators made the same dish."],
            ["03", "It lands in your cookbook", "With the creator credited, a Proven badge, and one tap to add it to this week's plan and grocery list."],
          ].map(([n, t, d], i) => (
            <div key={n} className="relative bg-white border border-line rounded-3xl p-7">
              <div className="font-serif text-5xl text-line">{n}</div>
              <h3 className="mt-6 text-xl font-semibold">{t}</h3>
              <p className="mt-2 text-muted leading-relaxed">{d}</p>
              {i < 2 && <div className="hidden md:flex absolute top-1/2 -right-5 w-10 h-10 rounded-full bg-cream border border-line items-center justify-center text-muted z-10"><Arrow /></div>}
            </div>
          ))}
        </div>
      </section>

      <section id="proven" className="bg-ink text-cream scroll-mt-16">
        <div className="max-w-6xl mx-auto px-6 py-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-butter">Proven by the feed</div>
              <h2 className="font-serif text-4xl md:text-5xl mt-3 max-w-2xl">Don't cook a recipe that only worked once.</h2>
            </div>
            <p className="max-w-sm text-cream/70">Every recipe gets a badge from real numbers: how many videos exist for the dish across all three platforms, and how many people watched them.</p>
          </div>
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[...RECIPES].sort((a, b) => b.proof.videos - a.proof.videos).map((r) => {
              const t = proofTier(r.proof.videos);
              return (
                <button key={r.slug} onClick={() => tryOne(r)} className="group text-left bg-white/5 hover:bg-white/10 rounded-2xl overflow-hidden border border-white/10 transition">
                  <div className="relative aspect-[4/5] overflow-hidden">
                    <Img src={r.source.thumb} className="absolute inset-0 w-full h-full group-hover:scale-105 transition duration-500" />
                    <span className={`absolute top-2.5 left-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-full shadow ${t.tone}`}>{t.label}</span>
                  </div>
                  <div className="px-3 pt-3">
                    <div className="font-serif text-lg leading-tight line-clamp-2 min-h-[2.5em]">{r.title}</div>
                    <div className="mt-1 text-xs text-white/70">{fmt(r.proof.videos)} videos · {fmt(r.proof.totalViews)} views</div>
                  </div>
                  <div className="px-3 py-2.5 flex items-center gap-2 text-[11px] text-white/70 min-w-0">
                    <Pill p={r.source.platform} small /> @{r.source.handle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section id="plan" className="max-w-6xl mx-auto px-6 py-24 grid md:grid-cols-2 gap-14 items-center scroll-mt-16">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-tomato">Then actually cook it</div>
          <h2 className="font-serif text-4xl md:text-5xl mt-3">A week of meals and one grocery list.</h2>
          <p className="mt-5 text-muted text-lg leading-relaxed">Tap "Plan my week" and your recipes fill Monday to Sunday. The grocery list is built from the plan, grouped by aisle, with each item linked to the recipe that needs it.</p>
          <a href="/app#tab=plan" className="mt-8 inline-flex items-center gap-2 bg-ink text-cream font-medium px-5 py-3 rounded-full hover:bg-black">Open the planner <Arrow /></a>
        </div>
        <div className="bg-white border border-line rounded-3xl p-6 shadow-[0_30px_80px_-40px_rgba(31,26,23,0.35)]">
          <div className="flex items-baseline justify-between"><div className="font-serif text-2xl">This week</div><div className="text-sm text-muted">Dec 14 – Dec 20</div></div>
          <div className="mt-4 divide-y divide-line">
            {(["Mon", "Tue", "Wed", "Thu", "Fri"] as const).map((d, i) => {
              const r = RECIPES[[4, 1, 0, 7, 6][i]];
              return (
                <div key={d} className="flex items-center gap-4 py-3">
                  <div className="w-10 text-sm font-semibold text-muted">{d}</div>
                  <Img src={r.source.thumb} className="w-12 h-12 rounded-xl" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{r.title}</div>
                    <div className="text-xs text-muted">{r.meal} · {r.mins} min · @{r.source.handle}</div>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${proofTier(r.proof.videos).tone}`}>{proofTier(r.proof.videos).label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <div className="flex items-center gap-2 font-serif text-lg text-ink"><BookIcon /> Reel to Recipe</div>
          <div>Real content and metrics from <span className="text-ink font-medium">Oriane</span> · Design references from <span className="text-ink font-medium">Mobbin</span> · Built with <span className="text-ink font-medium">Devin</span></div>
          <div>Gather the Feeds · Dubai 2026</div>
        </div>
      </footer>
    </div>
  );
}

function Marquee({ onPick }: { onPick: (r: Recipe, v: Video) => void }) {
  const items = RECIPES.map((r) => ({ v: r.source as Video, r }));
  return (
    <div className="relative pb-20 marquee-mask">
      <div className="flex gap-4 w-max marquee">
        {[...items, ...items, ...items, ...items].map(({ v, r }, i) => (
          <button key={i} onClick={() => onPick(r, v)} aria-label={`Convert ${r.title} by @${v.handle}`} className="group w-[170px] rounded-2xl overflow-hidden bg-white shrink-0 shadow-md text-left border border-line" style={{ transform: `rotate(${(i % 5) - 2}deg)` }}>
            <div className="relative aspect-[9/12] overflow-hidden bg-line">
              <Img src={v.thumb} className="absolute inset-0 w-full h-full group-hover:scale-105 transition duration-500" />
              <div className="absolute top-2 left-2"><Pill p={v.platform} small /></div>
            </div>
            <div className="px-2.5 py-2">
              <div className="text-[11px] font-semibold truncate">@{v.handle}</div>
              <div className="text-[10px] text-muted">{fmt(v.views)} views · {fmtDate(v.publishedAt)}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

const STEPS = ["Fetching the reel from Oriane", "Reading the creator's caption", "Pulling ingredients from the transcript", "Counting other creators who made it", "Writing it into your cookbook"].filter((x) => x !== "Reading the creator's caption");

function Processing({ m }: { m: Match | null }) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => Math.min(x + 1, STEPS.length - 1)), 850); return () => clearInterval(t); }, []);
  const step = m ? i : 0;
  const chips = m ? m.r.ingredients.slice(0, 8) : [];
  return (
    <div className="grid md:grid-cols-[auto_1fr] gap-12 items-center max-w-4xl mx-auto rise">
      <div className="relative mx-auto">
        <div className="relative w-[240px] aspect-[9/16] rounded-[28px] overflow-hidden bg-ink shadow-2xl ring-4 ring-white">
          {m && <Img src={m.v.thumb} className="absolute inset-0 w-full h-full rise" />}
          <div className="absolute inset-0 bg-ink/30" />
          <div className="absolute left-0 right-0 h-24 bg-gradient-to-b from-transparent via-tomato/50 to-transparent scanline" />
          {m && <div className="absolute top-3 left-3"><Pill p={m.v.platform} small /></div>}
        </div>
        <div className="mt-3 text-center text-sm min-h-[40px]">
          {m ? (<><div className="font-semibold">@{m.v.handle}</div><div className="text-muted text-xs">{fmt(m.v.views)} views · {fmtDate(m.v.publishedAt)}</div></>) : <div className="text-muted">Looking it up on Oriane…</div>}
        </div>
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-tomato">Turning it into a recipe</div>
        <h3 className="font-serif text-4xl mt-2">{m ? m.r.title : "Finding your reel…"}</h3>
        <ul className="mt-8 space-y-4">
          {STEPS.map((s, k) => (
            <li key={s} className={`flex items-center gap-3 transition ${k <= step ? "opacity-100" : "opacity-30"}`}>
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${k < step ? "bg-basil text-white" : k === step ? "border-2 border-tomato border-t-transparent animate-spin" : "border border-line"}`}>
                {k < step ? "✓" : ""}
              </span>
              <span className="text-lg">{s}{k === 2 && k < step && m && <span className="text-muted"> · {fmt(m.r.proof.videos)} found</span>}</span>
            </li>
          ))}
        </ul>
        <div className="mt-8 h-1.5 bg-line rounded-full overflow-hidden"><div className={`h-full bg-tomato ${m ? "progress" : "w-1/4 animate-pulse"}`} /></div>
        <div className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Ingredients found</div>
        <div className="mt-3 flex flex-wrap gap-2 min-h-[64px]">
          {chips.map((c, k) => (
            <span key={c.item} className="chip bg-white border border-line shadow-sm rounded-full px-3 py-1 text-sm font-medium" style={{ animationDelay: `${0.9 + k * 0.25}s` }}>{c.item}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Book({ m, onReset }: { m: Match; onReset: () => void }) {
  const { r, v, live } = m;
  const isLive = r.slug.startsWith("live-");
  const meta = [r.meal, r.mins ? `${r.mins} min` : "", r.serves ? `Serves ${r.serves}` : ""].filter(Boolean).join(" · ");
  const [open, setOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [have, setHave] = useState<string[]>([]);
  useEffect(() => { const t = setTimeout(() => setOpen(true), 700); return () => clearTimeout(t); }, []);
  const t = proofTier(r.proof.videos);

  const LeftPage = (
    <div className="page-left h-full p-8 lg:p-10 flex flex-col">
      <ReelInfo v={v} live={live} />

      <div className="mt-auto pt-6">
        <div className="rounded-2xl bg-ink text-cream p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-butter">Proven by the feed</span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${t.tone}`}>{t.label}</span>
          </div>
          <div className="font-serif text-3xl mt-2">{fmt(r.proof.videos)} videos · {fmt(r.proof.totalViews)} views</div>
          <p className="text-sm text-cream/70 mt-1">Videos matching "{r.proof.query}" on TikTok, Instagram and YouTube. {t.blurb}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex shrink-0 -space-x-2">{r.alsoMadeBy.slice(0, 6).map((a) => <Img key={a.url} src={a.avatar} className="w-8 h-8 shrink-0 rounded-full ring-2 ring-ink" />)}</div>
            {r.proof.videos > r.alsoMadeBy.slice(0, 6).length && <span className="text-xs text-cream/70">and {fmt(Math.max(r.proof.videos - Math.min(r.alsoMadeBy.length, 6), 0))} more videos</span>}
          </div>
        </div>
      </div>
    </div>
  );

  const Ingredients = (
    <div className="page-right h-full p-8 lg:p-10 flex flex-col">
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-tomato">{meta}</div>
      <h3 className="font-serif text-4xl leading-tight mt-2">{r.title}</h3>
      <div className="mt-2 text-sm text-muted">Written from @{r.source.handle}'s caption and video</div>
      <div className="mt-6 flex items-baseline justify-between"><h4 className="font-semibold">Ingredients</h4><span className="text-xs text-muted">{have.length}/{r.ingredients.length} in your kitchen</span></div>
      {r.ingredients.length === 0 && (
        <div className="mt-3 text-sm text-muted">
          <p>@{r.source.handle} didn't list the ingredients in the caption. Here's what they wrote:</p>
          <p className="mt-3 italic text-ink/80 line-clamp-[8] whitespace-pre-line">{r.caption || "No caption."}</p>
        </div>
      )}
      <ul className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-x-6 overflow-y-auto no-scrollbar">
        {r.ingredients.map((g) => {
          const on = have.includes(g.item);
          return (
            <li key={g.item}>
              <button onClick={() => setHave((h) => (on ? h.filter((x) => x !== g.item) : [...h, g.item]))} className="w-full flex items-center gap-3 py-2 border-b border-dashed border-line text-left text-sm">
                <span className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center text-[10px] ${on ? "bg-basil border-basil text-white" : "border-muted/50"}`}>{on ? "✓" : ""}</span>
                <span className={on ? "line-through text-muted" : ""}>{g.item}</span>
                <span className="ml-auto text-muted whitespace-nowrap">{g.qty}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button onClick={() => setFlipped(true)} className="mt-auto self-end hidden md:inline-flex items-center gap-2 bg-ink text-cream font-medium px-5 py-2.5 rounded-full hover:bg-black">Turn the page: method <Arrow /></button>
    </div>
  );

  const Method = (
    <div className="page-left h-full p-8 lg:p-10 flex flex-col">
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Method</div>
      {r.steps.length === 0 && (
        <p className="mt-4 text-muted">The steps are shown in the video, not written in the caption. <a href={v.url} target="_blank" rel="noreferrer" className="text-tomato underline underline-offset-4">Watch it on {platformName(v.platform)}</a> and cook along.</p>
      )}
      <ol className="mt-4 space-y-4 overflow-y-auto no-scrollbar">
        {r.steps.map((s, k) => (
          <li key={k} className="flex gap-4">
            <span className="font-serif text-3xl text-tomato/80 leading-none w-8 shrink-0">{String(k + 1).padStart(2, "0")}</span>
            <p className="leading-relaxed">{s}</p>
          </li>
        ))}
      </ol>
      <button onClick={() => setFlipped(false)} className="mt-auto self-start hidden md:block text-sm text-muted hover:text-ink">← Back to ingredients</button>
    </div>
  );

  const Next = (
    <div className="page-right h-full p-8 lg:p-10 flex flex-col">
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-tomato">Saved to your cookbook</div>
      <h3 className="font-serif text-3xl mt-2">Cook it this week</h3>
      <div className="mt-5 flex flex-col gap-2">
        {isLive ? (
          <a href={v.url} target="_blank" rel="noreferrer" className="inline-flex items-center justify-between bg-tomato text-white font-semibold px-5 py-3 rounded-xl hover:brightness-95">Watch the original on {platformName(v.platform)} <Arrow /></a>
        ) : (
          <>
            <a href={`/app#open=${r.slug}`} className="inline-flex items-center justify-between bg-tomato text-white font-semibold px-5 py-3 rounded-xl hover:brightness-95">Add to my week <Arrow /></a>
            <a href="/app#tab=groceries" className="inline-flex items-center justify-between border border-line bg-white font-medium px-5 py-3 rounded-xl hover:border-ink">See the grocery list <Arrow /></a>
          </>
        )}
      </div>
      {r.alsoMadeBy.length > 0 && <h4 className="mt-7 font-semibold">Also made by</h4>}
      <div className="mt-3 grid grid-cols-3 gap-3">
        {r.alsoMadeBy.slice(0, 3).map((a) => (
          <a key={a.url} href={a.url} target="_blank" rel="noreferrer" className="block">
            <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-line">
              <Img src={a.thumb} className="absolute inset-0 w-full h-full" />
              <div className="absolute top-1.5 left-1.5"><Pill p={a.platform} small /></div>
            </div>
            <div className="mt-1 text-xs font-medium truncate">@{a.handle}</div>
            <div className="text-[10px] text-muted">{fmt(a.views)} views · {fmtDate(a.publishedAt)}</div>
          </a>
        ))}
      </div>
      <button onClick={onReset} className="mt-auto self-end text-sm text-muted hover:text-ink">Convert another reel →</button>
    </div>
  );

  return <BookFrame open={open} flipped={flipped} kicker="My cookbook" title={r.title} sub={`from @${r.source.handle}`} pages={[LeftPage, Ingredients, Method, Next]} />;
}

function BookFrame({ open, flipped, kicker, title, sub, pages }: { open: boolean; flipped: boolean; kicker: string; title: string; sub: string; pages: React.ReactNode[] }) {
  const [left, front, back, under] = pages;
  return (
    <div>
      <div className="hidden md:block book-stage">
        <div className={`book ${open ? "is-open" : ""} ${flipped ? "leaf-flipped" : ""}`}>
          <div className="book-base" />
          <div className="sheet sheet-under">{under}</div>
          <div className={`sheet leaf ${flipped ? "is-flipped" : ""}`}>
            <div className="face face-front">{front}</div>
            <div className="face face-back">{back}</div>
          </div>
          <div className="sheet cover">
            <div className="face face-front cover-front">
              <div className="h-full flex flex-col items-center justify-center text-center px-10">
                <div className="text-[11px] tracking-[0.35em] uppercase text-butter/90">{kicker}</div>
                <div className="w-12 h-px bg-butter/60 my-5" />
                <div className="font-serif text-4xl text-cream leading-tight">{title}</div>
                <div className="mt-4 text-sm text-cream/70">{sub}</div>
              </div>
            </div>
            <div className="face face-back">{left}</div>
          </div>
        </div>
      </div>
      <div className="md:hidden space-y-4 rise">
        {pages.map((p, k) => <div key={k} className="bg-[#FFFDF8] border border-line rounded-3xl">{p}</div>)}
      </div>
    </div>
  );
}

function ReelInfo({ v, live }: { v: Video; live?: string }) {
  return (
    <>
      <div className="flex items-center gap-2"><span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Your reel</span>{live && <span className="text-[10px] font-semibold bg-basil text-white rounded-full px-2 py-0.5">Live from Oriane</span>}</div>
      <div className="mt-4 flex gap-5">
        <a href={v.url} target="_blank" rel="noreferrer" aria-label={`Watch @${v.handle} on ${platformName(v.platform)}`} className="relative w-[110px] shrink-0 aspect-[9/16] rounded-xl overflow-hidden bg-line group">
          <Img src={v.thumb} className="absolute inset-0 w-full h-full" />
          <div className="absolute inset-0 ring-1 ring-inset ring-black/10 rounded-xl group-hover:bg-black/10 transition" />
          <span aria-hidden className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-white/95 shadow flex items-center justify-center text-ink text-[10px]">▶</span>
        </a>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Img src={v.avatar} className="w-9 h-9 rounded-full" />
            <div className="min-w-0"><div className="font-semibold truncate">{v.name}</div><div className="text-xs text-muted">@{v.handle}</div></div>
          </div>
          <div className="mt-3"><Pill p={v.platform} /></div>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Views</dt><dd className="font-semibold">{fmt(v.views)}</dd>
            <dt className="text-muted">Likes</dt><dd className="font-semibold">{fmt(v.likes)}</dd>
            <dt className="text-muted">Posted</dt><dd className="font-semibold">{fmtDate(v.publishedAt)}</dd>
          </dl>
          <a href={v.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-tomato font-medium underline underline-offset-4">Watch on {platformName(v.platform)}</a>
        </div>
      </div>
    </>
  );
}

function FoodBook({ m, onReset }: { m: Match; onReset: () => void }) {
  const { r, v, live } = m;
  const f = m.food!;
  const [open, setOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOpen(true), 700); return () => clearTimeout(t); }, []);
  const by = f.recipeBy;

  const Left = (
    <div className="page-left h-full p-8 lg:p-10 flex flex-col">
      <ReelInfo v={v} live={live} />
      <div className="mt-auto pt-6">
        <div className="rounded-2xl bg-ink text-cream p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-butter">Why it's special</span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-butter text-ink">{proofTier(r.proof.videos).label}</span>
          </div>
          <ul className="mt-3 space-y-2 text-sm text-cream/85">
            {f.why.map((w) => <li key={w} className="flex gap-2"><span className="text-butter">✦</span><span>{w}</span></li>)}
          </ul>
        </div>
      </div>
    </div>
  );

  const Where = (
    <div className="page-right h-full p-8 lg:p-10 flex flex-col">
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-tomato">Spotted in your feed</div>
      <h3 className="font-serif text-4xl leading-tight mt-2">{r.title}</h3>
      <div className="mt-2 text-sm text-muted">No recipe in this video, so we found where to eat it and who wrote down how to make it.</div>
      <div className="mt-5 flex items-baseline justify-between"><h4 className="font-semibold">Where to get it in Dubai</h4><span className="text-xs text-muted">{fmt(f.dubaiVideos)} geotagged videos</span></div>
      <ul className="mt-2 divide-y divide-dashed divide-line overflow-y-auto no-scrollbar">
        {f.spots.map((s) => (
          <li key={s.name} className="py-2.5 flex gap-3 items-center">
            <a href={s.video.url} target="_blank" rel="noreferrer" className="relative w-12 h-16 shrink-0 rounded-lg overflow-hidden bg-line"><Img src={s.video.thumb} className="absolute inset-0 w-full h-full" /></a>
            <div className="min-w-0 flex-1">
              <div className="font-semibold break-words leading-snug">{s.name} <span className="font-normal text-xs text-muted">· {s.area}</span></div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted"><Pill p={s.video.platform} small /><span>@{s.video.handle}</span><span>· {fmt(s.video.views)} views</span><span>· {fmtDate(s.video.publishedAt)}</span></div>
            </div>
            <a href={s.maps} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-medium border border-line rounded-full px-3 py-1 hover:border-ink">Map</a>
          </li>
        ))}
        {f.spots.length === 0 && (
          <li className="py-3 text-sm text-muted">No geotagged Dubai videos for this dish yet. <a className="text-tomato underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/${encodeURIComponent(r.title + " Dubai")}`}>Search the map</a></li>
        )}
      </ul>
      <button onClick={() => setFlipped(true)} className="mt-auto self-end hidden md:inline-flex items-center gap-2 bg-ink text-cream font-medium px-5 py-2.5 rounded-full hover:bg-black">Turn the page: make it at home <Arrow /></button>
    </div>
  );

  const Home = (
    <div className="page-left h-full p-8 lg:p-10 flex flex-col">
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Make it at home</div>
      {by ? (
        <>
          <div className="mt-3 flex items-center gap-3">
            <Img src={by.avatar} className="w-9 h-9 rounded-full" />
            <div className="min-w-0 text-sm"><div className="font-semibold">Recipe by @{by.handle}</div><div className="text-xs text-muted"><Pill p={by.platform} small /> {fmt(by.views)} views · {fmtDate(by.publishedAt)} · <a href={by.url} target="_blank" rel="noreferrer" className="text-tomato underline">watch</a></div></div>
          </div>
          <h4 className="mt-5 font-semibold">Ingredients</h4>
          <ul className="mt-2 grid grid-cols-1 lg:grid-cols-2 gap-x-6 overflow-y-auto no-scrollbar">
            {r.ingredients.map((g) => (
              <li key={g.item} className="flex items-center gap-3 py-1.5 border-b border-dashed border-line text-sm"><span>{g.item}</span><span className="ml-auto text-muted whitespace-nowrap">{g.qty}</span></li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-4 text-muted">No creator has written down a recipe for this one yet. Watch the spots on the right and taste it first.</p>
      )}
      <button onClick={() => setFlipped(false)} className="mt-auto self-start hidden md:block text-sm text-muted hover:text-ink">← Back to where to eat it</button>
    </div>
  );

  const Method = (
    <div className="page-right h-full p-8 lg:p-10 flex flex-col">
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-tomato">Method</div>
      <ol className="mt-4 space-y-3 overflow-y-auto no-scrollbar">
        {r.steps.slice(0, 7).map((s, k) => (
          <li key={k} className="flex gap-4"><span className="font-serif text-2xl text-tomato/80 leading-none w-7 shrink-0">{String(k + 1).padStart(2, "0")}</span><p className="leading-relaxed text-sm">{s}</p></li>
        ))}
      </ol>
      {r.steps.length === 0 && <p className="mt-4 text-muted">{by ? <>The steps are in <a href={by.url} target="_blank" rel="noreferrer" className="text-tomato underline underline-offset-4">@{by.handle}'s video</a>.</> : "Steps will appear here once a creator posts them."}</p>}
      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        {f.curatedSlug ? <a href={`/app#open=${f.curatedSlug}`} className="inline-flex items-center gap-2 bg-tomato text-white font-semibold px-4 py-2.5 rounded-xl hover:brightness-95">Add to my week <Arrow /></a> : <span />}
        <button onClick={onReset} className="text-sm text-muted hover:text-ink">Convert another reel →</button>
      </div>
    </div>
  );

  return <BookFrame open={open} flipped={flipped} kicker="Spotted in your feed" title={r.title} sub={`from @${v.handle}`} pages={[Left, Where, Home, Method]} />;
}

function NotFoodCard({ nf, onTry, onReset }: { nf: NotFood; onTry: (r: Recipe) => void; onReset: () => void }) {
  const v = nf.video;
  return (
    <div className="max-w-3xl mx-auto bg-white border border-line rounded-3xl p-6 md:p-8 grid md:grid-cols-[auto_1fr] gap-8 items-center rise">
      <a href={v.url} target="_blank" rel="noreferrer" className="relative w-[150px] mx-auto aspect-[9/16] rounded-2xl overflow-hidden bg-line">
        <Img src={v.thumb} className="absolute inset-0 w-full h-full grayscale-[60%]" />
        <div className="absolute top-2 left-2"><Pill p={v.platform} small /></div>
      </a>
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-tomato">Not a food video</div>
        <h3 className="font-serif text-3xl md:text-4xl mt-2">This reel isn't about food.</h3>
        <p className="mt-3 text-muted">We checked the caption, hashtags and transcript of @{v.handle}'s video ({fmt(v.views)} views · {fmtDate(v.publishedAt)}) and didn't find a dish. We only turn food videos into recipes, so we won't make one up.</p>
        {nf.tags.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{nf.tags.map((t) => <span key={t} className="text-xs bg-cream border border-line rounded-full px-2 py-0.5 text-muted">{t}</span>)}</div>}
        <div className="mt-5 text-sm text-muted">Try a food reel instead:</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {TRY.map((r) => <button key={r.slug} onClick={() => onTry(r)} className="text-sm bg-cream border border-line rounded-full px-3 py-1 hover:border-ink">{r.title}</button>)}
          <button onClick={onReset} className="text-sm text-muted underline px-2">Paste another link</button>
        </div>
      </div>
    </div>
  );
}

function BookIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-tomato" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14" /></svg>;
}
function LinkIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7" /></svg>;
}
function ClipIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 4h6v3H9zM7 5H5v16h14V5h-2" /></svg>;
}
