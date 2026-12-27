#!/usr/bin/env node
/**
 * Sincronizador oficial de datos reales para Suzu-sama (@chuchuchama)
 * - Twitch Helix API (requiere TWITCH_CLIENT_ID y TWITCH_CLIENT_SECRET)
 * - YouTube Data API v3 (requiere YOUTUBE_API_KEY)
 *
 * Sin dependencias externas (Node 20+).
 * Acumula histórico en real-data.json y realiza polling de espectadores en vivo
 * para calcular media/pico real por hora y juego con el tiempo.
 */

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_FILE = resolve(ROOT, "real-data.json");
const TMP_FILE = resolve(ROOT, "real-data.json.tmp");

const TWITCH_LOGINS = ["suzu", "chuchuchama"];
const YT_SHORTS_CHANNEL_ID = "UCfM726kzhIirj3j3i-9-EDg"; // @chuchuchama
const YT_VODS_CHANNEL_ID = "UC1hK-beGPMpw-DR25jVWbCQ";   // @ChuchuVODS
const YT_INTERVAL_MS = 55 * 60 * 1000; // refresca YouTube ~1 vez por hora

function safeUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

function loadExisting() {
  if (!existsSync(OUT_FILE)) {
    return {
      schemaVersion: 1,
      updatedAt: null,
      lastTwitchSync: null,
      lastYouTubeSync: null,
      hasRealTwitch: false,
      hasRealYouTube: false,
      followers: {},
      liveNow: [],
      schedule: [],
      gameBoxArt: {},     // gameName -> official Twitch 188x250 box_art_url
      twitchVideos: {},   // videoId -> archived video metadata
      streamStats: {},    // streamId -> { channel, startedAt, title, gamePrimary, sumViewers, samples, peak, byGame }
      streams: [],
      shortsTop: [],
      shortsRecent: [],
      vods: [],
      vodsArchive: [],
    };
  }
  const parsed = JSON.parse(readFileSync(OUT_FILE, "utf8"));
  return {
    schemaVersion: 1,
    updatedAt: null,
    lastTwitchSync: null,
    lastYouTubeSync: null,
    hasRealTwitch: false,
    hasRealYouTube: false,
    followers: {},
    liveNow: [],
    schedule: [],
    gameBoxArt: {},
    twitchVideos: {},
    streamStats: {},
    streams: [],
    shortsTop: [],
    shortsRecent: [],
    vods: [],
    vodsArchive: [],
    ...parsed,
  };
}

// Parse Twitch duration like "3h24m12s" or "48m10s" -> decimal hours
export function parseTwitchDurationHours(dur) {
  if (!dur) return 0;
  const h = Number(/(\d+)h/.exec(dur)?.[1] ?? 0);
  const m = Number(/(\d+)m/.exec(dur)?.[1] ?? 0);
  const s = Number(/(\d+)s/.exec(dur)?.[1] ?? 0);
  return Math.round((h + m / 60 + s / 3600) * 100) / 100;
}

// Parse ISO 8601 YouTube duration like "PT2H38M02S" or "PT42S"
export function parseIsoDuration(iso) {
  if (!iso) return { seconds: 0, label: "0:00" };
  const h = Number(/(\d+)H/.exec(iso)?.[1] ?? 0);
  const m = Number(/(\d+)M/.exec(iso)?.[1] ?? 0);
  const s = Number(/(\d+)S/.exec(iso)?.[1] ?? 0);
  const seconds = h * 3600 + m * 60 + s;
  const pad = (v) => String(v).padStart(2, "0");
  const label = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  return { seconds, label };
}

function formatShortViews(count) {
  const n = Number(count) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ",")} M vistas`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(".", ",").replace(",0", "")} mil vistas`;
  return `${n} vistas`;
}

