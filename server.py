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

QTY = re.compile(r"^((?:[\d½¼¾⅓⅔⅛]+(?:[.,/\-–]\d+)?\s*)+(?:g|kg|ml|l|cups?|tbsp|tbs|tsp|tablespoons?|teaspoons?|oz|lbs?|cloves?|handfuls?|pinch|cans?|slices?|large|medium|small)?\.?)\s+(.+)$", re.I)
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

INLINE = re.compile(r"(?<![\w/.])(\d+(?:\.\d+)?(?:\s\d/\d|/\d+)?|[½¼¾⅓⅔])\s*(lbs?|cups?|tbsp|tbs|tsp|tablespoons?|teaspoons?|g|kg|ml|l|oz|cloves?|cans?|pinch|large|medium|small)?\.?\s+(?=[A-Za-z])", re.I)
KEYWORDS = set(" ".join(k for _, k in AISLES).split())

BAD_ITEM = re.compile(r"\d|degree|°|production|quantity|minute|hour|open|address|street|@|#|https?|www|\bfor\b.*\bto\b|\badd\b|\bchop|\bmix\b|\bbake\b|\bheat\b|\bstir\b")

def foodish(item):
    words = set(re.findall(r"[a-z]+", item.lower()))
    return bool(words & (KEYWORDS | PANTRY | DISH))

def good_item(item):
    return 2 <= len(item) <= 50 and len(item.split()) <= 5 and not BAD_ITEM.search(item.lower())

def clean_item(item):
    item = re.split(r"\s\(|[\U0001F000-\U0001FFFF\u2600-\u27BF]|\.\s", item)[0].strip(" *)")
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
    ingredients = [g for g in ingredients if good_item(g["item"])]
    seen, uniq = set(), []
    for g in ingredients:
        if g["item"].lower() not in seen:
            seen.add(g["item"].lower()); uniq.append(g)
    if not steps and len(uniq) >= 3:
        steps = prose_steps(t)
    return uniq[:18], steps[:16]

VERBS = set("season mix whisk combine coat let fry remove add toss assemble wrap bake preheat cook heat stir place pour top serve blend chop slice mince simmer boil drain marinate transfer roll spread sprinkle garnish beat fold melt grill roast sear brush cut dip knead layer microwave refrigerate chill cover rest shape slowly then finally once while bring reduce return enjoy".split())

def prose_steps(t):
    body = re.sub(r"#\S+", "", t)
    out = []
    for sent in re.split(r"(?<=[.!?])\s+|\n+", body):
        sent = sent.strip(" .*-•")
        w = re.findall(r"[a-z]+", sent.lower())
        if len(w) < 3 or len(sent) > 260:
            continue
        lead = w[2] if w[:2] in (["in", "a"], ["in", "another"], ["in", "one"]) else w[0]
        if w[0] in VERBS or lead in VERBS or w[:2] in (["in", "a"], ["in", "another"], ["for", "the"], ["in", "one"]):
            if (w[0] == "enjoy" and len(w) < 4) or re.search(r"let me know|follow|comment|link in bio|save this", sent.lower()):
                continue
            out.append(sent[:1].upper() + sent[1:])
    return out if len(out) >= 2 else []

STOP = set("a an the and or with my our your this that these to of for in on is it i you we so best easiest easy quick recipe recipes how make making made viral homemade simple perfect ultimate healthy delicious these those some i’m i'm im today today’s today's preparing cooking trying try".split())
DISH = set("tenders nuggets parmesan biryani thighs drumsticks potatoes potato chicken pasta salad soup cake cookies cookie tacos taco bowl curry bread pizza burger burgers sandwich noodles rice wings pie brownies brownie muffins oats eggs steak salmon wrap wraps dip sauce stew chili lasagna risotto pancakes waffles toast smoothie cheesecake fries ramen dumplings sushi bites bars cupcakes tart quiche omelette shakshuka hummus falafel kebab biryani tikka masala gnocchi meatballs casserole flatbread focaccia croissant donuts granola parfait chocolate shrimp tofu beef pork lamb fish cod tuna dessert desserts burrito burritos matcha kunafa kanafa knafeh shawarma tteokbokki gelato crepe crepes mandi machboos luqaimat karak latte donut pastry pastries cheeseburger hotdog brisket bbq ribs dosa paratha".split())
FOOD = DISH | set("mukbang food foodie foodies foodtok foodreview eat eating eats ate tasting taste restaurant cafe brunch dinner lunch breakfast delicious yummy menu chef cooking cook recipe snack snacks drink coffee tea bakery dessert asmr spicy tasty".split())
EMOJI_DISH = {"🌯": "burrito", "🍔": "burger", "🍕": "pizza", "🍣": "sushi", "🍜": "ramen", "🌮": "tacos", "🍩": "donut", "🍦": "ice cream", "🍰": "cake", "🍫": "chocolate", "🍵": "matcha", "🥐": "croissant", "🍗": "fried chicken", "🥙": "shawarma", "🍝": "pasta", "🥞": "pancakes", "🍪": "cookies", "🧁": "cupcakes"}

