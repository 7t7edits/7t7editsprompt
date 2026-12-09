# 7t7editsPROMPT

**WATCH THE REEL. COPY THE PROMPT. CREATE YOUR OWN.**

A free, fast, static website (plain HTML + CSS + JavaScript, no frameworks, no tracking, no database).
It runs on GitHub Pages for free.

```
index.html            the app shell
404.html              makes /prompt/007 work even before its page file exists
assets/               style.css, app.js, logo, favicon, share image
data/reels.json       <-- ALL your reels and prompts live here
data/site.json        site name, categories, your public website address
thumbs/               thumbnail images (small JPG/WebP files)
prompt/001/ ...       auto-generated share pages (one per reel)
tools/                local helper scripts (never needed by visitors)
.github/workflows/    optional automation (see "Zero-install updates")
```

---

## 1. Publish it free on GitHub Pages (about 10 minutes)

**Privacy first (do this before you upload anything):**

1. Create a GitHub account with a **username that does not reveal your real name** (for example `7t7edits`).
2. In GitHub go to **Settings → Emails** and tick **Keep my email addresses private** and **Block command line pushes that expose my email**. Otherwise, uploads made from a computer can attach your personal Gmail to the commit history.
3. In **Settings → Public profile** leave Name, Email and Location empty.

**Upload and publish:**

1. Click **New repository**. Name it `7t7editsprompt` (or anything). Set it to **Public**. Create it.
2. Click **uploading an existing file**, drag in **everything inside this folder** (keep the folder structure; include the hidden `.github` and `.nojekyll` items), and click **Commit changes**.
   - Tip: if dragging folders is awkward on your device, unzip, then upload the contents folder by folder.
3. Go to the repo **Settings → Pages**. Under **Build and deployment**, set **Source: Deploy from a branch**, **Branch: main**, folder **/ (root)**, then **Save**.
4. Wait 1 to 2 minutes. Your public website address is shown at the top of that page:

   `https://YOUR-USERNAME.github.io/7t7editsprompt/`

   (Want the shorter `https://YOUR-USERNAME.github.io/`? Name the repository exactly `YOUR-USERNAME.github.io`.)
5. **Tell the site its own address** (so Instagram/WhatsApp link previews show the right thumbnail): open `data/site.json` on GitHub, click the pencil icon, put your address in `"siteUrl"`, e.g. `"siteUrl": "https://YOUR-USERNAME.github.io/7t7editsprompt"`, and commit.
6. Optional: put your public Instagram handle (not your name) in `"instagram": "7t7edits"` to show an Instagram link in the footer. Leave it `""` to hide it.

Your Instagram line then becomes:

> Click the link below and copy Prompt #002 ❤️
> `https://YOUR-USERNAME.github.io/7t7editsprompt/prompt/002/`

That link opens Reel #002 with its video and a big **Copy Prompt** button, straight from an Instagram DM.

---

## 2. Replace the demo content with your real reels

