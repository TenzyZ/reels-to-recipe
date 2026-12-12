"""Serves the built app and a live Oriane lookup at /api/lookup?url=<social link>."""
import json, os, re, string, sys, urllib.parse, urllib.request
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, "app", "dist")
ORIANE = "https://connect.oriane.xyz/mcp"
KEY = os.environ.get("ORIANE_API_KEY", "")
RECIPES = json.load(open(os.path.join(ROOT, "app", "src", "recipes.json")))["recipes"]
CACHE: dict = {}

def oriane(tool, args):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": tool, "arguments": args}}).encode()
    req = urllib.request.Request(ORIANE, data=body, headers={"Content-Type": "application/json", "Accept": "application/json, text/event-stream", "Authorization": "Bearer " + KEY})
    raw = urllib.request.urlopen(req, timeout=60).read().decode()
    if "data:" in raw[:40]:
        raw = [l[5:] for l in raw.splitlines() if l.startswith("data:")][-1]
    d = json.loads(raw)
    if "error" in d:
        raise RuntimeError(d["error"].get("message", "Oriane error"))
    r = d["result"]
    if r.get("isError"):
        raise RuntimeError(r["content"][0]["text"][:200])
    if r.get("structuredContent"):
        return r["structuredContent"]
    return json.loads(r["content"][0]["text"])

SHORT_HOSTS = {"vm.tiktok.com", "vt.tiktok.com", "youtu.be", "instagr.am"}

def resolve(url):
    parsed = urllib.parse.urlparse(url if "://" in url else "https://" + url)
    host = (parsed.hostname or "").lower()
    if parsed.scheme in ("http", "https") and (host in SHORT_HOSTS or (host.endswith("tiktok.com") and parsed.path.startswith("/t/"))):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            return urllib.request.urlopen(req, timeout=10).geturl()
        except Exception:
            return url
    return url

def parse_url(url):
    u = resolve(url.strip())
    if m := re.search(r"tiktok\.com/.*?/(?:video|photo)/(\d+)", u):
        return "tiktok", m.group(1)
    if m := re.search(r"instagram\.com/(?:[\w.]+/)?(?:reel|reels|p|tv)/([\w-]+)", u):
        return "instagram", m.group(1)
    if m := re.search(r"(?:youtube\.com/(?:shorts/|watch\?(?:.*&)?v=|embed/)|youtu\.be/)([\w-]{6,})", u):
        return "youtube", m.group(1)
    return None, None

def native_url(c):
    p, pid, h = c["platform"], c.get("platformId"), c.get("profileHandle")
    if p == "tiktok":
        return f"https://www.tiktok.com/@{h}/video/{pid}"
    if p == "instagram":
        return f"https://www.instagram.com/reel/{pid}/"
    return f"https://www.youtube.com/shorts/{pid}"

def to_video(c):
    media = (c.get("media") or [{}])[0]
    return {
        "platform": c["platform"], "handle": c.get("profileHandle") or "", "name": c.get("profileDisplayName") or c.get("profileHandle") or "",
        "avatar": c.get("profilePictureUrl"), "thumb": c.get("thumbnailMediaUrl"), "publishedAt": c.get("publishedAt"),
        "views": c.get("viewsCount"), "likes": c.get("likesCount"), "comments": c.get("commentsCount"),
        "followers": c.get("profileFollowersCount"), "verified": None, "duration": media.get("duration"), "url": native_url(c),
    }

def fetch_content(platform, pid):
    ref = {"includes": [{"platform": platform, "platformId": pid}]}
    d = oriane("search_contents", {"operator": "and", "projection": "full", "limit": 1, "filters": {"platformId": ref}})
    res = d["data"]["results"]
    if res:
        return res[0], "index"
    d = oriane("acquire_contents", {"projection": "full", "limit": 1, "filters": {"platformId": ref}})
    res = d["data"]["results"]
    return (res[0], "live") if res else (None, None)

QTY = re.compile(r"^((?:[\d½¼¾⅓⅔⅛]+(?:[.,/\-–]\d+)?\s*)+(?:g|kg|ml|l|cups?|tbsp|tsp|tablespoons?|teaspoons?|oz|lbs?|cloves?|handfuls?|pinch|cans?|slices?|large|medium|small)?\.?)\s+(.+)$", re.I)
AISLES = [
    ("Meat & fish", "chicken beef pork salmon tuna shrimp prawn lamb turkey bacon sausage mince steak fish cod"),
    ("Dairy & eggs", "cream milk cheese parmesan butter yogurt yoghurt egg eggs feta mozzarella cheddar ricotta"),
    ("Produce", "garlic onion shallot spinach basil tomato tomatoes lemon lime potato potatoes pepper cucumber avocado parsley cilantro coriander dill ginger carrot lettuce mushroom banana berries apple chili chilli herbs mint scallion"),
]
def aisle(item):
    words = set(re.findall(r"[a-z]+", item.lower()))
    if words & {"powder", "sauce", "oil", "paste", "flakes", "dried", "ground", "seasoning", "stock", "flour"}:
        return "Pantry"
    for name, keys in AISLES:
        if words & set(keys.split()):
            return name
    return "Pantry"

