# StreamBD — Video Streaming Platform

**▶ Live Demo: [https://streambd-mu.vercel.app](https://streambd-mu.vercel.app)**

A YouTube-style video streaming platform with a calm, deep professional design.

## Features

- Home feed with category chips (Travel, Cooking, Tech, Music, Vlog, Education)
- Sidebar navigation: Home, Trending, Subscriptions, Library, channel list
- Search across titles, categories and channels
- Trending page ranked by views
- Watch page with a real HTML5 video player (autoplay + controls), like/dislike,
  subscribe toggle with live subscriber count, share button, up-next list
- Comments with add + like
- Channel pages with banner, avatar, subscriber count and video grid
- Auth (register/login, JWT) — guests can browse and watch, actions prompt login
- Watch history + liked videos in Library; subscription feed
- Upload your own video (direct MP4 URL) to your personal channel
- View counts increment on watch
- Seeded with 6 Bangladeshi channels and 20 videos (public sample MP4s)

**Stack:** React 19 · Vite · Express 5 · JWT · JSON-file data store

## Demo account

- Email: `demo@streambd.app`
- Password: `Demo@123`

The demo user is subscribed to 2 channels and has watch history.

## Run locally

```bash
npm install --include=dev
npm run build
npm start
```

Open http://localhost:3000 — or double-click `start.bat` on Windows.

## Test

```bash
npm test
```

## Deploy

Vercel-ready (`vercel.json` + `api/index.js` serverless entry) and Render-ready
(`render.yaml`). On serverless/free hosts the JSON data file lives in `/tmp`,
so data resets to the seeded demo state on cold starts.
