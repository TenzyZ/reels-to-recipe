import json, os, sys, urllib.request
URL="https://connect.oriane.xyz/mcp"
def call(tool, args):
    body=json.dumps({"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":tool,"arguments":args}}).encode()
    req=urllib.request.Request(URL,data=body,headers={"Content-Type":"application/json","Accept":"application/json, text/event-stream","Authorization":"Bearer "+os.environ["K"]})
    raw=urllib.request.urlopen(req,timeout=120).read().decode()
    if raw.startswith("event:") or "data:" in raw[:20]:
        raw=[l[5:] for l in raw.splitlines() if l.startswith("data:")][-1]
    d=json.loads(raw)
    if "error" in d: raise Exception(d["error"])
    r=d["result"]
    if r.get("structuredContent"): return r["structuredContent"]
    txt=r["content"][0]["text"]
    try: return json.loads(txt)
    except Exception: return txt
if __name__=="__main__":
    print(json.dumps(call(sys.argv[1], json.loads(sys.argv[2])),indent=1)[:int(sys.argv[3]) if len(sys.argv)>3 else 4000])
