# Phá Trời — TikTok Live Bridge (`tiktok-bridge`)

Local Node.js + TypeScript WebSocket bridge that reads live TikTok events (`chat`, `like`, `gift`, `follow`, `share`, `roomUser`) via `tiktok-live-connector`, normalizes them with **Gift Streak Deduplication**, **250ms Like Batching**, **Sect Command Parsing (`1-4`)**, and **Vietnamese/English XSS & Profanity Sanitization**, then broadcasts them to the `phatroi.com` 9:16 OBS Live Overlay over `ws://localhost:8788`.

---

## 1. Quick Start (Windows 1-Click)

1. Install Node.js 20+ (https://nodejs.org)
2. First-time setup:
   ```bash
   cd tiktok-bridge
   npm install
   ```
3. Run either:
   - **Demo Simulator (no TikTok stream required):** Double-click `start-simulator.bat` (or run `npm run demo`)
   - **Live TikTok Stream:** Double-click `start-live.bat` and enter your TikTok `@username` (or run `npx tsx src/server.ts --room <username>`)

---

## 2. OBS Studio 9:16 Setup

1. Create a vertical scene in OBS Studio (`1080 × 1920`).
2. Add a **Browser Source**:
   - **URL (Live Bridge):** `https://phatroi.com/?mode=live&room=YOUR_TIKTOK_ID&bridge=ws://localhost:8788`
   - **URL (Zero-Setup Browser Demo):** `https://phatroi.com/?mode=live&demo=1`
   - **Width:** `1080`
   - **Height:** `1920`
   - **FPS:** `60`
3. Start `start-live.bat` before or after going live. If your stream has not started yet or drops, the bridge automatically reconnects using Exponential Backoff (`1s → 2s → 4s → 8s → 16s`) and retries every `30s` on `streamEnd`.

---

## 3. Viewer Commands on TikTok LIVE

| Viewer Action | In-Game Effect on Đúc Thần Đài |
| :--- | :--- |
| Comment `1` or `lôi` | Join **Lôi Đỉnh** (Thunder) & summon lightning strike |
| Comment `2` or `hỏa` | Join **Xích Lô** (Fire) & ignite forge strike |
| Comment `3` or `trọng` | Join **Trấn Nhạc** (Gravity) & deal heavy armor break |
| Comment `4` or `huyền` | Join **Huyền Chung** (Mystic) & resonate across the arena |
| Comment `!pha`, `phá`, `đập`, `búa` | Trigger a community forge strike |
| Tap Hearts (Likes) | Batched every 250ms into **Cộng Hưởng Vạn Dân** strikes |
| Send Gifts (Rose, Heart, Donut, Galaxy...) | Deduplicated streak delta triggers **Thiên Lôi Phá Giáp** + spotlight banner |

The overlay uses the cost of one gift to select its tier. Below 10 diamonds the standard armor break applies. From 10 to 99, damage is multiplied by 1.8. At 100 or above, damage is multiplied by 5. Only the new units in a streak count. The end notification does not replay damage.

The four sects compete on damage credited to viewers who picked a side. Batched likes credit only the counts attributed to identified members in topUsers. Switching sides affects future hits only.

---

## 4. Development & Verification

```bash
npm run typecheck
npm test
```

Health check endpoint while running: `http://localhost:8788/health`
