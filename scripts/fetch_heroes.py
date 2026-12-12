import json, sys
sys.path.insert(0,'scripts'); from oriane import call
from fetch import DISHES, url
raw=json.load(open("data/raw.json"))
for slug,phrase in DISHES.items():
    alt=["kataifi"] if slug=="dubai-chocolate" else [phrase]
    f={"format":{"includes":["video"]},"viewsCount":{"min":20000},
       "caption":{"includesExactly":{"values":alt}}}
    q={"operator":"and","projection":"default","limit":5,"sort":[{"by":"viewsCount"}],
       "queries":[{"operator":"and","filters":f},{"operator":"and","filters":{"caption":{"includesFuzzy":{"values":["ingredients"]}}}}]}
    d=call("search_contents",q); res=d["data"]["results"]
    raw[slug]["heroes"]=[{"id":r["id"],"platform":r["platform"],"handle":r["profileHandle"],"name":r["profileDisplayName"],
        "avatar":r.get("profilePictureUrl"),"thumb":r.get("thumbnailMediaUrl"),"caption":r.get("caption"),
        "publishedAt":r["publishedAt"],"views":r.get("viewsCount"),"likes":r.get("likesCount"),"comments":r.get("commentsCount"),
        "followers":r.get("profileFollowersCount"),"verified":r.get("profileVerified"),"url":url(r),
        "duration":(r.get("media") or [{}])[0].get("duration"),
        "transcript":" ".join((m.get("transcript") or "") for m in r.get("media") or [] if isinstance(m.get("transcript"),str))[:3000]} for r in res]
    print(slug,len(res),[ (h['handle'],h['views']) for h in raw[slug]["heroes"]],flush=True)
json.dump(raw,open("data/raw.json","w"),indent=1)