FOREIGN_DISH = {
    "سالاد سزار": "caesar salad", "سالاد_سزار": "caesar salad", "سزار": "caesar salad", "استیک": "steak", "استيك": "steak", "ستيك": "steak",
    "پاستا": "pasta", "باستا": "pasta", "پیتزا": "pizza", "پیزا": "pizza", "بيتزا": "pizza", "همبرگر": "burger", "برگر": "burger", "برجر": "burger",
    "کباب": "kebab", "كباب": "kebab", "کنافه": "kunafa", "كنافة": "kunafa", "كنافه": "kunafa", "شاورما": "shawarma", "شاورمه": "shawarma",
    "سوشی": "sushi", "سوشي": "sushi", "فلافل": "falafel", "حمص": "hummus", "بریانی": "biryani", "برياني": "biryani", "مندي": "mandi",
    "مجبوس": "machboos", "لقيمات": "luqaimat", "شوكولاتة دبي": "dubai chocolate", "شکلات دبی": "dubai chocolate", "کیک": "cake", "كيك": "cake",
    "دونات": "donut", "کرپ": "crepe", "كريب": "crepe", "تاکو": "tacos", "تاكو": "tacos", "رامن": "ramen", "قورمه سبزی": "ghormeh sabzi",
    "فسنجان": "fesenjan", "ته دیگ": "tahdig", "بستنی": "ice cream", "آيس كريم": "ice cream", "ماتشا": "matcha", "ماچا": "matcha",
    "مرغ سوخاری": "fried chicken", "دجاج مقلي": "fried chicken", "کرک": "karak", "كرك": "karak", "مشاوي": "grills", "ورق عنب": "vine leaves",
}
FOREIGN_FOOD = ["خوشمزه", "رستوران", "کافه", "غذا", "مطعم", "لذيذ", "أكل", "طعام", "مطاعم", "كافيه", "منيو", "منو"]

def foreign_dish(c, transcript):
    lead = (c.get("caption") or "") + " " + " ".join(c.get("hashtags") or [])
    tags = " ".join(c.get("hashtags") or [])
    score = {}
    for k, dish in FOREIGN_DISH.items():
        n = 3 * tags.count(k) + 2 * lead.count(k) + transcript.count(k)
        if n:
            score[dish] = score.get(dish, 0) + n
    return max(score, key=score.get) if score else None

def title_of(c):
    raw = c.get("title") or c.get("caption") or ""
    raw = re.sub(r"Replying to @\S+|@\S+|#\S+|https?://\S+", " ", raw)
    for seg in re.split(r"[.!?,;:\n|]|[\U0001F000-\U0001FFFF\u2600-\u27BF]", raw[:400]):
        words = re.findall(r"[A-Za-z][A-Za-z'’-]*", seg)
        if any(w.lower() in DISH for w in words):
            while words and words[0].lower() in STOP | {"mukbang", "asmr", "pov", "trying", "tried"}:
                words = words[1:]
            while words and words[-1].lower() not in DISH:
                words = words[:-1]
        if 2 <= len(words) <= 6 and any(w.lower() in DISH for w in words):
            dish = [w for w in words if w.lower() in DISH]
            return string.capwords(" ".join(words)), " ".join(words[-2:]).lower() if words[-1].lower() in DISH else " ".join(dish[-2:]).lower()
        found = dish_in(words)
        if found:
            return found
    tags = [h.lstrip("#").lower() for h in c.get("hashtags") or []]
    for t in tags:
        if t in DISH:
            return string.capwords(t), t
    for emo, dish in EMOJI_DISH.items():
        if emo in (c.get("caption") or ""):
            return string.capwords(dish), dish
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

CURATED_IDS = {v["url"].rstrip("/").split("/")[-1]: r["slug"] for r in RECIPES for v in [r["source"], *r["alsoMadeBy"]]}
GENERIC_PLACES = {"dubai", "dubai, united arab emirates", "united arab emirates", "uae", "emirates", "burj khalifa", "united arab emirates pavilion", "expo city dubai"}
VENUE = re.compile(r"uae|dxb|dubai|\.ae$|_ae$|ae$|caf|kitchen|bak|restaurant|burger|sweet|eat|food|bar|grill|house|coffee|lounge|taco|sushi|pizza|kunafa|kanafa|chocolate|dessert|cream|bites|brew|tea|matcha|mexican|diner|bistro|patisserie|donut|krispy|dunkin|laban")
PANTRY = set("anchovy anchovies capers caper egg eggs yolk yolks lemon lime worcestershire romaine onion onions garlic tomato tomatoes cucumber croutons parmesan mozzarella cream butter milk yogurt flour sugar salt oil water honey vanilla powder baking soda yeast cocoa matcha syrup vinegar soy sesame cornstarch starch cinnamon cumin paprika oregano basil thyme rosemary nutmeg pepper juice zest jam nuts pistachio pistachios almond almonds walnut hazelnut peanut tortilla tortillas beans rice pasta noodles bread buns cheese sauce mayo mayonnaise ketchup mustard salsa kataifi phyllo ghee chocolate chips lettuce corn".split())