const GAME_RULES = [
  { pattern: /breath of the wild/i, game: "The Legend of Zelda: Breath of the Wild", category: "nintendo" },
  { pattern: /tears of the kingdom/i, game: "The Legend of Zelda: Tears of the Kingdom", category: "nintendo" },
  { pattern: /echoes of wisdom/i, game: "The Legend of Zelda: Echoes of Wisdom", category: "nintendo" },
  { pattern: /kirby/i, game: "Kirby's Adventure", category: "nintendo" },
  { pattern: /mario party|jamboree/i, game: "Super Mario Party Jamboree", category: "party" },
  { pattern: /mario sunshine/i, game: "Super Mario Sunshine", category: "nintendo" },
  { pattern: /mario world/i, game: "Super Mario World", category: "nintendo" },
  { pattern: /luigi'?s? mansion/i, game: "Luigi's Mansion 2 HD", category: "nintendo" },
  { pattern: /persona\s*5/i, game: "Persona 5", category: "action" },
  { pattern: /persona\s*3/i, game: "Persona 3 Reload", category: "action" },
  { pattern: /phantom blade/i, game: "Phantom Blade Zero", category: "action" },
  { pattern: /nier\s*replicant/i, game: "NieR Replicant", category: "action" },
  { pattern: /nier\s*:?\s*automata/i, game: "NieR: Automata", category: "action" },
  { pattern: /onimusha/i, game: "Onimusha: Way of the Sword", category: "action" },
  { pattern: /stellar blade/i, game: "Stellar Blade", category: "action" },
  { pattern: /wukong/i, game: "Black Myth: Wukong", category: "action" },
  { pattern: /nekome/i, game: "Nekome: Nazi Hunter", category: "action" },
  { pattern: /ao\s*oni\s*2/i, game: "Ao Oni 2", category: "horror" },
  { pattern: /ao\s*oni/i, game: "Ao Oni", category: "horror" },
  { pattern: /pocket mirror/i, game: "Pocket Mirror", category: "horror" },
  { pattern: /sally face/i, game: "Sally Face", category: "horror" },
  { pattern: /shinkansen/i, game: "SHINKANSEN 0", category: "horror" },
  { pattern: /plant shop/i, game: "The Plant Shop", category: "horror" },
  { pattern: /extensible|subathon/i, game: "Extensible", category: "special" },
  { pattern: /cumple|aniversario|especial/i, game: "Especial", category: "special" },
  { pattern: /reaccion|just chatting|charla|chisme|strim corto/i, game: "Just Chatting", category: "chat" },
];

export function inferGameFromTitle(title) {
  const t = title || "";
  for (const rule of GAME_RULES) {
    if (rule.pattern.test(t)) {
      return { game: rule.game, category: rule.category };
    }
  }
  return { game: "Sin categoría", category: "other" };
}

function inferCategory(gameOrTitle) {
  const t = (gameOrTitle || "").toLowerCase();
  if (/sin categor/.test(t)) return "other";
  if (/just chatting|charla|chisme|reaccion|react|strim corto/.test(t)) return "chat";
  if (/extensible|cumple|especial|aniversario|evento|subathon/.test(t)) return "special";
  if (/mario party|collab|jamboree|kart|party|among us|lethal/.test(t)) return "party";
  if (/ao oni|pocket mirror|terror|horror|sally face|shinkansen|plant shop|fnaf|resident|silent|indie/.test(t)) return "horror";
  if (/zelda|breath of the wild|tears of the kingdom|echoes of wisdom|mario|kirby|luigi|nintendo|pokemon|pokémon|animal crossing|splatoon|metroid|dk|donkey/.test(t)) return "nintendo";
  return "action";
}

export function cleanGameName(raw) {
  let s = (raw || "").trim();
  if (!s) return "";
  let prev;
  do {
    prev = s;
    s = s
      .replace(/\s*[\(\[]\s*(?:final|demo|parte\s*\d+|ep\.?\s*\d+|cap(?:ítulo|itulo)?\.?\s*\d+|#\d+|completo)\s*[\)\]]\s*$/i, "")
      .replace(/\s*(?:[-–—|:]\s*)?(?:episodio|ep\.?|cap(?:ítulo|itulo)?\.?|parte|día|dia)\s*#?\s*\d+\s*$/i, "")
      .replace(/\s*#\s*\d+\s*$/i, "")
      .replace(/\s+final\s*$/i, "")
      .trim();
  } while (s !== prev);
  return s || (raw || "").trim();
}

function inferGameFromVodTitle(title) {
  const m = /suzu juega\s+([^|–-]+)/i.exec(title || "");
  return m ? cleanGameName(m[1]) : "Directo";
}

// Convert UTC ISO timestamp to Europe/Madrid date (YYYY-MM-DD) & HH:MM
function toMadridDateAndTime(iso) {
  const dt = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(dt);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "00";
  const hh = get("hour") === "24" ? "00" : get("hour");
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    startTime: `${hh}:${get("minute")}`,
  };
}

// ---------------- Twitch Helix ----------------
async function getTwitchToken(clientId, clientSecret) {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  });
  const res = await fetch("https://id.twitch.tv/oauth2/token", { method: "POST", body });
  if (!res.ok) throw new Error(`Twitch token HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.access_token;
}

async function twitchGet(path, clientId, token) {
  const res = await fetch(`https://api.twitch.tv/helix${path}`, {
    headers: { "Client-Id": clientId, Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Twitch ${path} HTTP ${res.status}: ${await res.text()}`);
  return res.json();
}

async function syncTwitch(state) {
  const clientId = process.env.TWITCH_CLIENT_ID?.trim();
  const clientSecret = process.env.TWITCH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    console.log("[twitch] TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET no definidos, omitiendo.");
    return false;
  }

  const token = await getTwitchToken(clientId, clientSecret);
  const loginQuery = TWITCH_LOGINS.map((l) => `login=${encodeURIComponent(l)}`).join("&");
  const usersRes = await twitchGet(`/users?${loginQuery}`, clientId, token);
  const users = usersRes?.data ?? [];
  if (!users.length) throw new Error("No se encontraron usuarios Twitch para suzu/chuchuchama.");

  const userIds = users.map((u) => u.id);
  const idToLogin = Object.fromEntries(users.map((u) => [u.id, u.login.toLowerCase()]));

  // Followers
  for (const u of users) {
    const f = await twitchGet(`/channels/followers?broadcaster_id=${u.id}`, clientId, token);
    if (typeof f?.total === "number") {
      state.followers[u.login.toLowerCase()] = f.total;
    }
  }

  // Live streams right now + snapshot polling
  const streamQuery = userIds.map((id) => `user_id=${encodeURIComponent(id)}`).join("&");
  const liveRes = await twitchGet(`/streams?${streamQuery}`, clientId, token);
  const liveList = liveRes?.data ?? [];
  const nowIso = new Date().toISOString();

  state.liveNow = liveList.map((st) => ({
    streamId: st.id,
    channel: (st.user_login || idToLogin[st.user_id] || "suzu").toLowerCase(),
    displayName: st.user_name,
    game: st.game_name || "Just Chatting",
    title: st.title || "",
    viewers: Number(st.viewer_count) || 0,
    startedAt: st.started_at,
    url: `https://www.twitch.tv/${encodeURIComponent((st.user_login || "suzu").toLowerCase())}`,
  }));

  for (const st of liveList) {
    const key = st.id;
    const game = st.game_name || "Directo en Twitch";
    const viewers = Number(st.viewer_count) || 0;
    const existing = state.streamStats[key] || {
      streamId: key,
      channel: (st.user_login || idToLogin[st.user_id] || "suzu").toLowerCase(),
      startedAt: st.started_at,
      title: st.title || "",
      sumViewers: 0,
      samples: 0,
      peak: 0,
      byGame: {},
      lastSampleAt: null,
    };

    // Dedupe if another run happened < 8 minutes ago
    const lastMs = existing.lastSampleAt ? Date.parse(existing.lastSampleAt) : 0;
    if (Date.now() - lastMs >= 8 * 60 * 1000) {
      existing.title = st.title || existing.title;
      existing.sumViewers += viewers;
      existing.samples += 1;
      existing.peak = Math.max(existing.peak, viewers);
      existing.byGame[game] = existing.byGame[game] || { sum: 0, samples: 0, peak: 0 };
      existing.byGame[game].sum += viewers;
      existing.byGame[game].samples += 1;
      existing.byGame[game].peak = Math.max(existing.byGame[game].peak, viewers);
      existing.lastSampleAt = nowIso;
      state.streamStats[key] = existing;
    }
  }

  // Archived past broadcasts (VODs on Twitch)
  for (const u of users) {
    const channel = u.login.toLowerCase();
    const videosRes = await twitchGet(`/videos?user_id=${u.id}&type=archive&first=100`, clientId, token);
    for (const v of videosRes?.data ?? []) {
      const { date, startTime } = toMadridDateAndTime(v.created_at);
      const hours = parseTwitchDurationHours(v.duration);
      state.twitchVideos[v.id] = {
        id: v.id,
        streamId: v.stream_id || null,
        channel,
        date,
        startTime,
        createdAt: v.created_at,
        hours,
        title: v.title || "Directo en Twitch",
        vodViews: Number(v.view_count) || 0,
        url: safeUrl(v.url) || `https://www.twitch.tv/videos/${v.id}`,
      };
    }
  }

  // Official Twitch schedule (optional — 404 when broadcaster hasn't set one)
  const suzuUser = users.find((u) => u.login.toLowerCase() === "suzu");
  if (suzuUser) {
    const sched = await twitchGet(`/schedule?broadcaster_id=${suzuUser.id}&first=14`, clientId, token);
    if (Array.isArray(sched?.data?.segments)) {
      state.schedule = sched.data.segments.map((seg) => ({
        id: seg.id,
        title: seg.title || "",
        startTime: seg.start_time,
        endTime: seg.end_time,
        game: seg.category?.name || "",
        canceledUntil: seg.canceled_until || null,
      }));
    }
  }

  // Rebuild unified `streams` array combining archived videos + polled stats
  const seenStreamIds = new Set();
  const rebuilt = [];

  for (const v of Object.values(state.twitchVideos)) {
    if (v.streamId) seenStreamIds.add(v.streamId);
    const polled = v.streamId ? state.streamStats[v.streamId] : null;
    const gameEntries = polled ? Object.entries(polled.byGame).sort((a, b) => b[1].samples - a[1].samples) : [];
    const polledGame = gameEntries[0]?.[0] || "";
    const inferred = inferGameFromTitle(v.title);
    const primaryGame = polledGame || inferred.game;
    const category = polledGame ? inferCategory(polledGame) : inferred.category;
    const avgViewers = polled && polled.samples > 0 ? Math.round(polled.sumViewers / polled.samples) : null;
    const peakViewers = polled && polled.samples > 0 ? polled.peak : null;

    rebuilt.push({
      id: `tv-${v.id}`,
      videoId: v.id,
      streamId: v.streamId,
      date: v.date,
      startTime: v.startTime,
      channel: v.channel,
      twitchUrl: v.url,
      game: primaryGame,
      gameSource: polledGame ? "twitch" : "title",
      category,
      hours: v.hours,
      avgViewers,
      peakViewers,
      vodViews: v.vodViews,
      chatPerMin: null,
      title: v.title,
      isReal: true,
    });
  }

  // Include active/polled streams whose archive VOD isn't published yet
  for (const polled of Object.values(state.streamStats)) {
    if (seenStreamIds.has(polled.streamId)) continue;
    const { date, startTime } = toMadridDateAndTime(polled.startedAt);
    const gameEntries = Object.entries(polled.byGame).sort((a, b) => b[1].samples - a[1].samples);
    const primaryGame = gameEntries[0]?.[0] || "Directo en Twitch";
    const estHours = Math.max(0.25, Math.round((polled.samples * 15) / 60 * 100) / 100);
    rebuilt.push({
      id: `ts-${polled.streamId}`,
      videoId: null,
      streamId: polled.streamId,
      date,
      startTime,
      channel: polled.channel,
      twitchUrl: `https://www.twitch.tv/${encodeURIComponent(polled.channel)}`,
      game: primaryGame,
      category: inferCategory(`${primaryGame} ${polled.title}`),
      hours: estHours,
      avgViewers: polled.samples > 0 ? Math.round(polled.sumViewers / polled.samples) : null,
      peakViewers: polled.samples > 0 ? polled.peak : null,
      vodViews: null,
      chatPerMin: null,
      title: polled.title,
      isReal: true,
    });
  }

  rebuilt.sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)));
  state.streams = rebuilt;

  // Fetch official Twitch category box-art thumbnails for all games in history
  state.gameBoxArt = state.gameBoxArt || {};
  const lookupMap = new Map(); // twitchName -> [localGameName, ...]
  for (const s of rebuilt) {
    if (!s.game) continue;
    const isChatFallback = s.game === "Extensible" || s.game === "Especial" || s.game === "Sin categoría";
    if (!isChatFallback && state.gameBoxArt[s.game]) continue;
    const twitchName = isChatFallback ? "Just Chatting" : s.game;
    if (!lookupMap.has(twitchName)) lookupMap.set(twitchName, []);
    const arr = lookupMap.get(twitchName);
    if (!arr.includes(s.game)) arr.push(s.game);
  }
  const namesToFetch = [...lookupMap.keys()];
  for (let i = 0; i < namesToFetch.length; i += 100) {
    const chunk = namesToFetch.slice(i, i + 100);
    const q = chunk.map((n) => `name=${encodeURIComponent(n)}`).join("&");
    const gamesRes = await twitchGet(`/games?${q}`, clientId, token);
    for (const g of gamesRes?.data ?? []) {
      const boxUrl = safeUrl(String(g.box_art_url || "").replace("{width}", "188").replace("{height}", "250"));
      if (!boxUrl || boxUrl.includes("404_boxart")) continue;
      for (const [tName, localNames] of lookupMap.entries()) {
        if (tName.toLowerCase() === String(g.name || "").toLowerCase()) {
          for (const localName of localNames) state.gameBoxArt[localName] = boxUrl;
        }
      }
    }
  }

  state.hasRealTwitch = true;
  state.lastTwitchSync = nowIso;
  console.log(`[twitch] Sync OK: ${rebuilt.length} directos, ${state.liveNow.length} en vivo, ${Object.keys(state.gameBoxArt).length} portadas.`);
  return true;
}