INLINE = re.compile(r"(?<![\w/.])(\d+(?:\.\d+)?(?:\s\d/\d|/\d+)?|[½¼¾⅓⅔])\s*(lbs?|cups?|tbsp|tsp|tablespoons?|teaspoons?|g|kg|ml|l|oz|cloves?|cans?|pinch|large|medium|small)?\.?\s+(?=[A-Za-z])", re.I)
KEYWORDS = set(" ".join(k for _, k in AISLES).split())

def clean_item(item):
    item = re.split(r"\s\(", item)[0]
    item = re.split(r"\s[A-Z][A-Za-z &'’-]+:", " " + item)[0].strip()
    parts = [x.strip(" .") for x in item.split(",") if x.strip(" .")]
    if len(parts) > 1:
        item = next((x for x in parts[:2] if set(re.findall(r"[a-z]+", x.lower())) & KEYWORDS), parts[0])
    elif parts:
        item = parts[0]
    return " ".join(item.split()[:6])

def inline_ingredients(head):
    ms = list(INLINE.finditer(head))
    out = []
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else min(len(head), m.end() + 80)
        item = clean_item(head[m.end():end])
        if 2 <= len(item) <= 60 and not re.match(r"(?i)(min|minutes|hours?|people|servings|m\b)", item):
            qty = (m.group(1) + (" " + m.group(2) if m.group(2) else "")).strip()
            out.append({"qty": qty, "item": item[:1].upper() + item[1:], "aisle": aisle(item)})
    return out

def parse_recipe(text):
    t = re.sub(r"[\t\r]+", " ", text)
    steps_iter = list(re.finditer(r"(?<![\d/])(\d{1,2})[.)]\s+(?=[A-Za-z])", t))
    steps, expect, starts = [], 1, []
    for m in steps_iter:
        if int(m.group(1)) == expect:
            starts.append(m); expect += 1
        elif starts and int(m.group(1)) == 1:
            break
    for i, m in enumerate(starts):
        end = starts[i + 1].start() if i + 1 < len(starts) else len(t)
        s = re.split(r"\s#\w|\n\n|Instructions:|Ingredients:", t[m.end():end])[0].strip(" .\n")
        if s:
            steps.append(s[:240])
    head = t[: starts[0].start()] if starts else t
    if (i := head.lower().find("ingredients")) >= 0:
        head = head[i + len("ingredients"):]
    segs = [s.strip(" :-*\n") for s in re.split(r"•|\n|·|▪️|✅|🔸|(?:^|\s)-\s", head)]
    ingredients = []
    for s in segs:
        if not (2 <= len(s) <= 90) or s.lower().startswith(("for the", "instructions", "method")):
            continue
        m = QTY.match(s)
        qty, item = (m.group(1).strip(), m.group(2)) if m else ("", s)
        item = clean_item(item)
        if m or "•" in text:
            ingredients.append({"qty": qty, "item": item[:1].upper() + item[1:60], "aisle": aisle(item)})
    if len(ingredients) < 3:
        ingredients = inline_ingredients(head)
    seen, uniq = set(), []
    for g in ingredients:
        if g["item"].lower() not in seen:
            seen.add(g["item"].lower()); uniq.append(g)
    return uniq[:18], steps[:10]

STOP = set("a an the and or with my our your this that these to of for in on is it i you we so best easiest easy quick recipe recipes how make making made viral homemade simple perfect ultimate healthy delicious these those some i’m i'm im today today’s today's preparing cooking trying try".split())
DISH = set("tenders nuggets parmesan biryani thighs drumsticks potatoes potato chicken pasta salad soup cake cookies cookie tacos taco bowl curry bread pizza burger burgers sandwich noodles rice wings pie brownies brownie muffins oats eggs steak salmon wrap wraps dip sauce stew chili lasagna risotto pancakes waffles toast smoothie cheesecake fries ramen dumplings sushi bites bars cupcakes tart quiche omelette shakshuka hummus falafel kebab biryani tikka masala gnocchi meatballs casserole flatbread focaccia croissant donuts granola parfait chocolate shrimp tofu beef pork lamb fish cod tuna".split())
def title_of(c):
    raw = c.get("title") or c.get("caption") or ""
    raw = re.sub(r"Replying to @\S+|@\S+|#\S+|https?://\S+", " ", raw)
    for seg in re.split(r"[.!?,;:\n|]|[\U0001F000-\U0001FFFF\u2600-\u27BF]", raw[:400]):
        words = re.findall(r"[A-Za-z][A-Za-z'’-]*", seg)
        if 2 <= len(words) <= 6 and any(w.lower() in DISH for w in words) and words[0].lower() not in STOP:
            dish = [w for w in words if w.lower() in DISH]
            return string.capwords(" ".join(words)), " ".join(words[-2:]).lower() if words[-1].lower() in DISH else " ".join(dish[-2:]).lower()
        found = dish_in(words)
        if found:
            return found
    first = re.split(r"[\n.!?|:]|Ingredients", raw, maxsplit=1)[0]
    fw = re.findall(r"[A-Za-z][A-Za-z'’-]*", first)
    core = [w for w in fw if w.lower() not in STOP]
    return (string.capwords(" ".join(fw[:6])) or "Your Recipe"), " ".join(core[-2:]).lower()