def search(filters, limit, projection="default"):
    return oriane("search_contents", {"operator": "and", "projection": projection, "limit": limit, "sort": [{"by": "viewsCount"}], "filters": filters})

def dubai_spots(query):
    if not query:
        return [], 0
    cands = [query] + [w for w in query.split() if w in DISH and w != query]
    best, total = None, -1
    for q in cands:
        d = search({"format": {"includes": ["video"]}, "caption": {"includesExactly": {"values": [q]}}, "locationCity": {"includesExactly": {"values": ["Dubai"]}}}, 10)
        n = d["metadata"]["pagination"]["totalCount"]
        if n > total:
            best, total = d, n
        if n >= 5:
            break
    d = best
    spots, seen = [], set()
    for c in d["data"]["results"]:
        loc = (c.get("locationName") or "").strip()
        venue = next((m["profileHandle"] for m in c.get("mentions") or [] if m.get("profileHandle") and VENUE.search(m["profileHandle"].lower())), None)
        name = "@" + venue if venue else (loc if loc.lower() not in GENERIC_PLACES else None)
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        area = loc if loc and loc.lower() not in GENERIC_PLACES and loc != name else "Dubai"
        keys = [w for w in query.lower().split() if w not in STOP] or [query.lower()]
        sents = [x.strip() for x in re.split(r"(?<=[.!?])\s|\n", re.sub(r"#\S+", "", c.get("caption") or "")) if x.strip()]
        quote = next((x for x in sents if any(k in x.lower() for k in keys)), "")
        quote = quote if len(quote) <= 140 else quote[:137].rsplit(" ", 1)[0] + "…"
        spots.append({"name": name, "venueUrl": f"https://www.instagram.com/{venue}/" if venue else None, "area": area,
                      "maps": "https://www.google.com/maps/search/" + urllib.parse.quote(f"{venue or loc} {area} Dubai"), "quote": quote, "video": to_video(c)})
    return spots[:4], total

def borrow_recipe(query, skip_pid):
    if not query:
        return [], [], None
    for q in [query] + [w for w in query.split() if w in DISH and w != query]:
        found = borrow_one(q, skip_pid)
        if found[2]:
            return found
    return [], [], None

VARIANTS = re.compile(r"\b(wraps?|burgers?|sandwich(es)?|croissants?|knots?|tacos?|pizza|toast|bites|sliders?)\b")

def borrow_one(query, skip_pid):
    d = search({"format": {"includes": ["video"]}, "caption": {"includesExactly": {"values": [query, "ingredients"], "operator": "and"}}}, 10, "full")
    best, best_score = ([], [], None), -1
    for rank, c in enumerate(d["data"]["results"]):
        if c.get("platformId") == skip_pid:
            continue
        media = (c.get("media") or [{}])[0]
        ing, steps = parse_recipe("\n".join(filter(None, [c.get("caption"), txt(media.get("transcript"))])))
        food = [g for g in ing if foodish(g["item"])]
        if len(food) < 3 or len(food) < 0.6 * len(ing):
            continue
        first = re.split(r"[\n.!?]", (c.get("caption") or "").lower(), maxsplit=1)[0]
        exact = query in first and not (VARIANTS.search(first) and not VARIANTS.search(query))
        score = (10 if len(steps) >= 2 else 0) + (5 if exact else 0) - rank * 0.1
        if score > best_score:
            best, best_score = (ing, steps, to_video(c)), score
    return best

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
    out = analyse(c, how, pid)
    if len(CACHE) > 500:
        CACHE.clear()
    CACHE[key] = out
    return 200, out

def txt(x):
    if isinstance(x, list):
        return " ".join(txt(i) for i in x)
    if isinstance(x, dict):
        return txt(x.get("text") or "")
    return x or ""

