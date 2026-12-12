import { useEffect, useMemo, useState } from "react";
import { RECIPES, bySlug, fmt, fmtDate, platformName, platformColor, proofTier, type Recipe, type Video } from "./data";

type Tab = "cookbook" | "plan" | "groceries";
const DAYS = [
  { key: "mon", d: "M", n: 14 }, { key: "tue", d: "T", n: 15 }, { key: "wed", d: "W", n: 16 }, { key: "thu", d: "T", n: 17 },
  { key: "fri", d: "F", n: 18 }, { key: "sat", d: "S", n: 19 }, { key: "sun", d: "S", n: 20 },
];
const DAY_NAMES: Record<string, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
const MEAL_ORDER = ["Breakfast", "Lunch", "Dinner", "Dessert"];

function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : init; } catch { return init; } });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)); }, [key, v]);
  return [v, setV] as const;
}

function Img({ src, className, alt = "" }: { src: string | null; className?: string; alt?: string }) {
  return src ? <img src={src} alt={alt} referrerPolicy="no-referrer" loading="lazy" className={`object-cover ${className ?? ""}`} /> : <div className={`bg-line ${className ?? ""}`} />;
}

function PlatformPill({ p, small }: { p: string; small?: boolean }) {
  return <span className={`${platformColor(p)} ${small ? "text-[9px] px-1.5 py-0.5" : "text-[10px] px-2 py-0.5"} rounded-full font-semibold tracking-wide`}>{platformName(p)}</span>;
}

function Meta({ v }: { v: Video }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-muted">
      <PlatformPill p={v.platform} small />
      <span className="font-semibold text-ink">{fmt(v.views)} views</span>
      <span>·</span>
      <span>{fmtDate(v.publishedAt)}</span>
    </div>
  );
}

const INITIAL = ["cucumber-salad", "marry-me-chicken", "shakshuka", "overnight-oats"];