The four entries that ship with the site (#001 to #004) use the example titles from your brief with **sample prompts and no video**, so you can see how everything works. Each shows "Video coming soon" until you add a video link. Edit each one (see below), or hide it with `"published": false`.

---

## 3. Add your next Reel (no rebuilding, no redesign)

Every reel is one block in `data/reels.json`. The website reads that file every time it opens, so **adding a block is all it takes.**

### Option A: Reel Studio (easiest, runs only on your computer)

Needs Python 3 installed. In a terminal inside this folder:

```
python tools/studio.py
```

A private form opens at `http://127.0.0.1:8765`. The next number (#005, #006 ...) is filled in automatically and can never repeat. Paste the title, description, prompt, video link and tags, choose the category, optionally pick a thumbnail image, and press **Save reel**. Then upload the changed files to GitHub (`data/reels.json`, the new `thumbs/` image, and the new `prompt/00X/` folder).

Reel Studio only listens on your own computer, has no password anywhere, and is not part of the public site, so nothing private can leak.

### Option B: Zero-install, edit on github.com (phone friendly)

1. In your repo open `data/reels.json` and click the pencil icon.
2. Copy the last block, paste it after it (add a comma between blocks), and change the values:

```json
{
  "id": "005",
  "title": "Neon City Walk",
  "category": "ai-video",
  "description": "One-line summary shown under the video.",
  "prompt": "Paste the complete prompt here. Use \\n for new lines.",
  "video": "https://your-video-host.com/neon-city.mp4",
  "thumbnail": "thumbs/005.jpg",
  "tags": ["neon", "city", "night"],
  "date": "2026-12-20",
  "trending": false,
  "published": true
}
```

3. Click **Commit changes**. The site updates in about a minute.
4. Upload `thumbs/005.jpg` using **Add file → Upload files** (optional; without it a purple generated cover is shown).
5. The `.github/workflows` automation then checks your data and creates `prompt/005/` for you, so link previews look perfect. Even before that finishes, `/prompt/005/` already works.

### The fields

| Field | What it is |
|---|---|
| `id` | The unique number, always the next one, 3+ digits (`"005"`). **Never reuse a number.** |
| `title`, `description` | Shown on the card and page. |
| `prompt` | The exact prompt. The Copy button copies precisely this text. Use `\n` for a line break. |
| `category` | One of `ai-video`, `cinematic-reels`, `lyrics-reels`, `paper-cut-lightbox`, `ai-photography`, `other-creative`. |
| `video` | A video link (see below). Leave `""` if not ready. |
| `thumbnail` | `thumbs/005.jpg`, or a full image URL. Leave `""` for a generated cover. |
| `tags` | Optional keywords, also searchable. |
| `date` | `YYYY-MM-DD`. Newest date shows first. |
| `trending` | `true` puts it in the Trending Prompts row. |
| `published` | `false` hides it (the number stays reserved). Don't delete reels. |

To **update** a reel, change its block and commit. To **hide** one, set `"published": false`. To add a **new category**, add a line to `categories` in `data/site.json`.

---

## 4. Videos: where to host them

Do **not** put big videos in GitHub (slow, and against the spirit of free hosting). Host the video elsewhere and paste its link in `"video"`. Supported:

| Link type | Example | Notes |
|---|---|---|
| Direct MP4/WebM link | `https://res.cloudinary.com/.../reel.mp4` | Best experience. Free tiers: Cloudinary, Bunny, Cloudflare R2. |
| YouTube / Shorts | `https://youtube.com/shorts/xxxx` | Free, reliable. Use **Unlisted** if you want. |
| Instagram Reel | `https://www.instagram.com/reel/xxxx/` | Works for public reels; Instagram controls the player and may ask visitors to log in. |
| Vimeo | `https://vimeo.com/123456789` | |
| Google Drive | `https://drive.google.com/file/d/ID/view` | Set sharing to "Anyone with the link". Drive can be slow. |

Videos are never loaded until a visitor taps play, and **never autoplay with sound**, which keeps the page quick on mobile data.

**Compress an MP4 first** (720×1280, small, streams instantly):

```
ffmpeg -i original.mp4 -vf scale=-2:1280 -c:v libx264 -crf 26 -preset slow -movflags +faststart -c:a aac -b:a 96k reel.mp4
```

**Thumbnails:** export one frame, 720×1280 JPG/WebP, under 300 KB (squoosh.app compresses well).

---

## 5. Tools (all optional)

| Command | What it does |
|---|---|
| `python tools/studio.py` | Private add/edit form (Option A). |
| `python tools/validate.py` | Checks for duplicate numbers, missing fields, bad categories, missing files, and scans for emails/phone numbers. |
| `python tools/build_share_pages.py` | Regenerates `prompt/NNN/` pages, `sitemap.xml` and `robots.txt`. |
| `python tools/serve_local.py` | Preview on your computer at `http://localhost:8000` exactly like GitHub Pages. (Opening `index.html` by double-click won't work in most browsers because data is loaded with `fetch`.) |

---

## 6. How the pieces fit (good to know)

- **One number, one reel.** A reel's video, title and prompt are a single block in `reels.json`, so they can't get mismatched. `validate.py` rejects duplicate numbers.
- **Search** understands `#002`, `002`, `2`, `prompt 2`, titles, tags, descriptions and even words inside prompts.
- **Share button** uses your phone's native share sheet (WhatsApp, Instagram, etc.) and falls back to copying the link.
- **Privacy:** no cookies, no analytics, no sign-up. The only outside request is Google Fonts for typography (swap for system fonts by deleting the font `<link>` in `index.html` if you prefer zero third-party requests).
- **Admin is separate:** there is no admin login on the public site at all. Edits happen in your GitHub account (protected by your GitHub login and 2-factor) or locally in Reel Studio.

Turn on **2-factor authentication** on your GitHub account: Settings → Password and authentication.
