import json, sys
sys.path.insert(0,'scripts'); from oriane import call
DISHES={
 "dubai-chocolate":"dubai chocolate",
 "marry-me-chicken":"marry me chicken",
 "baked-feta-pasta":"baked feta pasta",
 "cottage-cheese-flatbread":"cottage cheese flatbread",
 "birria-tacos":"birria tacos",
 "shakshuka":"shakshuka",
 "overnight-oats":"overnight oats",
 "smash-burger-tacos":"smash burger tacos",
 "cucumber-salad":"cucumber salad",
 "salmon-rice-bowl":"salmon rice bowl",
}
def q(phrase):
    base=lambda f:{"format":{"includes":["video"]},"viewsCount":{"min":20000},**f}
    return {"operator":"or","projection":"default","limit":8,"sort":[{"by":"viewsCount"}],
     "queries":[{"name":"caption","operator":"and","filters":base({"caption":{"includesExactly":{"values":[phrase]}}})},
                {"name":"spoken","operator":"and","filters":base({"transcript":{"includesExactly":{"values":[phrase]}}})},
                {"name":"onscreen","operator":"and","filters":base({"onScreenText":{"includesExactly":{"values":[phrase]}}})}]}
def url(r):
    p,h,i=r["platform"],r["profileHandle"],r["platformId"]
    if p=="tiktok": return f"https://www.tiktok.com/@{h}/video/{i}"
    if p=="instagram": return f"https://www.instagram.com/reel/{i}/"
    return f"https://www.youtube.com/watch?v={i}"
def main():
    out={}
    for slug,phrase in DISHES.items():
        d=call("search_contents",q(phrase))
        res=d["data"]["results"]
        out[slug]={"query":phrase,"totalCount":d["metadata"]["pagination"]["totalCount"],"aggregations":d["data"]["aggregations"],
          "creditsConsumed":d["metadata"].get("creditsConsumed"),
          "videos":[{"id":r["id"],"platform":r["platform"],"handle":r["profileHandle"],"name":r["profileDisplayName"],
            "avatar":r.get("profilePictureUrl"),"thumb":r.get("thumbnailMediaUrl"),"caption":r.get("caption"),
            "publishedAt":r["publishedAt"],"views":r.get("viewsCount"),"likes":r.get("likesCount"),"comments":r.get("commentsCount"),
            "shares":r.get("sharesCount"),"followers":r.get("profileFollowersCount"),"verified":r.get("profileVerified"),
            "engagementRate":r.get("engagementRatePerViews"),"duration":(r.get("media") or [{}])[0].get("duration"),
            "url":url(r),
            "transcript":" ".join((m.get("transcript") or "") for m in r.get("media") or [] if isinstance(m.get("transcript"),str))[:3000],
            "onScreenText":[t for m in r.get("media") or [] for t in (m.get("onScreenText") or [])][:60]} for r in res]}
        print(slug,out[slug]["totalCount"],len(res),out[slug]["aggregations"]["totalViewsCount"],out[slug]["creditsConsumed"],flush=True)
    json.dump(out,open("data/raw.json","w"),indent=1)
if __name__=="__main__": main()
