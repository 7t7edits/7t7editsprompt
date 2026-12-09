#!/usr/bin/env python3
"""Reel Studio: a private add/edit form that runs ONLY on your own computer.

    python tools/studio.py        then open  http://127.0.0.1:8765

It edits data/reels.json for you (auto-numbering, validation, thumbnail
upload, share-page generation). It is never part of the public website:
it only listens on 127.0.0.1, has no password to leak, and stops when you
close the terminal. Reels are never deleted here; untick "Published" to
hide one so its number can never be reused.
"""
import base64
import json
import re
import sys
import webbrowser
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_share_pages  # noqa: E402
import validate  # noqa: E402

ROOT = validate.ROOT
PORT = 8765
DATA = ROOT / "data" / "reels.json"

PAGE = r"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reel Studio (private)</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}
body{margin:0;background:#06050a;color:#f3f1fa;font:16px/1.5 system-ui,sans-serif;padding:20px}
.w{max-width:760px;margin:0 auto}h1{font-size:1.5rem;margin:0 0 4px;background:linear-gradient(120deg,#c4b5fd,#f0abfc);-webkit-background-clip:text;background-clip:text;color:transparent}
p.s{color:#a29fb5;margin:0 0 22px}label{display:block;margin:16px 0 6px;font-weight:600;font-size:.9rem}
small{color:#7b7890;font-weight:400}
input,select,textarea{width:100%;background:#12111a;border:1px solid #2a2740;color:#f3f1fa;border-radius:12px;padding:12px 14px;font:inherit}
textarea{min-height:200px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9rem}
.r{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:560px){.r{grid-template-columns:1fr}}
.c{display:flex;gap:10px;align-items:center;margin-top:16px}.c input{width:auto}
button{background:linear-gradient(135deg,#7c3aed,#c026d3);color:#fff;border:0;border-radius:14px;padding:14px 22px;font:700 1rem system-ui;cursor:pointer;margin-top:22px}
#msg{margin-top:18px;padding:14px;border-radius:12px;display:none;white-space:pre-wrap}
#msg.ok{display:block;background:#052e22;border:1px solid #10b981}#msg.err{display:block;background:#2e0a0a;border:1px solid #f87171}
.num{font:800 2rem system-ui;color:#c4b5fd}
</style></head><body><div class="w">
<h1>Reel Studio</h1><p class="s">Private, local only. Saves straight into data/reels.json.</p>
<label>Add new or edit existing</label>
<select id="pick"></select>
<div class="num" id="num"></div>
<label>Title</label><input id="title" maxlength="90">
<div class="r"><div><label>Category</label><select id="category"></select></div>
<div><label>Date</label><input id="date" type="date"></div></div>
<label>Short description</label><input id="description" maxlength="220">
<label>Full AI prompt <small>(copied exactly as typed)</small></label><textarea id="prompt"></textarea>
<label>Video URL <small>(MP4 link, YouTube, Instagram Reel, Vimeo... keep big files off GitHub)</small></label><input id="video" placeholder="https://...">
<label>Thumbnail image <small>(JPG/PNG/WebP, about 720x1280, under 300 KB)</small></label>
<input id="thumbfile" type="file" accept="image/jpeg,image/png,image/webp"><input id="thumbnail" placeholder="or paste an image URL / existing path" style="margin-top:8px">
<label>Tags <small>(comma separated)</small></label><input id="tags" placeholder="romantic, rain, cinematic">
<div class="c"><input id="trending" type="checkbox"><label style="margin:0">Show in Trending</label></div>
<div class="c"><input id="published" type="checkbox" checked><label style="margin:0">Published (untick to hide)</label></div>
<button id="save">Save reel</button><div id="msg"></div></div>
<script>
const $=id=>document.getElementById(id);let reels=[],site={},nextId='001';
async function load(){const d=await (await fetch('/api/state')).json();reels=d.reels;site=d.site;nextId=d.next;
$('category').innerHTML=site.categories.map(c=>`<option value="${c.id}">${c.name}</option>`).join('');
$('pick').innerHTML=`<option value="">+ New reel (#${nextId})</option>`+reels.slice().reverse().map(r=>`<option value="${r.id}">#${r.id} ${r.title.replace(/</g,'&lt;')}</option>`).join('');fill('')}
function fill(id){const r=reels.find(x=>x.id===id)||{id:nextId,title:'',category:site.categories[0].id,description:'',prompt:'',video:'',thumbnail:'',tags:[],date:new Date().toISOString().slice(0,10),trending:false,published:true};
$('num').textContent='#'+r.id;for(const k of['title','category','description','prompt','video','thumbnail','date'])$(k).value=r[k]||'';
$('tags').value=(r.tags||[]).join(', ');$('trending').checked=!!r.trending;$('published').checked=r.published!==false;$('thumbfile').value='';$('msg').className=''}
$('pick').onchange=e=>fill(e.target.value);
function b64(f){return new Promise(res=>{const x=new FileReader();x.onload=()=>res(x.result);x.readAsDataURL(f)})}
$('save').onclick=async()=>{const id=$('pick').value||nextId;const body={id,title:$('title').value.trim(),category:$('category').value,description:$('description').value.trim(),prompt:$('prompt').value,video:$('video').value.trim(),thumbnail:$('thumbnail').value.trim(),date:$('date').value,tags:$('tags').value.split(',').map(s=>s.trim().replace(/^#/,'')).filter(Boolean),trending:$('trending').checked,published:$('published').checked};
if($('thumbfile').files[0]){body.thumb_upload=await b64($('thumbfile').files[0])}
const r=await fetch('/api/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();
$('msg').className=d.ok?'ok':'err';$('msg').textContent=d.message;if(d.ok){await load();$('pick').value=id;fill(id)}};
load();
</script></body></html>"""


def read():
    return json.loads(DATA.read_text(encoding="utf-8"))


def next_id(reels):
    nums = [int(r["id"]) for r in reels if str(r.get("id", "")).isdigit()]
    return str(max(nums, default=0) + 1).zfill(3)


def save(body):
    site, reels = validate.load()
    rid = str(body.get("id", ""))
    entry = {
        "id": rid,
        "title": body.get("title", "").strip(),
        "category": body.get("category", ""),
        "description": body.get("description", "").strip(),
        "prompt": body.get("prompt", ""),
        "video": body.get("video", "").strip(),
        "thumbnail": body.get("thumbnail", "").strip(),
        "tags": [t for t in body.get("tags", []) if t],
        "date": body.get("date") or date.today().isoformat(),
        "trending": bool(body.get("trending")),
        "published": bool(body.get("published", True)),
    }
    up = body.get("thumb_upload")
    if up:
        m = re.match(r"data:image/(jpeg|png|webp);base64,(.+)", up, re.S)
        if not m:
            return False, "Thumbnail must be a JPG, PNG or WebP image."
        raw = base64.b64decode(m.group(2))
        if len(raw) > 700 * 1024:
            return False, "Thumbnail is over 700 KB. Please compress it (e.g. squoosh.app) and try again."
        ext = {"jpeg": "jpg", "png": "png", "webp": "webp"}[m.group(1)]
        (ROOT / "thumbs").mkdir(exist_ok=True)
        (ROOT / "thumbs" / f"{rid}.{ext}").write_bytes(raw)
        entry["thumbnail"] = f"thumbs/{rid}.{ext}"
    idx = next((i for i, r in enumerate(reels) if r["id"] == rid), None)
    is_new = idx is None
    if is_new and rid != next_id(reels):
        return False, f"The next number must be #{next_id(reels)}. Reload the page."
    new = list(reels)
    if is_new:
        new.append(entry)
    else:
        new[idx] = entry
    errors, _ = validate.check_reels(site, new)
    if errors:
        return False, "Not saved:\n- " + "\n- ".join(errors)
    DATA.write_text(json.dumps(new, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    n = build_share_pages.build()
    return True, f"Saved #{rid} ({'added' if is_new else 'updated'}). {n} prompt page(s) rebuilt.\nNext: upload the changed files to GitHub (see README, step 'Add your next Reel')."


class H(BaseHTTPRequestHandler):
    def _ok_host(self):
        host = self.headers.get("Host", "")
        origin = self.headers.get("Origin", "")
        good = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
        return host in good and (not origin or origin.split("//")[-1] in good)

    def _send(self, code, body, ctype):
        b = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if not self._ok_host():
            return self._send(403, "Forbidden", "text/plain")
        if self.path == "/":
            return self._send(200, PAGE, "text/html; charset=utf-8")
        if self.path == "/api/state":
            site, reels = validate.load()
            return self._send(200, json.dumps({"site": site, "reels": reels, "next": next_id(reels)}), "application/json")
        self._send(404, "Not found", "text/plain")

    def do_POST(self):
        if not self._ok_host() or self.path != "/api/save":
            return self._send(403, "Forbidden", "text/plain")
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            ok, msg = save(body)
        except Exception as e:  # show the problem instead of crashing
            ok, msg = False, f"Something went wrong: {e}"
        self._send(200, json.dumps({"ok": ok, "message": msg}), "application/json")

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    url = f"http://127.0.0.1:{PORT}"
    print(f"Reel Studio running at {url}  (Ctrl+C to stop)")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