export default function App() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const [tab, setTab] = useState<Tab>((hash.get("tab") as Tab) || "cookbook");
  const [cooked, setCooked] = useStored<string[]>("r2r.cooked", INITIAL);
  const [plan, setPlan] = useStored<Record<string, string[]>>("r2r.plan", {});
  const [checked, setChecked] = useStored<string[]>("r2r.checked", []);
  const [open, setOpen] = useState<string | null>(hash.get("open"));
  const [converting, setConverting] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(null), 1800); };
  const convert = (slug: string) => {
    setConverting(slug);
    setTimeout(() => { setCooked((c) => (c.includes(slug) ? c : [slug, ...c])); setConverting(null); setOpen(slug); }, 2200);
  };
  const addToPlan = (slug: string, day: string) => {
    setPlan((p) => ({ ...p, [day]: [...(p[day] ?? []).filter((s) => s !== slug), slug] }));
    flash(`Added to ${DAY_NAMES[day]}`);
  };
  const reset = () => { setCooked(INITIAL); setPlan({}); setChecked([]); setTab("cookbook"); };

  return (
    <div className="min-h-full flex items-center justify-center gap-16 p-0 sm:p-8">
      <aside className="hidden lg:block max-w-sm">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-tomato">Gather the Feeds · Dubai</div>
        <h1 className="font-serif text-5xl leading-[1.05] mt-3">Reel to Recipe</h1>
        <p className="mt-4 text-muted leading-relaxed">You save hundreds of cooking reels and never cook any of them. Reel to Recipe turns them into a cookbook, a week of meals and a grocery list.</p>
        <p className="mt-3 text-muted leading-relaxed">The <span className="font-semibold text-ink">Proven</span> badge tells you how many creators have made a dish, using real view counts.</p>
        <div className="mt-6 text-xs text-muted space-y-1">
          <div>Real content and metrics: <span className="text-ink font-medium">Oriane</span></div>
          <div>Screen references: <span className="text-ink font-medium">Mobbin</span> (Blue Apron, BitePal)</div>
          <div>Built by: <span className="text-ink font-medium">Devin</span></div>
        </div>
        <div className="mt-6 flex gap-4 text-xs text-muted"><a href="/" className="underline">← Back to the website</a><button onClick={reset} className="underline">Reset demo</button></div>
      </aside>

      <div className="relative w-full sm:w-[390px] h-[100dvh] sm:h-[min(844px,calc(100dvh-64px))] bg-cream sm:rounded-[44px] sm:shadow-2xl sm:ring-[10px] sm:ring-ink overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
          {tab === "cookbook" && <Cookbook cooked={cooked} onOpen={setOpen} onConvert={convert} plan={plan} />}
          {tab === "plan" && <Plan plan={plan} setPlan={setPlan} cooked={cooked} onOpen={setOpen} flash={flash} />}
          {tab === "groceries" && <Groceries plan={plan} checked={checked} setChecked={setChecked} goPlan={() => setTab("plan")} />}
        </div>

        <nav className="absolute bottom-0 inset-x-0 bg-cream/95 backdrop-blur border-t border-line px-6 pt-2 pb-6 flex justify-around">
          {([["cookbook", "Cookbook", "M4 5a2 2 0 012-2h11v16H6a2 2 0 00-2 2V5zm0 16a2 2 0 012-2h11"], ["plan", "Plan", "M5 4h14v16H5zM5 9h14M9 2v4M15 2v4"], ["groceries", "Groceries", "M3 4h2l2.5 11h11L21 7H6.5M9 20a1 1 0 100-2 1 1 0 000 2zm9 0a1 1 0 100-2 1 1 0 000 2z"]] as const).map(([k, l, d]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex flex-col items-center gap-1 text-[11px] font-medium ${tab === k ? "text-tomato" : "text-muted"}`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
              {l}
              {k === "plan" && Object.values(plan).flat().length > 0 && <span className="absolute -mt-1 ml-6 w-2 h-2 rounded-full bg-tomato" />}
            </button>
          ))}
        </nav>

        {converting && <Converting r={bySlug(converting)} />}
        {open && <RecipeSheet r={bySlug(open)} onClose={() => setOpen(null)} onAdd={addToPlan} />}
        {toast && <div className="absolute top-14 left-1/2 -translate-x-1/2 bg-ink text-white text-sm px-4 py-2 rounded-full rise z-50">{toast}</div>}
      </div>
    </div>
  );
}

function StatusBar() {
  return <div className="h-11 flex items-center justify-between px-7 text-[13px] font-semibold"><span>3:15</span><span className="tracking-widest">●●● ▮</span></div>;
}

function Cookbook({ cooked, onOpen, onConvert, plan }: { cooked: string[]; onOpen: (s: string) => void; onConvert: (s: string) => void; plan: Record<string, string[]> }) {
  const [filter, setFilter] = useState("All");
  const [q, setQ] = useState("");
  const saved = RECIPES.filter((r) => !cooked.includes(r.slug));
  const mine = cooked.map(bySlug).filter((r) => (filter === "All" || r.meal === filter) && r.title.toLowerCase().includes(q.toLowerCase()));
  const planned = Object.values(plan).flat().length;
  return (
    <div>
      <StatusBar />
      <header className="px-5 pt-2">
        <div className="text-sm text-muted">Saturday, 12 December</div>
        <h1 className="font-serif text-[34px] leading-tight">Your cookbook</h1>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[[RECIPES.length, "reels saved"], [cooked.length, "turned into recipes"], [planned, "meals planned"]].map(([n, l]) => (
            <div key={l as string} className="bg-white rounded-2xl border border-line px-3 py-2.5">
              <div className="font-serif text-2xl">{n}</div>
              <div className="text-[11px] text-muted leading-tight">{l}</div>
            </div>
          ))}
        </div>
      </header>

      {saved.length > 0 && (
        <section className="mt-6">
          <div className="px-5 flex items-baseline justify-between">
            <h2 className="font-semibold">Saved reels, never cooked</h2>
            <span className="text-xs text-muted">{saved.length} waiting</span>
          </div>
          <div className="mt-3 flex gap-3 overflow-x-auto no-scrollbar px-5 snap-x">
            {saved.map((r) => (
              <div key={r.slug} className="snap-start shrink-0 w-[150px]">
                <div className="relative aspect-[9/14] rounded-2xl overflow-hidden bg-line">
                  <Img src={r.source.thumb} className="absolute inset-0 w-full h-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                  <div className="absolute top-2 left-2"><PlatformPill p={r.source.platform} small /></div>
                  <div className="absolute bottom-2 left-2 right-2 text-white">
                    <div className="text-[11px] opacity-90">@{r.source.handle}</div>
                    <div className="text-[11px] font-semibold">▶ {fmt(r.source.views)} · {fmtDate(r.source.publishedAt)}</div>
                  </div>
                </div>
                <button onClick={() => onConvert(r.slug)} className="mt-2 w-full bg-tomato text-white text-xs font-semibold rounded-full py-2 active:scale-95 transition">Make it a recipe</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-7 px-5">
        <div className="flex items-center bg-white border border-line rounded-full px-4 py-2.5 gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7A6F66" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your recipes" className="bg-transparent outline-none text-sm flex-1" />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
          {["All", ...MEAL_ORDER].map((m) => (
            <button key={m} onClick={() => setFilter(m)} className={`px-3.5 py-1.5 rounded-full text-xs font-medium border ${filter === m ? "bg-ink text-white border-ink" : "bg-white border-line"}`}>{m}</button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {mine.map((r) => <RecipeCard key={r.slug} r={r} onOpen={onOpen} />)}
          {mine.length === 0 && <div className="col-span-2 text-sm text-muted text-center py-8">No recipes match. Turn a saved reel into one above.</div>}
        </div>
      </section>
    </div>
  );
}

function RecipeCard({ r, onOpen }: { r: Recipe; onOpen: (s: string) => void }) {
  const t = proofTier(r.proof.videos);
  return (
    <button onClick={() => onOpen(r.slug)} className="text-left rise">
      <div className="relative aspect-square rounded-2xl overflow-hidden">
        <Img src={r.source.thumb} className="w-full h-full" />
        <span className={`absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5 rounded-full ${t.tone}`}>✓ {t.label}</span>
      </div>
      <div className="mt-2 font-semibold text-[14px] leading-snug">{r.title}</div>
      <div className="text-[11px] text-muted mt-0.5">{r.mins} min · @{r.source.handle}</div>
      <div className="text-[11px] text-muted">{platformName(r.source.platform)} · {fmt(r.source.views)} views</div>
    </button>
  );
}

function Converting({ r }: { r: Recipe }) {
  const [step, setStep] = useState(0);
  useEffect(() => { const i = setInterval(() => setStep((s) => Math.min(s + 1, 3)), 550); return () => clearInterval(i); }, []);
  const lines = [`Reading @${r.source.handle}'s caption`, "Pulling ingredients from the transcript", `Checking ${fmt(r.proof.videos)} other "${r.proof.query}" videos`, "Writing your recipe card"];
  return (
    <div className="absolute inset-0 z-40 bg-ink/90 backdrop-blur-sm flex flex-col items-center justify-center px-10 text-white">
      <div className="relative w-40 aspect-[9/14] rounded-2xl overflow-hidden ring-2 ring-white/20">
        <Img src={r.source.thumb} className="w-full h-full" />
        <div className="scanline absolute inset-x-0 h-0.5 bg-butter shadow-[0_0_16px_4px_rgba(246,215,122,.7)]" />
      </div>
      <div className="mt-6 space-y-2 w-full">
        {lines.map((l, i) => (
          <div key={l} className={`flex items-center gap-2 text-sm transition ${i <= step ? "opacity-100" : "opacity-30"}`}>
            <span className={`w-4 h-4 rounded-full grid place-items-center text-[10px] ${i < step ? "bg-basil" : "border border-white/40"}`}>{i < step ? "✓" : ""}</span>{l}
          </div>
        ))}
      </div>
    </div>
  );
}

function RecipeSheet({ r, onClose, onAdd }: { r: Recipe; onClose: () => void; onAdd: (s: string, d: string) => void }) {
  const [tab, setTab] = useState<"ing" | "steps">("ing");
  const [have, setHave] = useState<number[]>([]);
  const [picking, setPicking] = useState(false);
  const t = proofTier(r.proof.videos);
  const s = r.source;
  return (
    <div className="absolute inset-0 z-30 bg-cream overflow-y-auto no-scrollbar rise">
      <div className="relative h-[340px]">
        <Img src={s.thumb} className="absolute inset-0 w-full h-full" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/70" />
        <button onClick={onClose} className="absolute top-12 left-4 w-10 h-10 rounded-full bg-white/90 grid place-items-center text-lg">←</button>
        <a href={s.url} target="_blank" rel="noreferrer" className="absolute top-12 right-4 bg-white/90 rounded-full px-3 py-2 text-xs font-semibold flex items-center gap-1">▶ Watch on {platformName(s.platform)}</a>
        <div className="absolute bottom-4 left-5 right-5 text-white">
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${t.tone}`}>✓ {t.label}</span>
          <h1 className="font-serif text-[30px] leading-tight mt-2">{r.title}</h1>
        </div>
      </div>

      <div className="px-5 pt-4">
        <div className="flex items-center gap-3">
          <Img src={s.avatar} className="w-10 h-10 rounded-full" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm truncate">{s.name} {s.verified && <span className="text-[#3897F0]">✔</span>}</div>
            <div className="text-xs text-muted">@{s.handle} · {fmt(s.followers)} followers</div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          {[[fmt(s.views), "views"], [fmt(s.likes), "likes"], [fmt(s.comments), "comments"], [fmtDate(s.publishedAt).replace(/, \d{4}/, ""), fmtDate(s.publishedAt).slice(-4)]].map(([a, b]) => (
            <div key={b} className="bg-white border border-line rounded-xl py-2"><div className="font-semibold text-sm">{a}</div><div className="text-[10px] text-muted">{b}</div></div>
          ))}
        </div>
        <div className="mt-3 flex gap-2 flex-wrap text-[11px]">
          <span className="px-2.5 py-1 rounded-full bg-white border border-line">{r.mins} min</span>
          <span className="px-2.5 py-1 rounded-full bg-white border border-line">Serves {r.serves}</span>
          {r.kcal && <span className="px-2.5 py-1 rounded-full bg-white border border-line">{r.kcal} kcal · {r.protein}g protein</span>}
          {r.tags.map((x) => <span key={x} className="px-2.5 py-1 rounded-full bg-white border border-line">{x}</span>)}
        </div>

        <div className="mt-5 rounded-2xl bg-ink text-white p-4">
          <div className="flex items-center justify-between">
            <div className="text-xs uppercase tracking-widest text-butter font-semibold">Proven by the feed</div>
            <span className="text-[10px] text-white/60">via Oriane</span>
          </div>
          <div className="mt-2 font-serif text-2xl leading-tight">{r.proof.videos.toLocaleString()} videos · {fmt(r.proof.totalViews)} views</div>
          <div className="text-xs text-white/70 mt-1">Creators posting "{r.proof.query}" on TikTok, Instagram and YouTube. {t.blurb}</div>
          <div className="mt-3 text-[11px] text-white/60">Also made by</div>
          <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
            {r.alsoMadeBy.map((v) => (
              <a key={v.handle} href={v.url} target="_blank" rel="noreferrer" className="shrink-0 w-[104px]">
                <div className="relative aspect-[9/13] rounded-xl overflow-hidden"><Img src={v.thumb} className="w-full h-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  <div className="absolute bottom-1.5 left-1.5 right-1.5 text-[10px] leading-tight"><div className="truncate">@{v.handle}</div><div className="font-semibold">▶ {fmt(v.views)}</div></div>
                  <div className="absolute top-1.5 left-1.5"><PlatformPill p={v.platform} small /></div>
                </div>
                <div className="text-[9px] text-white/60 mt-1">{fmtDate(v.publishedAt)}</div>
              </a>
            ))}
          </div>
        </div>

        <div className="mt-5 flex border-b border-line">
          {([["ing", `Ingredients (${r.ingredients.length})`], ["steps", `Steps (${r.steps.length})`]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex-1 pb-2.5 text-sm font-semibold ${tab === k ? "text-ink border-b-2 border-tomato" : "text-muted"}`}>{l}</button>
          ))}
        </div>
        {tab === "ing" ? (
          <ul className="divide-y divide-line">
            {r.ingredients.map((g, i) => (
              <li key={i} onClick={() => setHave((h) => (h.includes(i) ? h.filter((x) => x !== i) : [...h, i]))} className="flex items-center gap-3 py-3 cursor-pointer">
                <span className={`w-5 h-5 rounded-md border grid place-items-center text-[11px] ${have.includes(i) ? "bg-basil border-basil text-white" : "border-line bg-white"}`}>{have.includes(i) ? "✓" : ""}</span>
                <span className={`flex-1 text-sm ${have.includes(i) ? "line-through text-muted" : ""}`}>{g.item}</span>
                <span className="text-sm text-muted">{g.qty}</span>
              </li>
            ))}
          </ul>
        ) : (
          <ol className="mt-3 space-y-4">
            {r.steps.map((st, i) => (
              <li key={i} className="flex gap-3"><span className="font-serif text-tomato text-xl w-6 shrink-0">{i + 1}</span><span className="text-sm leading-relaxed">{st}</span></li>
            ))}
          </ol>
        )}
        <p className="mt-5 text-[11px] text-muted">Recipe taken from the caption and transcript of <a className="underline" href={s.url} target="_blank" rel="noreferrer">@{s.handle}'s {platformName(s.platform)} video</a> ({fmtDate(s.publishedAt)}). All credit to the creator.</p>
        <div className="h-28" />
      </div>

      <div className="sticky bottom-0 inset-x-0 p-4 pb-6 bg-gradient-to-t from-cream via-cream to-transparent">
        <button onClick={() => setPicking(true)} className="w-full bg-ink text-white rounded-full py-3.5 font-semibold active:scale-[.98] transition">Add to my week</button>
      </div>

      {picking && (
        <div className="fixed sm:absolute inset-0 z-40 bg-black/40 flex items-end" onClick={() => setPicking(false)}>
          <div className="w-full bg-cream rounded-t-3xl p-5 pb-8 rise" onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 rounded-full bg-line mx-auto" />
            <div className="font-serif text-xl mt-3">Cook it on…</div>
            <div className="mt-4 grid grid-cols-7 gap-1.5">
              {DAYS.map((d) => (
                <button key={d.key} onClick={() => { onAdd(r.slug, d.key); setPicking(false); }} className="bg-white border border-line rounded-2xl py-3 hover:border-tomato">
                  <div className="text-[11px] text-muted">{d.d}</div><div className="font-semibold">{d.n}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Plan({ plan, setPlan, cooked, onOpen, flash }: { plan: Record<string, string[]>; setPlan: (p: Record<string, string[]>) => void; cooked: string[]; onOpen: (s: string) => void; flash: (t: string) => void }) {
  const [day, setDay] = useState("mon");
  const items = (plan[day] ?? []).map(bySlug).sort((a, b) => MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal));
  const autoPlan = () => {
    const pool = cooked.map(bySlug);
    const pick = (meal: string, i: number) => { const l = pool.filter((r) => r.meal === meal); return l.length ? l[i % l.length].slug : null; };
    const next: Record<string, string[]> = {};
    DAYS.forEach((d, i) => { next[d.key] = [pick("Breakfast", i), pick("Lunch", i + 1), pick("Dinner", i)].filter(Boolean) as string[]; });
    if (pool.some((r) => r.meal === "Dessert")) next.sat = [...next.sat, pool.find((r) => r.meal === "Dessert")!.slug];
    setPlan(next); flash("Your week is planned");
  };
  const total = Object.values(plan).flat().length;
  const views = Object.values(plan).flat().reduce((a, s) => a + (bySlug(s).source.views ?? 0), 0);
  return (
    <div>
      <StatusBar />
      <header className="px-5 pt-2 flex items-end justify-between">
        <div><div className="text-sm text-muted">Dec 14 – Dec 20</div><h1 className="font-serif text-[34px] leading-tight">This week</h1></div>
        <button onClick={autoPlan} className="bg-tomato text-white text-xs font-semibold rounded-full px-3.5 py-2">Plan my week</button>
      </header>
      <div className="mt-4 px-5 grid grid-cols-7 gap-1.5">
        {DAYS.map((d) => (
          <button key={d.key} onClick={() => setDay(d.key)} className={`rounded-2xl py-2.5 border ${day === d.key ? "bg-ink text-white border-ink" : "bg-white border-line"}`}>
            <div className={`text-[11px] ${day === d.key ? "text-white/70" : "text-muted"}`}>{d.d}</div>
            <div className="font-semibold">{d.n}</div>
            <div className="flex justify-center gap-0.5 mt-1 h-1">{(plan[d.key] ?? []).map((s) => <span key={s} className="w-1 h-1 rounded-full bg-tomato" />)}</div>
          </button>
        ))}
      </div>
      {total > 0 && <div className="mx-5 mt-4 text-xs text-muted">{total} meals from {new Set(Object.values(plan).flat().map((s) => bySlug(s).source.handle)).size} creators, with {fmt(views)} views between them.</div>}
      <div className="mt-4 px-5 space-y-3">
        <h2 className="font-semibold">{DAY_NAMES[day]}</h2>
        {items.length === 0 && (
          <div className="bg-white border border-dashed border-line rounded-2xl p-6 text-center text-sm text-muted">Nothing planned yet. Tap <b className="text-ink">Plan my week</b> or add a recipe from your cookbook.</div>
        )}
        {items.map((r) => (
          <div key={r.slug} className="bg-white border border-line rounded-2xl p-3 flex gap-3 items-center rise">
            <button onClick={() => onOpen(r.slug)}><Img src={r.source.thumb} className="w-16 h-16 rounded-full" /></button>
            <button onClick={() => onOpen(r.slug)} className="flex-1 text-left min-w-0">
              <div className="text-[10px] uppercase tracking-widest text-tomato font-semibold">{r.meal}</div>
              <div className="font-semibold text-sm truncate">{r.title}</div>
              <Meta v={r.source} />
            </button>
            <button onClick={() => setPlan({ ...plan, [day]: (plan[day] ?? []).filter((s) => s !== r.slug) })} className="text-muted text-lg px-2">×</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Groceries({ plan, checked, setChecked, goPlan }: { plan: Record<string, string[]>; checked: string[]; setChecked: (c: string[]) => void; goPlan: () => void }) {
  const groups = useMemo(() => {
    const m = new Map<string, { item: string; qty: string[]; for: Set<string> }>();
    Object.values(plan).flat().forEach((s) => {
      const r = bySlug(s);
      r.ingredients.forEach((g) => {
        const k = g.item.toLowerCase().replace(/,.*$/, "").replace(/\(.*\)/, "").trim();
        const e = m.get(k) ?? { item: g.item.replace(/,.*$/, ""), qty: [], for: new Set<string>() };
        if (!e.for.has(r.title)) e.qty.push(g.qty);
        e.for.add(r.title); m.set(k, e);
      });
    });
    const aisles: Record<string, { key: string; item: string; qty: string[]; for: Set<string> }[]> = {};
    Object.values(plan).flat().forEach((s) => bySlug(s).ingredients.forEach((g) => {
      const k = g.item.toLowerCase().replace(/,.*$/, "").replace(/\(.*\)/, "").trim();
      aisles[g.aisle] ??= [];
      if (!aisles[g.aisle].some((x) => x.key === k)) aisles[g.aisle].push({ key: k, ...m.get(k)! });
    }));
    return aisles;
  }, [plan]);
  const count = Object.values(groups).flat().length;
  const toggle = (k: string) => setChecked(checked.includes(k) ? checked.filter((x) => x !== k) : [...checked, k]);
  return (
    <div>
      <StatusBar />
      <header className="px-5 pt-2">
        <div className="text-sm text-muted">{count ? `${count - checked.filter((c) => Object.values(groups).flat().some((x) => x.key === c)).length} of ${count} left` : "From your plan"}</div>
        <h1 className="font-serif text-[34px] leading-tight">Groceries</h1>
      </header>
      {count === 0 ? (
        <div className="m-5 bg-white border border-dashed border-line rounded-2xl p-6 text-center text-sm text-muted">
          Plan a few meals and your list builds itself.
          <button onClick={goPlan} className="block mx-auto mt-3 bg-ink text-white rounded-full px-4 py-2 text-xs font-semibold">Go to plan</button>
        </div>
      ) : (
        <div className="px-5 mt-2 space-y-5">
          {["Produce", "Meat & fish", "Dairy & eggs", "Pantry"].filter((a) => groups[a]?.length).map((a) => (
            <section key={a}>
              <h2 className="text-xs uppercase tracking-widest text-muted font-semibold">{a}</h2>
              <ul className="mt-1 bg-white border border-line rounded-2xl divide-y divide-line">
                {groups[a].map((g) => (
                  <li key={g.key} onClick={() => toggle(g.key)} className="flex items-start gap-3 px-3.5 py-3 cursor-pointer">
                    <span className={`mt-0.5 w-5 h-5 rounded-full border grid place-items-center text-[11px] ${checked.includes(g.key) ? "bg-basil border-basil text-white" : "border-line"}`}>{checked.includes(g.key) ? "✓" : ""}</span>
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm font-medium ${checked.includes(g.key) ? "line-through text-muted" : ""}`}>{g.item}</div>
                      <div className="text-[11px] text-muted truncate">For {[...g.for].join(", ")}</div>
                    </div>
                    <span className="text-xs text-muted whitespace-nowrap">{g.qty.join(" + ")}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
