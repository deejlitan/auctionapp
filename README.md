# Asset Auction — Internal

A professional internal PWA for auctioning retired and surplus company assets. Backed by a Google Sheet, deployed on Vercel, with Google Sign-In and live bidding.

```
Browser  ──HTTPS──▶  Next.js on Vercel  ──HTTPS──▶  Google Apps Script  ──▶  Your Sheet
                              │
                              └── NextAuth (Google Sign-In)
```

## Features

- **Catalogue page** — searchable, filterable grid of assets; refresh button + auto-refresh every 30s
- **Asset detail page** — photo gallery, asset spec sheet (tag, serial, specification, issues, remarks), embedded **live bidding panel**, per-asset countdown timer, bid history ledger
- **Google Sign-In** — required to place bids (NextAuth)
- **Race-safe bidding** — Apps Script `LockService` serialises bid writes so two bidders can't both "win"
- **PWA** — installable on phone/desktop; offline-tolerant shell, but auction data is always live (never cached)
- **`Remarks` defaults to "no detail"** when empty, as specified

## Google Sheet structure

Tab named **`Lots`** with this header row:

| A | B | C | D | E | F | G | H | I | J | K | L |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Asset Tag | Serial No. | Specification | Issues | Remarks | Photos | Starting Price | Current Bid | High Bidder Name | High Bidder Email | Ends At | Bid Count |

- **Asset Tag** is the primary key (e.g. `AT-001`)
- **Photos** is a comma-separated list of image URLs. **Google Drive share links work directly** — the Apps Script auto-converts them to renderable image URLs. Just make sure each file is shared as "Anyone with the link · Viewer". External hosts (Imgur, your own CDN, etc.) also work.
- **Ends At** is a real datetime cell (`2026-06-01 18:00:00`)
- Columns **H, I, J, L** are written by the app — leave blank initially
- A second tab named `Bids` is auto-created on first bid

## Setup

### 1. Deploy the Apps Script backend

1. In your Sheet → **Extensions → Apps Script**
2. Paste the entire contents of `api/Code.gs` into the editor
3. **Project Settings → Script properties** (optional):
   - `SHARED_SECRET` — random string; acts as an API key between Vercel and Apps Script
   - `MIN_INCREMENT` — minimum bid increment in ₱ (defaults to `100`)
4. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the resulting `…/exec` URL — that's your `GAS_WEBAPP_URL`

### 2. Set up Google Sign-In

1. <https://console.cloud.google.com> → APIs & Services → Credentials → **OAuth client ID**
2. Type: **Web application**
3. Authorised redirect URIs:
   - `http://localhost:3000/api/auth/callback/google` (local dev)
   - `https://YOUR-PROJECT.vercel.app/api/auth/callback/google` (production)
4. Note the **Client ID** and **Client secret**

### 3. Local development

```bash
npm install
cp .env.example .env.local
# Fill in: GAS_WEBAPP_URL, GAS_SHARED_SECRET, GOOGLE_CLIENT_ID,
#          GOOGLE_CLIENT_SECRET, NEXTAUTH_SECRET, NEXTAUTH_URL
npm run dev
```

Open <http://localhost:3000>.

### 4. Deploy to Vercel

```bash
npm i -g vercel
vercel
```

Then in the Vercel dashboard → Project → Settings → Environment Variables:

| Variable | Value |
|---|---|
| `GAS_WEBAPP_URL` | your Apps Script `…/exec` URL |
| `GAS_SHARED_SECRET` | the secret you set in Apps Script (or leave empty) |
| `GOOGLE_CLIENT_ID` | from Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | from Google Cloud Console |
| `NEXTAUTH_SECRET` | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | `https://your-project.vercel.app` |

Add the production redirect URI in Google Cloud Console after Vercel gives you the URL.

## Restricting to your company domain

To limit bidding to employees of a single domain (e.g. `@acme.com`), add a `signIn` callback in `src/lib/auth.ts`:

```ts
callbacks: {
  async signIn({ profile }) {
    return !!profile?.email?.endsWith('@acme.com');
  },
  // ...existing session callback
}
```

## Customising

- **Currency** — currently ₱ (PHP). Replace the `₱` literal in `page.tsx`, `lot/[id]/page.tsx`, `BidPanel.tsx`
- **Min increment** — `MIN_INCREMENT` in `BidPanel.tsx` for the UI, and `MIN_INCREMENT` script property in Apps Script for the server check. Keep them in sync.
- **Polling rates** — lot page: 5s; catalogue: 30s. Tune `refreshInterval` in the page files.

## File map

```
api/
  Code.gs                                ← paste into Apps Script (the BACKEND)
public/
  manifest.webmanifest, sw.js, icons     ← PWA assets
src/
  app/
    page.tsx                             ← catalogue + refresh button
    lot/[id]/page.tsx                    ← asset detail + live bidding
    api/lots/route.ts                    ← GET all lots
    api/lots/[id]/route.ts               ← GET single lot + bids
    api/lots/[id]/bid/route.ts           ← POST a bid (auth required)
    api/auth/[...nextauth]/route.ts
    layout.tsx, providers.tsx, globals.css
  components/
    AppBar.tsx, Breadcrumbs.tsx,
    Countdown.tsx, BidPanel.tsx
  lib/
    auth.ts, sheets.ts
```