def analyse(c, how, pid):
    video = to_video(c)
    media = (c.get("media") or [{}])[0]
    transcript = txt(media.get("transcript"))
    text = "\n".join(filter(None, [c.get("title"), c.get("caption"), transcript, txt(media.get("onScreenText")), " ".join(c.get("hashtags") or [])]))
    low = " " + " ".join(re.findall(r"[a-z0-9]+", text.lower())) + " "
    if pid in CURATED_IDS:
        return {"kind": "recipe", "source": how, "video": video, "slug": CURATED_IDS[pid]}
    ingredients, steps = parse_recipe("\n".join(filter(None, [c.get("caption"), transcript])))
    cap_low = (c.get("caption") or "").lower()
    wrote_recipe = "ingredient" in cap_low or "recipe" in cap_low
    is_recipe = len(steps) >= 2 or (len(ingredients) >= 3 and wrote_recipe)
    if re.search(r"mukbang|asmr|food review|taste test", low) and "ingredient" not in cap_low:
        is_recipe = False
    curated = next((r for r in RECIPES if f" {r['proof']['query']} " in low or f" {r['title'].lower()} " in low), None)
    if curated and is_recipe:
        return {"kind": "recipe", "source": how, "video": video, "slug": curated["slug"]}
    words = re.findall(r"[a-z]+", low)
    food_hits = sum(1 for w in words if w in FOOD)
    title, query = title_of(c)
    raw = text
    if not query or not any(w in DISH for w in query.split()):
        fd = foreign_dish(c, transcript)
        if fd:
            title, query = string.capwords(fd), fd
            words.append(fd.split()[-1])
    food_hits += sum(raw.count(k) for k in FOREIGN_FOOD)
    has_dish = curated is not None or any(w in DISH for w in words)
    if not has_dish and food_hits < 2:
        tags = [h for h in (c.get("hashtags") or [])][:5]
        return {"kind": "notfood", "source": how, "video": video, "tags": tags, "caption": (c.get("caption") or "")[:200]}
    proof, sample = proof_for(query)
    if proof["videos"] < 2 and query.count(" "):
        proof, sample = proof_for(query.split(" ", 1)[1])
    also = [v for v in sample if pid not in v["url"]][:3]
    if is_recipe:
        serves = re.search(r"serves\s*(\d+)", low)
        recipe = {
            "slug": "live-" + pid, "title": title, "meal": "From your reel", "mins": 0, "serves": int(serves.group(1)) if serves else 0,
            "tags": [h.lstrip("#") for h in (c.get("hashtags") or [])][:3], "ingredients": ingredients, "steps": steps,
            "caption": (c.get("caption") or "")[:600], "source": video, "proof": proof, "alsoMadeBy": also,
        }
        return {"kind": "recipe", "source": how, "video": video, "recipe": recipe}
    if not query:
        title = "Food review"
    spots, dubai_total = dubai_spots(proof["query"] or query)
    if curated:
        b_ing, b_steps, b_src = curated["ingredients"], curated["steps"], curated["source"]
    else:
        b_ing, b_steps, b_src = borrow_recipe(proof["query"] or query, pid)
    why = []
    venue = next((m["profileHandle"] for m in c.get("mentions") or [] if m.get("profileHandle")), None)
    place = c.get("locationName") or ""
    if (venue or place) and (c.get("locationCity") or "").lower() != "dubai":
        where = ", ".join(x for x in [place, c.get("locationCountry")] if x)
        why.append(f"@{video['handle']} ate it at {'@' + venue if venue else place}{' in ' + where if where and venue else ''}. Here's where to find it in Dubai.")
    if proof["videos"]:
        why.append(f"{proof['videos']:,} videos about {proof['query']} across TikTok, Instagram and YouTube, watched {human(proof['totalViews'])} times.")
    if c.get("viewsRatePerFollowers") and c["viewsRatePerFollowers"] > 150:
        why.append(f"This reel reached {c['viewsRatePerFollowers'] / 100:.0f}× more people than @{video['handle']} has followers.")
    elif c.get("engagementRatePerViews"):
        why.append(f"{c['engagementRatePerViews']:.1f}% of viewers liked, commented or shared this reel.")
    if dubai_total:
        why.append(f"{dubai_total:,} geotagged videos show people eating it in Dubai.")
    q = next((sp for sp in spots if sp["quote"]), None)
    if q:
        why.append(f"\u201c{q['quote']}\u201d \u2014 @{q['video']['handle']}")
    recipe = {
        "slug": "food-" + pid, "title": title, "meal": "Spotted in your feed", "mins": 0, "serves": 0, "tags": [],
        "ingredients": b_ing, "steps": b_steps, "caption": (c.get("caption") or "")[:600], "source": video, "proof": proof, "alsoMadeBy": also,
    }
    food = {"why": why, "spots": spots, "dubaiVideos": dubai_total, "recipeBy": b_src, "curatedSlug": curated["slug"] if curated else None}
    return {"kind": "food", "source": how, "video": video, "recipe": recipe, "food": food}

def human(n):
    for div, suf in ((1e9, "B"), (1e6, "M"), (1e3, "K")):
        if n >= div:
            return f"{n / div:.1f}".rstrip("0").rstrip(".") + suf
    return str(int(n))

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