// ---------------- YouTube Data API v3 ----------------
async function ytGet(path, apiKey) {
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`https://www.googleapis.com/youtube/v3${path}${sep}key=${encodeURIComponent(apiKey)}`);
  if (!res.ok) throw new Error(`YouTube ${path} HTTP ${res.status}: ${await res.text()}`);
  return res.json();
}

async function fetchPlaylistVideoIds(playlistId, apiKey, maxItems = 150) {
  const ids = [];
  let pageToken = "";
  while (ids.length < maxItems) {
    const q = `/playlistItems?part=contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=50${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
    const res = await ytGet(q, apiKey);
    for (const item of res.items ?? []) {
      const id = item.contentDetails?.videoId;
      if (id) ids.push(id);
    }
    pageToken = res.nextPageToken || "";
    if (!pageToken) break;
  }
  return ids.slice(0, maxItems);
}

async function fetchVideoDetails(videoIds, apiKey) {
  const details = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50);
    const res = await ytGet(`/videos?part=snippet,contentDetails,statistics&id=${chunk.join(",")}`, apiKey);
    details.push(...(res.items ?? []));
  }
  return details;
}

async function syncYouTube(state) {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    console.log("[youtube] YOUTUBE_API_KEY no definida, omitiendo.");
    return false;
  }

  const lastMs = state.lastYouTubeSync ? Date.parse(state.lastYouTubeSync) : 0;
  if (process.env.FORCE_YOUTUBE !== "1" && Date.now() - lastMs < YT_INTERVAL_MS) {
    console.log("[youtube] Sincronizado hace menos de 55 min, omitiendo para ahorrar cuota.");
    return false;
  }

  // Channel metadata & uploads playlists
  const chRes = await ytGet(
    `/channels?part=statistics,contentDetails&id=${YT_SHORTS_CHANNEL_ID},${YT_VODS_CHANNEL_ID}`,
    apiKey
  );
  const channels = Object.fromEntries((chRes.items ?? []).map((c) => [c.id, c]));
  const shortsCh = channels[YT_SHORTS_CHANNEL_ID];
  const vodsCh = channels[YT_VODS_CHANNEL_ID];

  if (shortsCh?.statistics?.subscriberCount) {
    state.followers.youtube = Number(shortsCh.statistics.subscriberCount);
  }

  // Shorts channel uploads (fetch up to 200 to find top all-time-recent & newest Shorts)
  const shortsPlaylist = shortsCh?.contentDetails?.relatedPlaylists?.uploads;
  if (shortsPlaylist) {
    const ids = await fetchPlaylistVideoIds(shortsPlaylist, apiKey, 200);
    const videos = await fetchVideoDetails(ids, apiKey);
    const shorts = videos
      .map((v) => {
        const dur = parseIsoDuration(v.contentDetails?.duration);
        return {
          id: v.id,
          title: v.snippet?.title || "",
          publishedAt: v.snippet?.publishedAt || "",
          seconds: dur.seconds,
          duration: dur.label,
          views: Number(v.statistics?.viewCount) || 0,
          likes: Number(v.statistics?.likeCount) || 0,
          viewsLabel: formatShortViews(v.statistics?.viewCount),
          url: `https://www.youtube.com/shorts/${v.id}`,
          thumb: `https://i.ytimg.com/vi/${v.id}/oar2.jpg`,
          fallbackThumb: safeUrl(v.snippet?.thumbnails?.high?.url) || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
        };
      })
      .filter((v) => v.seconds > 0 && v.seconds <= 180);

    // Filter to vertical/short duration <= 65s when enough exist, otherwise keep <= 180s (YouTube expanded Shorts to 3 min)
    const strictShorts = shorts.filter((s) => s.seconds <= 65);
    const pool = strictShorts.length >= 8 ? strictShorts : shorts;

    state.shortsTop = [...pool].sort((a, b) => b.views - a.views).slice(0, 8);
    state.shortsRecent = [...pool].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 8);
  }

  // VODs channel uploads (archive up to 500 VODs for game search, keep newest 9 for homepage grid)
  const vodsPlaylist = vodsCh?.contentDetails?.relatedPlaylists?.uploads;
  if (vodsPlaylist) {
    const ids = await fetchPlaylistVideoIds(vodsPlaylist, apiKey, 500);
    const videos = await fetchVideoDetails(ids, apiKey);
    const mappedVods = videos
      .sort((a, b) => (b.snippet?.publishedAt || "").localeCompare(a.snippet?.publishedAt || ""))
      .map((v) => {
        const title = v.snippet?.title || "";
        const inf = inferGameFromTitle(title);
        const game = inf.game !== "Sin categoría" ? inf.game : inferGameFromVodTitle(title);
        const dur = parseIsoDuration(v.contentDetails?.duration);
        const pub = v.snippet?.publishedAt ? v.snippet.publishedAt.slice(0, 10) : "";
        return {
          id: v.id,
          title,
          game,
          category: inf.game !== "Sin categoría" ? inf.category : inferCategory(title),
          duration: dur.label,
          views: Number(v.statistics?.viewCount) || 0,
          publishedAt: pub,
          publishedLabel: pub,
          url: `https://www.youtube.com/watch?v=${v.id}`,
          thumb: `https://i.ytimg.com/vi/${v.id}/hq720.jpg`,
          fallbackThumb: safeUrl(v.snippet?.thumbnails?.high?.url) || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
        };
      });
    // Merge with existing archive by video ID so historical YouTube VODs are never lost
    const archiveMap = new Map((state.vodsArchive || []).map((v) => [v.id, v]));
    for (const v of mappedVods) archiveMap.set(v.id, v);
    const fullArchive = [...archiveMap.values()].sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));
    state.vodsArchive = fullArchive;
    state.vods = fullArchive.slice(0, 9);
  }

  state.hasRealYouTube = true;
  state.lastYouTubeSync = new Date().toISOString();
  console.log(`[youtube] Sync OK: ${state.shortsTop.length} top shorts, ${state.shortsRecent.length} recientes, ${state.vodsArchive.length} VODs archivados.`);
  return true;
}

async function main() {
  const state = loadExisting();
  let changed = false;

  try {
    if (await syncTwitch(state)) changed = true;
  } catch (err) {
    console.error("[twitch] Error:", err.message);
    process.exitCode = 1;
  }

  try {
    if (await syncYouTube(state)) changed = true;
  } catch (err) {
    console.error("[youtube] Error:", err.message);
    process.exitCode = 1;
  }

  if (changed) {
    state.updatedAt = new Date().toISOString();
    writeFileSync(TMP_FILE, JSON.stringify(state, null, 2) + "\n", "utf8");
    renameSync(TMP_FILE, OUT_FILE);
    console.log(`Guardado ${OUT_FILE}`);
  } else {
    console.log("Sin cambios que escribir.");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