def dish_in(words):
    for i, w in enumerate(words):
        if w.lower() in DISH:
            j = i
            while j > 0 and i - j < 3 and words[j - 1].lower() not in STOP:
                j -= 1
            phrase = words[j:i + 1]
            if i + 1 < len(words) and words[i + 1].lower() in DISH and len(phrase) < 4:
                phrase.append(words[i + 1])
            return string.capwords(" ".join(phrase)), " ".join(phrase[-2:]).lower()
    return None

def proof_for(query):
    if not query:
        return {"query": "", "videos": 0, "totalViews": 0, "avgViews": 0, "avgEngagement": None}, []
    d = oriane("search_contents", {"operator": "and", "projection": "basic", "limit": 4, "sort": [{"by": "viewsCount"}],
        "filters": {"format": {"includes": ["video"]}, "caption": {"includesExactly": {"values": [query]}}}})
    agg = d["data"].get("aggregations") or {}
    total = d["metadata"]["pagination"]["totalCount"]
    sample = [to_video(c) for c in d["data"]["results"]]
    return {"query": query, "videos": total, "totalViews": agg.get("totalViewsCount") or 0, "avgViews": agg.get("averageViewsCount") or 0, "avgEngagement": None}, sample

def lookup(url):
    platform, pid = parse_url(url)
    if not platform:
        return 400, {"error": "That doesn't look like a TikTok, Instagram or YouTube video link."}
    key = f"{platform}:{pid}"
    if key in CACHE:
        return 200, CACHE[key]
    c, how = fetch_content(platform, pid)
    if not c:
        return 404, {"error": "Oriane couldn't find that video. It may be private or deleted."}
    video = to_video(c)
    media = (c.get("media") or [{}])[0]
    text = "\n".join(filter(None, [c.get("title"), c.get("caption"), media.get("transcript"), " ".join(c.get("hashtags") or [])]))
    low = re.sub(r"[#_-]", " ", text.lower())
    for r in RECIPES:
        if all(w in low for w in r["proof"]["query"].split()):
            out = {"source": how, "video": video, "slug": r["slug"]}
            CACHE[key] = out
            return 200, out
    ingredients, steps = parse_recipe("\n".join(filter(None, [c.get("caption"), media.get("transcript")])))
    title, query = title_of(c)
    proof, sample = proof_for(query)
    if proof["videos"] < 2 and query.count(" "):
        proof, sample = proof_for(query.split(" ", 1)[1])
    serves = re.search(r"serves\s*(\d+)", low)
    recipe = {
        "slug": "live-" + pid, "title": title, "meal": "From your reel", "mins": 0, "serves": int(serves.group(1)) if serves else 0,
        "tags": [h.lstrip("#") for h in (c.get("hashtags") or [])][:3], "ingredients": ingredients, "steps": steps,
        "caption": (c.get("caption") or "")[:600], "source": video, "proof": proof,
        "alsoMadeBy": [v for v in sample if not v["url"].endswith(pid) and not v["url"].endswith(pid + "/")][:3],
    }
    out = {"source": how, "video": video, "recipe": recipe}
    if len(CACHE) > 500:
        CACHE.clear()
    CACHE[key] = out
    return 200, out

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=DIST, **kw)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s\n" % (fmt % args))

    def send_json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/lookup":
            url = (urllib.parse.parse_qs(parsed.query).get("url") or [""])[0][:500]
            try:
                code, obj = lookup(url)
            except Exception as e:
                sys.stderr.write(f"lookup failed: {e}\n")
                code, obj = 502, {"error": "Oriane lookup failed. Try again in a moment."}
            return self.send_json(code, obj)
        if not os.path.exists(os.path.join(DIST, parsed.path.lstrip("/"))) or parsed.path.rstrip("/") in ("", "/app"):
            self.path = "/index.html"
        return super().do_GET()

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
