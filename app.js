/* ==========================================================================
   Suzu-sama · Estudio de Directos
   Loads ./real-data.json automatically when deployed (GitHub Pages / HTTP),
   falling back gracefully to window.SUZU_DATA when offline or before first sync.
   ========================================================================== */

(() => {
  "use strict";

  const THEME_KEY = "suzu-theme";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const TODAY_ISO = new Date().toISOString().slice(0, 10);

  // Per-section VTuber avatar slots
  const TILE_AVATARS = {
    calendario: "assets/tile-calendario.gif",
    horario: "assets/tile-horario.gif",
    "shorts-vods": "assets/tile-shorts.gif",
    metricas: "assets/tile-metricas.gif",
    resumen: "assets/tile-resumen.gif",
    "metricas-juegos": "assets/tile-juegos.gif",
  };

  const SECTION_LABELS = {
    calendario: "Calendario Twitch",
    horario: "Horario global",
    "shorts-vods": "Shorts y VODs",
    metricas: "Métricas y juegos",
    resumen: "Perfil y canales",
    "metricas-juegos": "Desglose por juego",
  };

  const SECTION_HEADINGS = {
    calendario: "calendar-heading",
    horario: "schedule-heading",
    "shorts-vods": "media-heading",
    metricas: "metrics-heading",
    resumen: "page-title",
    "metricas-juegos": "table-heading",
  };

  const numFmt = new Intl.NumberFormat("es-ES", { useGrouping: "always" });
  const compactFmt = new Intl.NumberFormat("es-ES", { notation: "compact", maximumFractionDigits: 1 });
  const decFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1, useGrouping: "always" });
  const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
  const weekdayLongFmt = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: "UTC" });
  const shortDateFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
  const collator = new Intl.Collator("es-ES", { numeric: true, sensitivity: "base" });

  let data = window.SUZU_DATA;
  let availableMonths = []; // [{ year, month }] sorted desc
  const state = {
    year: 2026,
    month: 11,
    channel: "all",
    gameFilter: "all",
    chartMode: "games",
    timeZone: detectInitialTimeZone(),
  };

  function safeUrl(raw) {
    if (!raw || typeof raw !== "string") return "";
    try {
      const parsed = new URL(raw);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function detectInitialTimeZone() {
    const allowed = new Set([
      "America/Lima",
      "America/Mexico_City",
      "America/Caracas",
      "America/Santiago",
      "America/Argentina/Buenos_Aires",
      "Europe/Madrid",
      "America/New_York",
    ]);
    try {
      const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (allowed.has(local)) return local;
    } catch {}
    return "America/Lima";
  }

  const $ = (id) => document.getElementById(id);

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "dataset") {
        for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = dv;
      } else {
        node.setAttribute(k, v === true ? "" : String(v));
      }
    }
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      node.append(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  function svgEl(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    for (const child of children) if (child) node.append(child);
    return node;
  }

  function capitalize(str) {
    return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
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

  function normalizeStreamGame(s) {
    if (!s || s.gameSource === "twitch") return s;
    // Normalize older real-data.json rows where game fell back to the raw stream title
    if (s.isReal && (!s.game || s.game === s.title || s.game === "Directo en Twitch")) {
      for (const rule of GAME_RULES) {
        if (rule.pattern.test(s.title || "")) {
          return { ...s, game: rule.game, category: rule.category };
        }
      }
      return { ...s, game: "Sin categoría", category: "other" };
    }
    return s;
  }

  function catClass(cat) {
    return Object.hasOwn(data.categories, cat) ? `cat-${cat}` : "cat-other";
  }

  function parseISODate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  }

  function monthKey(y, m) {
    return `${y}-${String(m + 1).padStart(2, "0")}`;
  }

  function getStreamsForMonth(y, m, channel = state.channel) {
    const prefix = monthKey(y, m);
    return data.streams.filter((s) => {
      if (!s.date.startsWith(prefix)) return false;
      if (channel !== "all" && s.channel !== channel) return false;
      return true;
    });
  }

  function hasViewerData(s) {
    return typeof s.avgViewers === "number" && Number.isFinite(s.avgViewers) && s.avgViewers > 0;
  }

  function aggregateByGame(streams) {
    const map = new Map();
    for (const s of streams) {
      if (!map.has(s.game)) {
        map.set(s.game, {
          game: s.game,
          category: s.category,
          sessions: 0,
          hours: 0,
          viewerHours: 0,
          weightedViewers: 0,
          chatHours: 0,
          weightedChat: 0,
          peak: 0,
          vodViews: 0,
          lastDate: s.date,
        });
      }
      const row = map.get(s.game);
      const hrs = Number(s.hours) || 0;
      row.sessions += 1;
      row.hours += hrs;
      if (hasViewerData(s)) {
        row.viewerHours += hrs;
        row.weightedViewers += s.avgViewers * hrs;
      }
      if (typeof s.chatPerMin === "number" && s.chatPerMin > 0) {
        row.chatHours += hrs;
        row.weightedChat += s.chatPerMin * hrs;
      }
      if (typeof s.peakViewers === "number") row.peak = Math.max(row.peak, s.peakViewers);
      if (typeof s.vodViews === "number") row.vodViews += s.vodViews;
      if (s.date > row.lastDate) row.lastDate = s.date;
    }
    return [...map.values()].map((r) => ({
      ...r,
      avgPerHour: r.viewerHours > 0 ? Math.round(r.weightedViewers / r.viewerHours) : null,
      avgChat: r.chatHours > 0 ? Math.round(r.weightedChat / r.chatHours) : null,
    }));
  }

  function computeTotals(streams) {
    const totalHours = streams.reduce((sum, s) => sum + (Number(s.hours) || 0), 0);
    const withViewers = streams.filter(hasViewerData);
    const viewerHours = withViewers.reduce((sum, s) => sum + (Number(s.hours) || 0), 0);
    const weightedViewers = withViewers.reduce((sum, s) => sum + s.avgViewers * (Number(s.hours) || 0), 0);
    const peak = withViewers.reduce((m, s) => Math.max(m, Number(s.peakViewers) || 0), 0);
    return {
      sessions: streams.length,
      totalHours,
      avgViewers: viewerHours > 0 ? Math.round(weightedViewers / viewerHours) : null,
      peak: peak > 0 ? peak : null,
    };
  }

  // ----- Timezone Conversion (Temporal.ZonedDateTime with DST-aware Intl fallback) -----
  function convertMadridTime(dateISO, hhmm, targetZone) {
    const [hour, minute] = (hhmm || "21:00").split(":").map(Number);
    if (typeof Temporal !== "undefined" && Temporal.ZonedDateTime) {
      try {
        const zdt = Temporal.ZonedDateTime.from(
          `${dateISO}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}[Europe/Madrid]`,
          { disambiguation: "compatible" }
        );
        return zdt.withTimeZone(targetZone).toLocaleString("es-ES", {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        });
      } catch {}
    }

    const approxUtc = new Date(`${dateISO}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`);
    const parts = (date, tz) => {
      const p = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).formatToParts(date);
      const get = (t) => Number(p.find((x) => x.type === t)?.value ?? 0);
      return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") === 24 ? 0 : get("hour"), get("minute"));
    };
    const madridOffset = parts(approxUtc, "Europe/Madrid") - approxUtc.getTime();
    const realUtc = new Date(approxUtc.getTime() - madridOffset);
    return new Intl.DateTimeFormat("es-ES", {
      timeZone: targetZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(realUtc);
  }

  const JUST_CHATTING_BOXART = "https://static-cdn.jtvnw.net/ttv-boxart/Just%20Chatting-188x250.jpg";
  const DEFAULT_TWITCH_BOXART = {
    "Just Chatting": JUST_CHATTING_BOXART,
    "Extensible": JUST_CHATTING_BOXART,
    "Especial": JUST_CHATTING_BOXART,
    "Sin categoría": JUST_CHATTING_BOXART,
    "Persona 5": "https://static-cdn.jtvnw.net/ttv-boxart/Persona%205-188x250.jpg",
    "Persona 5 Royal": "https://static-cdn.jtvnw.net/ttv-boxart/Persona%205%20Royal-188x250.jpg",
    "The Legend of Zelda: Breath of the Wild": "https://static-cdn.jtvnw.net/ttv-boxart/The%20Legend%20of%20Zelda%3A%20Breath%20of%20the%20Wild-188x250.jpg",
    "Kirby's Adventure": "https://static-cdn.jtvnw.net/ttv-boxart/Kirby's%20Adventure-188x250.jpg",
    "Pocket Mirror": "https://static-cdn.jtvnw.net/ttv-boxart/Pocket%20Mirror-188x250.jpg",
    "NieR: Automata": "https://static-cdn.jtvnw.net/ttv-boxart/NieR%3A%20Automata-188x250.jpg",
  };

  function getCategoryBoxArt(gameName) {
    if (!gameName || gameName === "Sin categoría" || gameName === "Extensible" || gameName === "Especial") {
      return JUST_CHATTING_BOXART;
    }
    const fromSync = data.gameBoxArt && data.gameBoxArt[gameName];
    return safeUrl(fromSync) || safeUrl(DEFAULT_TWITCH_BOXART[gameName]) || JUST_CHATTING_BOXART;
  }

  function shouldRankByViewers(gameStats) {
    const withViewers = gameStats.filter((g) => g.avgPerHour !== null);
    return withViewers.length >= 2 && withViewers.length >= Math.ceil(gameStats.length * 0.5);
  }

  function sortGameStats(gameStats) {
    const byViewers = shouldRankByViewers(gameStats);
    return [...gameStats].sort((a, b) =>
      byViewers
        ? (b.avgPerHour ?? -1) - (a.avgPerHour ?? -1) || b.hours - a.hours
        : b.hours - a.hours || (b.avgPerHour ?? -1) - (a.avgPerHour ?? -1)
    );
  }

  // ----- Pink Top Page Loader -----
  const pageLoader = (() => {
    const bar = $("page-loader");
    let current = 18;
    let finished = false;

    const set = (val) => {
      if (!bar || finished) return;
      if (val > current) {
        current = Math.min(100, val);
        bar.value = current;
      }
    };

    const done = () => {
      if (!bar || finished) return;
      finished = true;
      bar.value = 100;
      window.setTimeout(() => {
        bar.classList.add("is-done");
        window.setTimeout(() => {
          bar.hidden = true;
        }, 300);
      }, 180);
    };

    // Track initial hub tile avatars & window load + failsafe
    const trackAssets = () => {
      if (!bar) return;
      const imgs = [...document.querySelectorAll(".tile-avatar, .center-avatar img")];
      if (imgs.length) {
        let loaded = 0;
        const bump = () => {
          loaded += 1;
          set(40 + Math.round((loaded / imgs.length) * 32));
        };
        for (const img of imgs) {
          if (img.complete) bump();
          else {
            img.addEventListener("load", bump, { once: true });
            img.addEventListener("error", bump, { once: true });
          }
        }
      }
      let dataReady = false;
      let pageReady = document.readyState === "complete";
      const tryFinish = () => {
        if (dataReady && pageReady) done();
      };
      window.addEventListener("load", () => {
        pageReady = true;
        set(90);
        tryFinish();
      }, { once: true });
      window.addEventListener("suzu:chibi-ready", () => {
        set(95);
        tryFinish();
      }, { once: true });
      window.setTimeout(done, 1900);
      return () => {
        dataReady = true;
        set(86);
        tryFinish();
      };
    };

    return { set, done, trackAssets };
  })();

  // ----- Load real-data.json when available on HTTP/HTTPS (GitHub Pages) -----
  async function loadRealDataIfAvailable(onDone) {
    if (location.protocol !== "http:" && location.protocol !== "https:") {
      onDone?.();
      return;
    }
    try {
      const res = await fetch("./real-data.json", { cache: "no-store" });
      if (!res.ok) return;
      const real = await res.json();
      if (!real || typeof real !== "object") return;

      const merged = {
        ...data,
        hasRealTwitch: Boolean(real.hasRealTwitch && Array.isArray(real.streams) && real.streams.length > 0),
        hasRealYouTube: Boolean(real.hasRealYouTube),
        updatedAt: real.updatedAt || null,
        lastTwitchSync: real.lastTwitchSync || null,
        lastYouTubeSync: real.lastYouTubeSync || null,
        followers: real.followers || {},
        liveNow: Array.isArray(real.liveNow) ? real.liveNow : [],
        schedule: Array.isArray(real.schedule) ? real.schedule : [],
        gameBoxArt: real.gameBoxArt && typeof real.gameBoxArt === "object" ? real.gameBoxArt : {},
      };

      if (merged.hasRealTwitch) merged.streams = real.streams.map(normalizeStreamGame);
      if (real.hasRealYouTube && Array.isArray(real.shortsTop) && real.shortsTop.length > 0) {
        merged.shortsTop = real.shortsTop;
      }
      if (real.hasRealYouTube && Array.isArray(real.shortsRecent) && real.shortsRecent.length > 0) {
        merged.shortsRecent = real.shortsRecent;
      }
      if (real.hasRealYouTube && Array.isArray(real.vods) && real.vods.length > 0) {
        merged.vods = real.vods.map(normalizeVodGame);
      }
      if (real.hasRealYouTube && Array.isArray(real.vodsArchive) && real.vodsArchive.length > 0) {
        merged.vodsArchive = real.vodsArchive.map(normalizeVodGame);
      }

      data = merged;
      buildMonthOptions();
      renderSyncHeader();
      renderAll();
    } catch {
      // Fallback cleanly to window.SUZU_DATA
    } finally {
      onDone?.();
    }
  }

  function renderSyncHeader() {
    const statusText = $("data-status-text");
    const statusMeta = $("data-status-meta");
    const notice = $("twitch-sample-notice");

    if (data.hasRealTwitch) {
      statusText.textContent = "Datos sincronizados";
      if ($("hub-sync-text")) $("hub-sync-text").textContent = "Datos sincronizados";
      const when = data.lastTwitchSync || data.updatedAt;
      if (when) {
        const fmt = new Intl.DateTimeFormat("es-ES", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
          timeZone: state.timeZone,
        }).format(new Date(when));
        statusMeta.textContent = `Última sync: ${fmt} (${state.timeZone})`;
      } else {
        statusMeta.textContent = "Twitch Helix y YouTube API activos";
      }
      if (notice) notice.hidden = true;
    } else if (data.hasRealYouTube) {
      statusText.textContent = "YouTube API en vivo";
      statusMeta.textContent = "Twitch en modo muestra";
    }

    if (typeof data.followers?.suzu === "number") {
      $("stat-suzu").textContent = numFmt.format(data.followers.suzu);
    }
    if (typeof data.followers?.chuchuchama === "number") {
      $("stat-chuchu").textContent = numFmt.format(data.followers.chuchuchama);
    }
    if (typeof data.followers?.youtube === "number") {
      $("stat-yt").textContent = compactFmt.format(data.followers.youtube);
    }

    // Live now banner (Perfil + Portada central)
    const banner = $("live-now-banner");
    const hubBanner = $("hub-live-banner");
    const live = Array.isArray(data.liveNow) ? data.liveNow[0] : null;
    if (live) {
      const chName = live.channel === "chuchuchama" ? "Chuchuchama" : "Suzu";
      const liveUrl = safeUrl(live.url) || data.profile.links.suzu;
      const metaText = `· ${live.game} · ${numFmt.format(live.viewers)} espectadores`;
      if (banner) {
        banner.replaceChildren(
          el("div", { class: "live-banner-info" }, [
            el("span", { class: "live-dot", "aria-hidden": "true" }),
            el("strong", { text: `En vivo ahora en ${chName}` }),
            el("span", { text: metaText }),
          ]),
          el("a", {
            class: "btn btn-primary btn-sm",
            href: liveUrl,
            target: "_blank",
            rel: "noopener noreferrer",
            text: "Ver en Twitch ↗",
          })
        );
        banner.hidden = false;
      }
      if (hubBanner) {
        hubBanner.replaceChildren(
          el("div", { class: "center-live-info" }, [
            el("span", { class: "center-live-head" }, [
              el("span", { class: "live-dot", "aria-hidden": "true" }),
              el("strong", { text: `En vivo ahora en ${chName}` }),
            ]),
            el("span", { class: "center-live-meta", text: metaText, title: metaText }),
          ]),
          el("a", {
            class: "center-live-link",
            href: liveUrl,
            target: "_blank",
            rel: "noopener noreferrer",
            text: "Ver en Twitch ↗",
          })
        );
        hubBanner.hidden = false;
      }
    } else {
      if (banner) banner.hidden = true;
      if (hubBanner) hubBanner.hidden = true;
    }
  }

  // ----- Dynamic Month Dropdown -----
  function buildMonthOptions() {
    const keys = new Set(data.streams.map((s) => s.date.slice(0, 7)));
    if (!keys.size) keys.add(TODAY_ISO.slice(0, 7));
    availableMonths = [...keys]
      .sort((a, b) => b.localeCompare(a))
      .map((k) => {
        const [y, m] = k.split("-").map(Number);
        return { year: y, month: m - 1, key: k };
      });

    for (const select of document.querySelectorAll("[data-month-select]")) {
      select.replaceChildren();
      for (const item of availableMonths) {
        const label = capitalize(monthFmt.format(new Date(Date.UTC(item.year, item.month, 15))));
        select.append(el("option", { value: item.key, text: label }));
      }
    }

    // Default to newest month that has data
    const currentKey = monthKey(state.year, state.month);
    if (!availableMonths.some((m) => m.key === currentKey)) {
      state.year = availableMonths[0].year;
      state.month = availableMonths[0].month;
    }
  }

  function syncMonthControls() {
    const key = monthKey(state.year, state.month);
    const idx = availableMonths.findIndex((m) => m.key === key);
    const prevDisabled = idx < 0 || idx === availableMonths.length - 1;
    const nextDisabled = idx <= 0;
    for (const select of document.querySelectorAll("[data-month-select]")) select.value = key;
    for (const btn of document.querySelectorAll('[data-month-action="prev"]')) btn.disabled = prevDisabled;
    for (const btn of document.querySelectorAll('[data-month-action="next"]')) btn.disabled = nextDisabled;
  }

  // ----- Renderers -----
  function renderAll() {
    syncMonthControls();
    const currentStreams = getStreamsForMonth(state.year, state.month);
    const currIdx = availableMonths.findIndex((m) => m.key === monthKey(state.year, state.month));
    const prevMeta = currIdx >= 0 && currIdx + 1 < availableMonths.length ? availableMonths[currIdx + 1] : null;
    const prevStreams = prevMeta ? getStreamsForMonth(prevMeta.year, prevMeta.month) : [];

    const gameStats = sortGameStats(aggregateByGame(currentStreams));

    renderKPIs(currentStreams, prevStreams, gameStats);
    renderGameFilterOptions(currentStreams);
    renderChart(currentStreams, gameStats);
    renderRanking(gameStats);
    renderInsights(currentStreams, gameStats);
    renderCalendar();
    renderTable(gameStats);
    renderShorts();
    renderVODs();
    renderSchedule();
    renderHubPreviews(currentStreams, gameStats);
  }

  // ----- Live 1-Plano Bento Hub Miniatures -----
  function applyTileAvatars() {
    for (const img of document.querySelectorAll("[data-tile-avatar]")) {
      const key = img.dataset.tileAvatar;
      const src = TILE_AVATARS[key] || "assets/suzu-avatar.png";
      img.src = src;
      img.addEventListener("error", () => {
        if (!img.src.endsWith("assets/suzu-avatar.png")) img.src = "assets/suzu-avatar.png";
      });
    }
  }

  function renderHubPreviews(currentStreams, gameStats) {
    const monthLabel = capitalize(monthFmt.format(new Date(Date.UTC(state.year, state.month, 15))));
    const totals = computeTotals(currentStreams);
    const baseISO = `${state.year}-${String(state.month + 1).padStart(2, "0")}-15`;
    const converted = convertMadridTime(baseISO, data.profile.baseStartHour, state.timeZone);

    // Update top pills on each bento tile
    if ($("tile-pill-calendario")) $("tile-pill-calendario").textContent = `${currentStreams.length} directos`;
    if ($("tile-pill-horario")) $("tile-pill-horario").textContent = converted;
    if ($("tile-pill-shorts")) {
      const vodTotal = getSearchableVods().length;
      $("tile-pill-shorts").textContent = `${vodTotal} VODs`;
    }
    if ($("tile-pill-metricas")) $("tile-pill-metricas").textContent = `${decFmt.format(totals.totalHours)} h`;
    if ($("tile-pill-resumen")) {
      const f = typeof data.followers?.suzu === "number" ? compactFmt.format(data.followers.suzu) : "28,2k";
      $("tile-pill-resumen").textContent = `${f} seg.`;
    }
    if ($("tile-pill-juegos")) $("tile-pill-juegos").textContent = `${gameStats.length} juegos`;

    // 1. Mini Calendario Twitch (real month days + color-coded stream indicators)
    const miniCal = $("mini-calendario");
    if (miniCal) {
      miniCal.replaceChildren();
      const first = new Date(Date.UTC(state.year, state.month, 1));
      const startOffset = (first.getUTCDay() + 6) % 7;
      const daysInMonth = new Date(Date.UTC(state.year, state.month + 1, 0)).getUTCDate();
      const totalCells = Math.min(35, Math.ceil((startOffset + daysInMonth) / 7) * 7);
      const byDate = new Map();
      for (const s of currentStreams) {
        if (!byDate.has(s.date)) byDate.set(s.date, []);
        byDate.get(s.date).push(s);
      }

      const dowRow = el("div", { class: "mini-cal-dow" }, ["L", "M", "X", "J", "V", "S", "D"].map((d) => el("span", { text: d })));
      const grid = el("div", { class: "mini-cal-grid" });
      for (let i = 0; i < totalCells; i++) {
        const dt = new Date(Date.UTC(state.year, state.month, 1 - startOffset + i, 12, 0, 0));
        const y = dt.getUTCFullYear();
        const m = dt.getUTCMonth();
        const d = dt.getUTCDate();
        const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const list = byDate.get(iso) || [];
        const mainCat = list[0]?.category;
        const cls = ["mini-cal-day"];
        if (m !== state.month) cls.push("is-out");
        if (list.length) cls.push("is-live", catClass(mainCat));
        grid.append(
          el("div", { class: cls.join(" ") }, [
            el("span", { class: "mini-cal-num", text: String(d) }),
            list.length ? el("span", { class: "mini-cal-bar" }) : null,
          ])
        );
      }
      miniCal.append(
        el("div", { class: "mini-head" }, [
          el("span", { text: monthLabel }),
          el("span", { class: "mini-sub", text: `${currentStreams.length} directos` }),
        ]),
        dowRow,
        grid
      );
    }

    // 2. Mini Horario Global
    const miniHor = $("mini-horario");
    if (miniHor) {
      miniHor.replaceChildren(
        el("div", { class: "mini-clock-row" }, [
          el("span", { class: "mini-clock-big", text: converted }),
          el("span", { class: "mini-sub", text: "Base 21:00 ES" }),
        ]),
        el("div", { class: "mini-tz-pills" }, [
          el("span", { class: "mini-pill mono", text: `MX ${convertMadridTime(baseISO, data.profile.baseStartHour, "America/Mexico_City")}` }),
          el("span", { class: "mini-pill mono", text: `PE ${convertMadridTime(baseISO, data.profile.baseStartHour, "America/Lima")}` }),
          el("span", { class: "mini-pill mono", text: `AR ${convertMadridTime(baseISO, data.profile.baseStartHour, "America/Argentina/Buenos_Aires")}` }),
        ]),
        el("div", { class: "mini-tz-pills" }, [
          el("span", { class: "mini-pill", text: "Lun–Sáb · Dinámico" }),
          el("span", { class: "mini-pill is-gold", text: "Dom · Reacciones" }),
        ])
      );
    }

    // 3. Mini Shorts & VODs (real YouTube thumbnails!)
    const miniShorts = $("mini-shorts-vods");
    if (miniShorts) {
      miniShorts.replaceChildren();
      const topShorts = (data.shortsTop || []).slice(0, 4);
      const grid = el("div", { class: "mini-shorts-grid" });
      for (const s of topShorts) {
        grid.append(
          el("div", { class: "mini-short-card" }, [
            makeThumbImg(s.thumb, s.fallbackThumb, "", ""),
            el("span", { class: "mini-short-views", text: s.viewsLabel || "" }),
          ])
        );
      }
      miniShorts.append(
        el("div", { class: "mini-head" }, [
          el("span", { text: "Top Shorts · @chuchuchama" }),
          el("span", { class: "mini-sub", text: `${(data.vods || []).length}+ VODs` }),
        ]),
        grid
      );
    }

    // 4. Mini Métricas y juegos
    const miniMet = $("mini-metricas");
    if (miniMet) {
      miniMet.replaceChildren();
      const topGames = gameStats.slice(0, 4);
      const maxH = Math.max(...topGames.map((g) => g.hours), 1);
      const bars = el("div", { class: "mini-bars" });
      topGames.forEach((g, idx) => {
        const fill = el("div", { class: "mini-bar-fill" });
        fill.style.inlineSize = `${Math.max(10, Math.round((g.hours / maxH) * 100))}%`;
        if (idx > 0) fill.style.background = "var(--bar-neutral)";
        bars.append(
          el("div", { class: "mini-bar-row" }, [
            el("span", { class: "mini-bar-name", text: g.game }),
            el("div", { class: "mini-bar-track" }, [fill]),
            el("span", { class: "mini-bar-val", text: `${decFmt.format(g.hours)}h` }),
          ])
        );
      });
      miniMet.append(
        el("div", { class: "mini-kpi-row" }, [
          el("div", { class: "mini-kpi" }, [el("div", { class: "mini-kpi-v", text: `${decFmt.format(totals.totalHours)} h` }), el("div", { class: "mini-kpi-l", text: "Horas mes" })]),
          el("div", { class: "mini-kpi" }, [el("div", { class: "mini-kpi-v", text: String(totals.sessions) }), el("div", { class: "mini-kpi-l", text: "Directos" })]),
          el("div", { class: "mini-kpi" }, [el("div", { class: "mini-kpi-v", text: totals.avgViewers !== null ? numFmt.format(totals.avgViewers) : "—" }), el("div", { class: "mini-kpi-l", text: "Media/h" })]),
        ]),
        bars
      );
    }

    // 5. Mini Perfil y canales
    const miniRes = $("mini-resumen");
    if (miniRes) {
      const suzuCount = typeof data.followers?.suzu === "number" ? numFmt.format(data.followers.suzu) : "28,2k";
      const chuchuCount = typeof data.followers?.chuchuchama === "number" ? numFmt.format(data.followers.chuchuchama) : "2,3k";
      const ytCount = typeof data.followers?.youtube === "number" ? compactFmt.format(data.followers.youtube) : "19,1k";
      miniRes.replaceChildren(
        el("div", { class: "mini-table" }, [
          el("div", { class: "mini-table-row" }, [el("span", { class: "mini-table-name", text: "Suzu (Twitch)" }), el("span", { class: "mini-sub", text: suzuCount })]),
          el("div", { class: "mini-table-row" }, [el("span", { class: "mini-table-name", text: "Chuchuchama" }), el("span", { class: "mini-sub", text: chuchuCount })]),
          el("div", { class: "mini-table-row" }, [el("span", { class: "mini-table-name", text: "Suzu Shorts" }), el("span", { class: "mini-sub", text: ytCount })]),
        ])
      );
    }

    // 6. Mini Desglose por juego
    const miniJue = $("mini-metricas-juegos");
    if (miniJue) {
      const tbl = el("div", { class: "mini-table" });
      for (const g of gameStats.slice(0, 4)) {
        tbl.append(
          el("div", { class: "mini-table-row" }, [
            el("span", { class: "mini-table-left" }, [
              el("span", { class: `cat-dot ${catClass(g.category)}` }),
              el("span", { class: "mini-table-name", text: g.game }),
            ]),
            el("span", { class: "mini-sub", text: `${g.sessions}d · ${decFmt.format(g.hours)}h` }),
          ])
        );
      }
      miniJue.replaceChildren(
        el("div", { class: "mini-head" }, [
          el("span", { text: monthLabel }),
          el("span", { class: "mini-sub", text: `${gameStats.length} juegos` }),
        ]),
        tbl
      );
    }
  }

  function formatDelta(curr, prev) {
    if (prev === null || prev === undefined || prev <= 0) return "Sin base en mes anterior";
    const diff = ((curr - prev) / prev) * 100;
    const sign = diff > 0 ? "+" : "";
    return `${sign}${decFmt.format(diff)}% vs mes anterior`;
  }

  function renderKPIs(curr, prev, gameStats) {
    const t = computeTotals(curr);
    const p = computeTotals(prev);

    $("kpi-hours").textContent = `${decFmt.format(t.totalHours)} h`;
    const hDelta = $("kpi-hours-delta");
    hDelta.textContent = formatDelta(t.totalHours, p.totalHours);
    hDelta.className = "kpi-delta " + (p.totalHours > 0 ? (t.totalHours >= p.totalHours ? "is-up" : "is-down") : "");

    $("kpi-avg").textContent = t.avgViewers !== null ? numFmt.format(t.avgViewers) : "—";
    const aDelta = $("kpi-avg-delta");
    aDelta.textContent = t.avgViewers !== null ? formatDelta(t.avgViewers, p.avgViewers) : "Se calcula al pollear directos en vivo";
    aDelta.className = "kpi-delta " + (t.avgViewers !== null && p.avgViewers ? (t.avgViewers >= p.avgViewers ? "is-up" : "is-down") : "");

    const leader = gameStats[0];
    $("kpi-top-game").textContent = leader ? leader.game : "Sin datos";
    $("kpi-top-game-meta").textContent = leader
      ? leader.avgPerHour !== null
        ? `${numFmt.format(leader.avgPerHour)} media/h · ${decFmt.format(leader.hours)} h`
        : `${decFmt.format(leader.hours)} h jugadas`
      : "—";

    $("kpi-sessions").textContent = `${t.sessions} directos`;
    const avgLen = t.sessions ? decFmt.format(t.totalHours / t.sessions) : "0";
    $("kpi-peak-meta").textContent = t.peak !== null
      ? `Pico ${numFmt.format(t.peak)} · ${avgLen} h/directo`
      : `${avgLen} h/directo de media`;
  }

  function renderGameFilterOptions(streams) {
    const select = $("game-filter-select");
    const games = [...new Set(streams.map((s) => s.game))].sort((a, b) => collator.compare(a, b));
    if (state.gameFilter !== "all" && !games.includes(state.gameFilter)) {
      state.gameFilter = "all";
    }
    select.replaceChildren(el("option", { value: "all", text: "Todos los juegos" }));
    for (const g of games) {
      select.append(el("option", { value: g, text: g, selected: g === state.gameFilter }));
    }
  }

  function renderChart(streams, gameStats) {
    const stage = $("chart-stage");
    const caption = $("chart-caption");
    const tag = $("chart-summary-tag");
    stage.replaceChildren();

    if (!streams.length) {
      stage.append(el("div", { class: "chart-empty", text: "No hay directos registrados con este filtro." }));
      caption.textContent = "Cambia de mes o de canal para ver la gráfica.";
      return;
    }

    if (state.chartMode === "games") {
      const useViewers = shouldRankByViewers(gameStats);
      const metricKey = useViewers ? "avgPerHour" : "hours";
      tag.textContent = useViewers ? "Espectadores / hora" : "Horas jugadas";

      const rows = (useViewers ? gameStats.filter((g) => g.avgPerHour !== null) : gameStats).slice(0, 7);
      const maxVal = Math.max(...rows.map((r) => r[metricKey]), 1);
      const svgW = 680;
      const barH = 26;
      const gap = 14;
      const padLeft = 196;
      const padRight = 92;
      const padTop = 18;
      const svgH = padTop + rows.length * (barH + gap) + 18;
      const plotW = svgW - padLeft - padRight;

      const svg = svgEl("svg", {
        viewBox: `0 0 ${svgW} ${svgH}`,
        role: "img",
        "aria-label": useViewers
          ? "Gráfica de media de espectadores por hora según juego"
          : "Gráfica de horas transmitidas según juego",
      });

      for (let step = 0; step <= 4; step++) {
        const val = useViewers ? Math.round((maxVal * step) / 4) : (maxVal * step) / 4;
        const x = padLeft + (plotW * step) / 4;
        svg.append(
          svgEl("line", {
            x1: x,
            y1: padTop - 6,
            x2: x,
            y2: svgH - 22,
            stroke: "var(--line)",
            "stroke-dasharray": step === 0 ? "none" : "3 3",
          }),
          svgEl("text", {
            x,
            y: svgH - 6,
            "text-anchor": "middle",
            fill: "var(--ink-muted)",
            "font-size": 11,
            "font-family": "var(--font-mono)",
          }, [document.createTextNode(useViewers ? numFmt.format(val) : `${decFmt.format(val)}h`)])
        );
      }

      rows.forEach((r, i) => {
        const y = padTop + i * (barH + gap);
        const val = r[metricKey];
        const w = Math.max(6, (val / maxVal) * plotW);
        const shortName = r.game.length > 26 ? r.game.slice(0, 25) + "…" : r.game;
        const fill = i === 0 ? "var(--accent)" : "var(--bar-neutral)";
        const label = useViewers
          ? numFmt.format(val)
          : r.avgPerHour !== null
            ? `${decFmt.format(val)} h · ${numFmt.format(r.avgPerHour)}/h`
            : `${decFmt.format(val)} h`;

        svg.append(
          svgEl("text", {
            x: padLeft - 12,
            y: y + barH / 2 + 4,
            "text-anchor": "end",
            fill: i === 0 ? "var(--ink-primary)" : "var(--ink-secondary)",
            "font-size": 12.5,
            "font-weight": i === 0 ? 600 : 400,
          }, [document.createTextNode(shortName)]),
          svgEl("rect", { x: padLeft, y, width: w, height: barH, rx: 6, fill }, [
            svgEl("title", {}, [document.createTextNode(`${r.game}: ${label}`)]),
          ]),
          svgEl("text", {
            x: padLeft + w + 8,
            y: y + barH / 2 + 4,
            fill: i === 0 ? "var(--accent-text)" : "var(--ink-secondary)",
            "font-size": 12,
            "font-family": "var(--font-mono)",
            "font-weight": i === 0 ? 500 : 400,
          }, [document.createTextNode(label)])
        );
      });

      stage.append(svg);
      const leader = rows[0];
      const liveSamples = gameStats.filter((g) => g.avgPerHour !== null);
      caption.textContent = useViewers
        ? `${leader.game} lidera el mes con ${numFmt.format(leader.avgPerHour)} espectadores/hora de media en ${decFmt.format(leader.hours)} h.`
        : liveSamples.length
          ? `${leader.game} acumula más tiempo este mes (${decFmt.format(leader.hours)} h). Con media en vivo: ${liveSamples.map((g) => `${g.game} (${numFmt.format(g.avgPerHour)}/h)`).join(", ")}.`
          : `${leader.game} acumula más tiempo este mes (${decFmt.format(leader.hours)} h). La media por hora se irá completando con cada directo en vivo.`;
      return;
    }

    if (state.chartMode === "weeks") {
      tag.textContent = "Horas emitidas";
      const buckets = [
        { label: "Sem 1 (1–7)", hours: 0, wv: 0, vh: 0 },
        { label: "Sem 2 (8–14)", hours: 0, wv: 0, vh: 0 },
        { label: "Sem 3 (15–21)", hours: 0, wv: 0, vh: 0 },
        { label: "Sem 4 (22–28)", hours: 0, wv: 0, vh: 0 },
        { label: "Sem 5 (29–31)", hours: 0, wv: 0, vh: 0 },
      ];
      for (const s of streams) {
        const day = Number(s.date.slice(8, 10));
        const idx = Math.min(4, Math.floor((day - 1) / 7));
        const hrs = Number(s.hours) || 0;
        buckets[idx].hours += hrs;
        if (hasViewerData(s)) {
          buckets[idx].wv += s.avgViewers * hrs;
          buckets[idx].vh += hrs;
        }
      }
      renderVerticalBars(
        stage,
        buckets.filter((b, i) => i < 4 || b.hours > 0),
        (b) => b.hours,
        (b) => `${decFmt.format(b.hours)} h`,
        (b) => `${b.label}: ${decFmt.format(b.hours)} h${b.vh ? ` · media ${numFmt.format(Math.round(b.wv / b.vh))}` : ""}`,
        "Gráfica de horas transmitidas por semana del mes"
      );
      const maxWeek = buckets.reduce((a, b) => (b.hours > a.hours ? b : a), buckets[0]);
      caption.textContent = `Mayor volumen en ${maxWeek.label} con ${decFmt.format(maxWeek.hours)} h emitidas.`;
      return;
    }

    tag.textContent = "Por hora inicio";
    const bySlot = new Map();
    for (const s of streams) {
      const slot = `${(s.startTime || "21:00").slice(0, 2)}:00`;
      if (!bySlot.has(slot)) bySlot.set(slot, { label: slot, hours: 0, wv: 0, vh: 0, count: 0 });
      const b = bySlot.get(slot);
      const hrs = Number(s.hours) || 0;
      b.hours += hrs;
      b.count += 1;
      if (hasViewerData(s)) {
        b.wv += s.avgViewers * hrs;
        b.vh += hrs;
      }
    }
    const items = [...bySlot.values()]
      .sort((a, b) => collator.compare(a.label, b.label))
      .map((b) => ({ ...b, avg: b.vh > 0 ? Math.round(b.wv / b.vh) : null }));
    const useViewers = items.some((b) => b.avg !== null);

    renderVerticalBars(
      stage,
      items,
      (b) => (useViewers ? b.avg ?? 0 : b.count),
      (b) => (useViewers ? (b.avg !== null ? numFmt.format(b.avg) : "—") : `${b.count} dir.`),
      (b) => `Inicio ${b.label} Madrid: ${b.count} directos${b.avg !== null ? ` · ${numFmt.format(b.avg)} media` : ""}`,
      "Actividad según hora de inicio en Europe/Madrid"
    );
    const best = items.reduce((a, b) => ((useViewers ? (b.avg ?? 0) : b.count) > (useViewers ? (a.avg ?? 0) : a.count) ? b : a), items[0]);
    caption.textContent = useViewers
      ? `La franja ${best.label} (Madrid) obtiene la mayor media con ${numFmt.format(best.avg ?? 0)} espectadores.`
      : `La franja más habitual de inicio es ${best.label} (Madrid) con ${best.count} directos.`;
  }

  function renderVerticalBars(stage, items, getValue, formatLabel, formatTip, ariaLabel) {
    const svgW = 680;
    const svgH = 264;
    const padL = 48;
    const padR = 20;
    const padT = 26;
    const padB = 38;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const maxVal = Math.max(...items.map(getValue), 1);
    const bestVal = Math.max(...items.map(getValue));

    const svg = svgEl("svg", { viewBox: `0 0 ${svgW} ${svgH}`, role: "img", "aria-label": ariaLabel });

    for (let step = 0; step <= 3; step++) {
      const val = (maxVal * step) / 3;
      const y = padT + plotH - (plotH * step) / 3;
      svg.append(
        svgEl("line", { x1: padL, y1: y, x2: svgW - padR, y2: y, stroke: "var(--line)", "stroke-dasharray": step === 0 ? "none" : "3 3" }),
        svgEl("text", { x: padL - 8, y: y + 4, "text-anchor": "end", fill: "var(--ink-muted)", "font-size": 11, "font-family": "var(--font-mono)" }, [
          document.createTextNode(decFmt.format(Math.round(val))),
        ])
      );
    }

    const slotW = plotW / Math.max(items.length, 1);
    const barW = Math.min(64, slotW * 0.54);

    items.forEach((item, i) => {
      const val = getValue(item);
      const h = Math.max(4, (val / maxVal) * plotH);
      const x = padL + i * slotW + (slotW - barW) / 2;
      const y = padT + plotH - h;
      const isTop = val === bestVal && val > 0;

      svg.append(
        svgEl("rect", { x, y, width: barW, height: h, rx: 7, fill: isTop ? "var(--accent)" : "var(--bar-neutral)" }, [
          svgEl("title", {}, [document.createTextNode(formatTip(item))]),
        ]),
        svgEl("text", { x: x + barW / 2, y: y - 7, "text-anchor": "middle", fill: isTop ? "var(--accent-text)" : "var(--ink-secondary)", "font-size": 11.5, "font-family": "var(--font-mono)", "font-weight": isTop ? 500 : 400 }, [
          document.createTextNode(formatLabel(item)),
        ]),
        svgEl("text", { x: x + barW / 2, y: svgH - 12, "text-anchor": "middle", fill: "var(--ink-secondary)", "font-size": 12 }, [
          document.createTextNode(item.label),
        ])
      );
    });

    stage.append(svg);
  }

  function renderRanking(gameStats) {
    const list = $("game-ranking-list");
    list.replaceChildren();
    const totalHours = gameStats.reduce((s, r) => s + r.hours, 0);
    $("ranking-total-hours").textContent = `${decFmt.format(totalHours)} h`;

    if (!gameStats.length) {
      list.append(el("li", { class: "muted-meta", text: "Sin juegos en este mes." }));
      return;
    }

    const useViewers = shouldRankByViewers(gameStats);
    const maxVal = Math.max(...gameStats.map((g) => (useViewers ? g.avgPerHour ?? 0 : g.hours)), 1);

    gameStats.slice(0, 6).forEach((g, idx) => {
      const val = useViewers ? g.avgPerHour ?? 0 : g.hours;
      const pct = Math.max(8, Math.round((val / maxVal) * 100));
      const fill = el("div", { class: "ranking-fill" });
      fill.style.inlineSize = `${pct}%`;

      list.append(
        el("li", { class: `ranking-item${idx === 0 ? " is-leader" : ""}` }, [
          el("div", { class: "ranking-row" }, [
            el("span", { class: "ranking-name" }, [
              el("span", { class: `cat-dot ${catClass(g.category)}`, "aria-hidden": "true" }),
              el("span", { class: "ranking-name-text", text: g.game }),
            ]),
            el("span", {
              class: "ranking-metrics",
              text: g.avgPerHour !== null
                ? `${numFmt.format(g.avgPerHour)}/h · ${decFmt.format(g.hours)}h`
                : `${decFmt.format(g.hours)}h`,
            }),
          ]),
          el("div", { class: "ranking-track", "aria-hidden": "true" }, [fill]),
        ])
      );
    });
  }

  function renderInsights(streams, gameStats) {
    const grid = $("insights-grid");
    grid.replaceChildren();
    if (!streams.length) return;

    const dayMap = new Map();
    for (const s of streams) {
      const dName = capitalize(weekdayLongFmt.format(parseISODate(s.date)));
      if (!dayMap.has(dName)) dayMap.set(dName, { day: dName, wv: 0, vh: 0, h: 0, n: 0 });
      const entry = dayMap.get(dName);
      if (hasViewerData(s)) {
        entry.wv += s.avgViewers * s.hours;
        entry.vh += s.hours;
      }
      entry.h += s.hours;
      entry.n += 1;
    }
    const useViewers = [...dayMap.values()].some((d) => d.vh > 0);
    const bestDay = [...dayMap.values()]
      .map((d) => ({ ...d, avg: d.vh ? Math.round(d.wv / d.vh) : null }))
      .sort((a, b) => (useViewers ? (b.avg ?? 0) - (a.avg ?? 0) : b.h - a.h))[0];

    const chatStats = gameStats.filter((g) => g.avgChat !== null).sort((a, b) => b.avgChat - a.avgChat);
    const totalH = streams.reduce((s, r) => s + r.hours, 0);
    const regularStats = gameStats.filter((g) => g.category !== "special");
    const star = regularStats[0] ?? gameStats[0];

    const cards = [
      {
        kicker: "Mejor día de emisión",
        title: useViewers && bestDay.avg !== null ? `${bestDay.day} · ${numFmt.format(bestDay.avg)} media` : `${bestDay.day} · ${decFmt.format(bestDay.h)} h`,
        desc: `Calculado en ${bestDay.n} directo${bestDay.n === 1 ? "" : "s"} (${decFmt.format(bestDay.h)} h acumuladas).`,
      },
      chatStats.length
        ? {
            kicker: "Mayor energía en el chat",
            title: chatStats[0].game,
            desc: `${numFmt.format(chatStats[0].avgChat)} mensajes/min de media: ideal para sacar clips y Shorts.`,
          }
        : {
            kicker: "Frecuencia mensual",
            title: `${streams.length} directos registrados`,
            desc: `Duración media de ${decFmt.format(totalH / streams.length)} h por emisión.`,
          },
      {
        kicker: regularStats.length && star !== gameStats[0] ? "Juego regular líder" : "Más tiempo dedicado",
        title: star.game,
        desc: star.avgPerHour !== null
          ? `Concentra ${numFmt.format(star.avgPerHour)}/h usando el ${Math.round((star.hours / totalH) * 100)}% del tiempo mensual.`
          : `Representa el ${Math.round((star.hours / totalH) * 100)}% de las horas del mes (${decFmt.format(star.hours)} h).`,
      },
    ];

    for (const c of cards) {
      grid.append(
        el("article", { class: "insight-card" }, [
          el("p", { class: "insight-kicker", text: c.kicker }),
          el("p", { class: "insight-title", text: c.title }),
          el("p", { class: "insight-desc", text: c.desc }),
        ])
      );
    }
  }

  function renderCalendar() {
    const legend = $("calendar-legend");
    legend.replaceChildren();
    for (const [key, meta] of Object.entries(data.categories)) {
      legend.append(
        el("span", { class: `legend-item cat-${key}` }, [
          el("span", { class: "cat-dot", "aria-hidden": "true" }),
          el("span", { text: meta.label }),
        ])
      );
    }

    const grid = $("calendar-grid");
    grid.replaceChildren();

    const first = new Date(Date.UTC(state.year, state.month, 1));
    const startOffset = (first.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(state.year, state.month + 1, 0)).getUTCDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const monthStreams = getStreamsForMonth(state.year, state.month);
    const byDate = new Map();
    for (const s of monthStreams) {
      if (!byDate.has(s.date)) byDate.set(s.date, []);
      byDate.get(s.date).push(s);
    }

    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(Date.UTC(state.year, state.month, 1 - startOffset + i, 12, 0, 0));
      const y = cellDate.getUTCFullYear();
      const m = cellDate.getUTCMonth();
      const d = cellDate.getUTCDate();
      const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const isOutside = m !== state.month;
      const isToday = iso === TODAY_ISO;
      const isBirthday = m + 1 === data.profile.birthday.month && d === data.profile.birthday.day;

      const dayStreams = byDate.get(iso) ?? [];
      const dayHours = dayStreams.reduce((sum, s) => sum + (Number(s.hours) || 0), 0);
      const matchesFilter =
        state.gameFilter === "all" || dayStreams.some((s) => s.game === state.gameFilter);

      const classes = ["cal-day"];
      if (isOutside) classes.push("is-outside");
      if (isToday) classes.push("is-today");
      if (isBirthday) classes.push("is-birthday");
      if (state.gameFilter !== "all" && !matchesFilter) classes.push("is-dimmed");

      const headRight = isBirthday
        ? el("span", { class: "cal-special-note", text: "Cumple Suzu" })
        : dayHours > 0
          ? el("span", { class: "cal-day-total", text: `${decFmt.format(dayHours)}h` })
          : null;

      const chips = el("div", { class: "cal-chips" });
      for (const s of dayStreams) {
        const meta = hasViewerData(s)
          ? (s.channel === "chuchuchama"
              ? `${decFmt.format(s.hours)}h · ${numFmt.format(s.avgViewers)} · alt`
              : `${decFmt.format(s.hours)}h · ${numFmt.format(s.avgViewers)}/h`)
          : (s.channel === "chuchuchama"
              ? `${decFmt.format(s.hours)}h · alt`
              : `${decFmt.format(s.hours)}h · Twitch`);

        chips.append(
          el("div", { class: `cal-chip ${catClass(s.category)}` }, [
            el("span", { class: "cal-chip-game", text: s.game }),
            el("span", { class: "cal-chip-meta", text: meta }),
          ])
        );
      }

      const summaryLabel = dayStreams.length
        ? `${d} de ${monthFmt.format(cellDate)}: ${dayStreams.map((s) => `${s.game}, ${s.hours} horas en Twitch`).join("; ")}`
        : `${d} de ${monthFmt.format(cellDate)}: sin directo en Twitch`;

      const btn = el(
        "button",
        { type: "button", class: classes.join(" "), "aria-label": summaryLabel, dataset: { date: iso } },
        [
          el("div", { class: "cal-day-head" }, [
            el("span", { class: "cal-num", text: String(d) }),
            headRight,
          ]),
          dayStreams.length ? chips : isOutside ? null : el("span", { class: "cal-rest", text: isToday ? "Hoy" : "Sin directo" }),
        ]
      );
      btn.addEventListener("click", () => openDayDialog(iso));
      grid.append(btn);
    }
  }

  function renderTable(gameStats) {
    const tbody = $("games-table-body");
    tbody.replaceChildren();
    $("table-count-label").textContent = `${gameStats.length} juego${gameStats.length === 1 ? "" : "s"}`;

    if (!gameStats.length) {
      tbody.append(el("tr", {}, [el("td", { colspan: 7, text: "Sin registros en este mes con el filtro actual." })]));
      return;
    }

    for (const r of gameStats) {
      const dateNumeric = Number(r.lastDate.replaceAll("-", ""));
      tbody.append(
        el("tr", {}, [
          el("th", { scope: "row", dataset: { value: r.game } }, [
            el("span", { class: "game-cell" }, [
              el("span", { class: `cat-dot ${catClass(r.category)}`, "aria-hidden": "true" }),
              el("span", { text: r.game }),
            ]),
          ]),
          el("td", { class: "num mono", dataset: { value: String(r.sessions), label: "Directos" }, text: numFmt.format(r.sessions) }),
          el("td", { class: "num mono", dataset: { value: String(r.hours), label: "Horas" }, text: `${decFmt.format(r.hours)} h` }),
          el("td", { class: "num mono", dataset: { value: String(r.avgPerHour ?? -1), label: "Media / h" }, text: r.avgPerHour !== null ? numFmt.format(r.avgPerHour) : "—" }),
          el("td", { class: "num mono", dataset: { value: String(r.peak || -1), label: "Pico" }, text: r.peak > 0 ? numFmt.format(r.peak) : "—" }),
          el("td", { class: "num mono", dataset: { value: String(r.avgChat ?? -1), label: "Chat / min" }, text: r.avgChat !== null ? numFmt.format(r.avgChat) : "—" }),
          el("td", { class: "num mono", dataset: { value: String(dateNumeric), label: "Último directo" }, text: shortDateFmt.format(parseISODate(r.lastDate)) }),
        ])
      );
    }

    const headers = $("games-table").tHead.rows[0].cells;
    for (let i = 0; i < headers.length; i++) headers[i].removeAttribute("aria-sort");
    headers[shouldRankByViewers(gameStats) ? 3 : 2].setAttribute("aria-sort", "descending");
  }

  function makeThumbImg(src, fallback, alt, className) {
    const img = el("img", {
      class: className,
      src: safeUrl(src),
      alt,
      loading: "lazy",
      decoding: "async",
      referrerpolicy: "no-referrer",
    });
    if (fallback) {
      img.addEventListener("error", () => {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = "1";
        img.src = safeUrl(fallback);
      }, { once: true });
    }
    return img;
  }

  function buildShortCard(item) {
    const link = safeUrl(item.url) || data.profile.links.shorts;
    const playIcon = svgEl("svg", { width: 15, height: 15, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true" }, [
      svgEl("path", { d: "M8 5.5v13l10-6.5z" }),
    ]);

    return el("a", {
      class: "short-card",
      href: link,
      target: "_blank",
      rel: "noopener noreferrer",
      "aria-label": `Ver Short: ${item.title} (${item.viewsLabel})`,
    }, [
      el("div", { class: "short-thumb-wrap" }, [
        makeThumbImg(item.thumb, item.fallbackThumb, `Miniatura del Short ${item.title}`, "short-thumb"),
        el("span", { class: "thumb-play-badge", "aria-hidden": "true" }, [playIcon]),
      ]),
      el("div", { class: "short-body" }, [
        el("h3", { class: "short-title", text: item.title }),
        el("div", { class: "short-meta" }, [
          el("span", { text: item.viewsLabel }),
          el("span", { text: "Short ↗" }),
        ]),
      ]),
    ]);
  }

  function renderShorts() {
    $("shorts-top-grid").replaceChildren(...data.shortsTop.map(buildShortCard));
    $("shorts-recent-grid").replaceChildren(...data.shortsRecent.map(buildShortCard));
  }

  function renderVODs() {
    const grid = $("vods-grid");
    grid.replaceChildren();
    for (const v of data.vods) {
      const url = safeUrl(v.url) || data.profile.links.vods;
      const dateText = v.publishedLabel || (v.publishedAt ? shortDateFmt.format(parseISODate(v.publishedAt)) : "");
      grid.append(
        el("a", {
          class: "vod-card",
          href: url,
          target: "_blank",
          rel: "noopener noreferrer",
          "aria-label": `Ver VOD: ${v.title} (${v.duration})`,
        }, [
          el("div", { class: "vod-thumb-wrap" }, [
            makeThumbImg(v.thumb, v.fallbackThumb, `Miniatura del VOD ${v.title}`, "vod-thumb"),
            el("span", { class: "vod-duration", text: v.duration }),
          ]),
          el("div", { class: "vod-body" }, [
            el("h4", { class: "vod-title", text: v.title }),
            el("div", { class: "vod-meta" }, [
              el("span", { class: "vod-game" }, [
                el("span", { class: `cat-dot ${catClass(v.category)}`, "aria-hidden": "true" }),
                el("span", { text: v.game }),
              ]),
              el("span", { class: "vod-stats", text: `${numFmt.format(v.views)} · ${dateText}` }),
            ]),
          ]),
        ])
      );
    }
  }

  function renderSchedule() {
    $("timezone-select").value = state.timeZone;
    const baseISO = `${state.year}-${String(state.month + 1).padStart(2, "0")}-15`;
    const converted = convertMadridTime(baseISO, data.profile.baseStartHour, state.timeZone);
    $("converted-time").textContent = converted;
    $("converted-tz-note").textContent = `Equivale a ${data.profile.baseStartHour} Europe/Madrid (${state.timeZone})`;

    const regions = [
      { label: "México / Guatemala", tz: "America/Mexico_City" },
      { label: "Perú / Colombia / EC", tz: "America/Lima" },
      { label: "Bolivia / Venezuela", tz: "America/Caracas" },
      { label: "Chile", tz: "America/Santiago" },
      { label: "Argentina", tz: "America/Argentina/Buenos_Aires" },
      { label: "España", tz: "Europe/Madrid" },
    ];
    $("schedule-regions").replaceChildren(
      ...regions.map((r) =>
        el("div", { class: "region-item" }, [
          el("dt", { text: r.label }),
          el("dd", { text: convertMadridTime(baseISO, data.profile.baseStartHour, r.tz) }),
        ])
      )
    );

    // Build dynamic weekday stats from all recorded Twitch streams (Sunday fixed to "Reacciones")
    const dayOrder = [1, 2, 3, 4, 5, 6, 0];
    const dayNames = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const buckets = Array.from({ length: 7 }, (_, idx) => ({
      dow: idx,
      day: dayNames[idx],
      count: 0,
      hours: 0,
      mins: [],
      games: new Map(),
    }));

    for (const s of data.streams) {
      if (!s.date) continue;
      const dow = parseISODate(s.date).getUTCDay();
      const b = buckets[dow];
      b.count += 1;
      b.hours += Number(s.hours) || 0;
      const [h, m] = (s.startTime || data.profile.baseStartHour).split(":").map(Number);
      const adj = (h < 6 ? h + 24 : h) * 60 + (m || 0);
      b.mins.push(adj);
      if (s.game) {
        b.games.set(s.game, (b.games.get(s.game) || 0) + 1);
      }
    }

    const formatMedianMadrid = (mins) => {
      if (!mins.length) return data.profile.baseStartHour;
      const sorted = [...mins].sort((a, b) => a - b);
      const med = sorted[Math.floor(sorted.length / 2)];
      const hh = String(Math.floor(med / 60) % 24).padStart(2, "0");
      const mm = String(med % 60).padStart(2, "0");
      return `${hh}:${mm}`;
    };

    const getTopGameLabel = (gamesMap) => {
      const entries = [...gamesMap.entries()].sort((a, b) => b[1] - a[1]);
      const real = entries.find(([name]) => name !== "Sin categoría");
      return (real || entries[0])?.[0] || "";
    };

    $("weekly-slots").replaceChildren(
      ...dayOrder.map((dow) => {
        const b = buckets[dow];
        const isSunday = dow === 0;
        const medMadrid = formatMedianMadrid(b.mins);
        const hourText = b.count > 0 || isSunday
          ? convertMadridTime(baseISO, medMadrid, state.timeZone)
          : "Variable";

        const topicText = isSunday
          ? "Reacciones"
          : b.count > 0
            ? `${b.count} directo${b.count === 1 ? "" : "s"}`
            : "Variable";

        const metaText = isSunday
          ? (b.count > 0 ? `${b.count} dir. · ${decFmt.format(b.hours)}h` : "Habitual")
          : (b.count > 0 ? `${decFmt.format(b.hours)} h totales` : "Sin registros");

        const topGame = getTopGameLabel(b.games);
        const tooltip = b.count > 0
          ? `${b.day}: ${b.count} directo${b.count === 1 ? "" : "s"} (${decFmt.format(b.hours)} h totales, media ${decFmt.format(b.hours / b.count)} h) · Inicio habitual: ${hourText}${topGame ? ` · Más frecuente: ${topGame}` : ""}`
          : `${b.day}: sin directos registrados`;

        const classes = ["slot-card"];
        if (b.count > 0 || isSunday) classes.push("is-live-day");
        if (isSunday) classes.push("is-sunday");

        return el("li", { class: classes.join(" "), title: tooltip }, [
          el("span", { class: "slot-day", text: b.day }),
          el("span", { class: "slot-hour", text: hourText }),
          el("span", { class: "slot-topic", text: topicText }),
          el("span", { class: "slot-meta mono", text: metaText }),
        ]);
      })
    );
  }

  // ----- Day Dialog -----
  function openDayDialog(iso) {
    const dt = parseISODate(iso);
    $("day-dialog-weekday").textContent = capitalize(weekdayLongFmt.format(dt));
    $("day-dialog-title").textContent = `${dt.getUTCDate()} de ${monthFmt.format(dt)}`;

    const body = $("day-dialog-body");
    body.replaceChildren();
    const sessions = data.streams.filter((s) => s.date === iso);

    const isBday = dt.getUTCMonth() + 1 === data.profile.birthday.month && dt.getUTCDate() === data.profile.birthday.day;
    if (isBday) {
      body.append(el("p", { class: "insight-card", text: "Cumpleaños de Suzu (10 de diciembre)." }));
    }

    if (!sessions.length) {
      body.append(el("p", { class: "body-muted", text: "No hubo directo en Twitch este día." }));
    } else {
      for (const s of sessions) {
        const localStart = convertMadridTime(s.date, s.startTime, state.timeZone);
        const channelLabel = s.channel === "chuchuchama" ? "Chuchuchama" : "Suzu";
        const channelBase = s.channel === "chuchuchama" ? data.profile.links.chuchuchama : data.profile.links.suzu;
        const streamUrl = safeUrl(s.twitchUrl) || channelBase;
        const hasSpecificVideo = /twitch\.tv\/videos\/\d+/.test(streamUrl);

        const extIcon = svgEl("svg", { class: "icon icon-sm", viewBox: "0 0 24 24", "aria-hidden": "true" }, [
          svgEl("path", { d: "M7 17 17 7M9 7h8v8" }),
        ]);

        const goBtn = el("a", {
          class: "btn btn-primary btn-sm",
          href: streamUrl,
          target: "_blank",
          rel: "noopener noreferrer",
        }, [el("span", { text: hasSpecificVideo ? "Ir al directo" : `Ir a ${channelLabel} en Twitch` }), extIcon]);

        const pastBtn = !hasSpecificVideo
          ? el("a", {
              class: "btn btn-quiet",
              href: `${channelBase.replace(/\/$/, "")}/videos`,
              target: "_blank",
              rel: "noopener noreferrer",
            }, [el("span", { text: "Directos pasados" })])
          : null;

        const thirdMetric = hasViewerData(s)
          ? el("div", { class: "session-metric" }, [el("dt", { text: "Media / h" }), el("dd", { text: numFmt.format(s.avgViewers) })])
          : el("div", { class: "session-metric" }, [el("dt", { text: "VOD vistas" }), el("dd", { text: typeof s.vodViews === "number" ? numFmt.format(s.vodViews) : "—" })]);

        const fourthMetric = typeof s.peakViewers === "number" && s.peakViewers > 0
          ? el("div", { class: "session-metric" }, [el("dt", { text: "Pico" }), el("dd", { text: numFmt.format(s.peakViewers) })])
          : el("div", { class: "session-metric" }, [el("dt", { text: "Canal" }), el("dd", { text: channelLabel })]);

        const boxArtUrl = getCategoryBoxArt(s.game);
        const makeFallbackTile = () => {
          const catMeta = data.categories[s.category] || { label: "Twitch" };
          return el("div", { class: "session-boxart-fallback", "aria-hidden": "true" }, [
            el("span", { class: "cat-dot" }),
            el("span", { class: "session-boxart-label", text: catMeta.label.split("/")[0].trim() }),
          ]);
        };

        const boxArtWrap = el("div", { class: "session-boxart" });
        if (boxArtUrl) {
          const coverImg = el("img", {
            src: boxArtUrl,
            alt: `Portada de ${s.game} en Twitch`,
            loading: "lazy",
            decoding: "async",
            referrerpolicy: "no-referrer",
            width: 76,
            height: 101,
          });
          coverImg.addEventListener("error", () => {
            boxArtWrap.replaceChildren(makeFallbackTile());
          });
          boxArtWrap.append(coverImg);
        } else {
          boxArtWrap.append(makeFallbackTile());
        }

        body.append(
          el("article", { class: `session-detail-card ${catClass(s.category)}` }, [
            el("div", { class: "session-detail-layout" }, [
              el("div", { class: "session-detail-main" }, [
                el("div", { class: "session-detail-head" }, [
                  el("div", {}, [
                    el("p", { class: "session-detail-game", text: s.game }),
                    el("p", { class: "session-detail-title", text: s.title || "Directo en Twitch" }),
                  ]),
                ]),
                el("dl", { class: "session-metrics-row" }, [
                  el("div", { class: "session-metric" }, [el("dt", { text: "Inicio local" }), el("dd", { text: localStart })]),
                  el("div", { class: "session-metric" }, [el("dt", { text: "Duración" }), el("dd", { text: `${decFmt.format(s.hours)} h` })]),
                  thirdMetric,
                  fourthMetric,
                ]),
                el("div", { class: "session-detail-actions" }, [goBtn, pastBtn]),
              ]),
              el("div", { class: "session-detail-aside" }, [
                el("span", { class: "channel-tag", text: channelLabel }),
                boxArtWrap,
              ]),
            ]),
            !s.isReal
              ? el("p", { class: "muted-meta", text: "Nota: sin API de Twitch conectada, el enlace abre el canal oficial y la fecha es de muestra." })
              : null,
          ])
        );
      }
    }

    $("day-dialog").showModal();
  }

  // ----- Sortable Table -----
  function sortTableBy(button) {
    const table = $("games-table");
    const tbody = table.tBodies[0];
    const th = button.closest("th");
    const dir = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
    const factor = dir === "ascending" ? 1 : -1;
    const type = th.dataset.type;
    const idx = th.cellIndex;

    for (const header of table.tHead.rows[0].cells) header.removeAttribute("aria-sort");
    th.setAttribute("aria-sort", dir);

    const rows = [...tbody.rows];
    if (rows.length <= 1 && rows[0]?.cells.length === 1) return;

    const getVal = (row) => row.cells[idx].dataset.value ?? row.cells[idx].textContent.trim();
    rows.sort((a, b) =>
      factor * (type === "number" ? Number(getVal(a)) - Number(getVal(b)) : collator.compare(getVal(a), getVal(b)))
    );

    const reorder = () => {
      for (const row of rows) {
        if (typeof tbody.moveBefore === "function") tbody.moveBefore(row, null);
        else tbody.appendChild(row);
      }
    };

    if (typeof table.startViewTransition === "function") table.startViewTransition(reorder);
    else reorder();

    $("sort-status").textContent = `Ordenado por ${button.textContent.trim()}, ${dir === "ascending" ? "ascendente" : "descendente"}, ${rows.length} filas`;
  }

  // ----- Theme (Light by default; user can opt into Dark via button) -----
  function isDarkActive() {
    return document.documentElement.dataset.theme === "dark";
  }

  function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = resolved;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = resolved;
    syncThemeUI();
  }

  function syncThemeUI() {
    const label = $("theme-label");
    if (label) label.textContent = isDarkActive() ? "Claro" : "Noche";
  }

  function toggleTheme() {
    const next = isDarkActive() ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
  }

  window.addEventListener("storage", (e) => {
    if (e.key === THEME_KEY) applyTheme(e.newValue === "dark" ? "dark" : "light");
  });

  // ----- Tabs -----
  function wireChartTabs() {
    const tabs = [...document.querySelectorAll("[data-chart-mode]")];
    const activate = (selected) => {
      for (const tab of tabs) {
        const isSel = tab === selected;
        tab.setAttribute("aria-selected", String(isSel));
        tab.toggleAttribute("focusgroupstart", isSel);
      }
      state.chartMode = selected.dataset.chartMode;
      const streams = getStreamsForMonth(state.year, state.month);
      const stats = sortGameStats(aggregateByGame(streams));
      renderChart(streams, stats);
    };
    tabs.forEach((tab) => tab.addEventListener("click", () => activate(tab)));
    wireTabKeyboard(tabs, activate);
  }

  function wireShortsTabs() {
    const tabs = [$("shorts-tab-top"), $("shorts-tab-recent")];
    const panels = [$("shorts-panel-top"), $("shorts-panel-recent")];
    const note = $("shorts-scope-note");

    const activate = (selected) => {
      tabs.forEach((tab, i) => {
        const isSel = tab === selected;
        tab.setAttribute("aria-selected", String(isSel));
        tab.toggleAttribute("focusgroupstart", isSel);
        if (isSel) {
          panels[i].hidden = false;
          panels[i].setAttribute("tabindex", "0");
        } else {
          panels[i].hidden = "until-found";
          panels[i].removeAttribute("tabindex");
        }
      });
      note.textContent = selected === tabs[0]
        ? (data.hasRealYouTube ? "Top entre los 200 videos más recientes de @chuchuchama" : "Top entre los 48 Shorts más recientes")
        : "Últimos Shorts publicados en @chuchuchama";
    };

    tabs.forEach((tab) => tab.addEventListener("click", () => activate(tab)));
    panels.forEach((panel, i) => panel.addEventListener("beforematch", () => activate(tabs[i])));
    wireTabKeyboard(tabs, activate);
  }

  function wireTabKeyboard(tabs, activate) {
    if (Object.hasOwn(HTMLElement.prototype, "focusGroup")) return;
    tabs.forEach((tab, i) => {
      tab.addEventListener("keydown", (e) => {
        let next = -1;
        if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        if (next >= 0) {
          e.preventDefault();
          tabs[next].focus();
          activate(tabs[next]);
        }
      });
    });
  }

  // ----- Progressive enhancement fallbacks -----
  function wireFallbacks() {
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener("pointerdown", (e) => { pressedOutside = outside(e, dialog); });
        dialog.addEventListener("pointerup", (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
      }
    }

    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      for (const btn of document.querySelectorAll("button[commandfor][command]")) {
        const cmd = btn.getAttribute("command");
        const target = $(btn.getAttribute("commandfor"));
        if (!target) continue;
        if (cmd === "show-modal") btn.addEventListener("click", () => target.showModal());
        else if (cmd === "close") btn.addEventListener("click", () => target.close());
        else if (cmd === "--sort") btn.addEventListener("click", () => sortTableBy(btn));
      }
    }
  }

  // ----- Game Search Modal (YouTube VODs + Twitch past streams) -----
  function cleanGameName(raw) {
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

  function normalizeVodGame(v) {
    if (!v || typeof v !== "object") return v;
    return { ...v, game: cleanGameName(v.game) };
  }

  function normalizeText(str) {
    return (str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  }

  function getSearchableVods() {
    if (Array.isArray(data.vodsArchive) && data.vodsArchive.length > 0) return data.vodsArchive;
    return Array.isArray(data.vods) ? data.vods : [];
  }

  function buildGameSuggestions() {
    const counts = new Map();
    const bump = (rawGame, category) => {
      const game = cleanGameName(rawGame);
      if (!game || game === "Sin categoría" || game === "Directo") return;
      const key = normalizeText(game);
      const cur = counts.get(key) || { game, category: category || "action", total: 0 };
      cur.total += 1;
      counts.set(key, cur);
    };
    for (const s of data.streams) bump(s.game, s.category);
    for (const v of getSearchableVods()) bump(v.game, v.category);
    return [...counts.values()].sort((a, b) => b.total - a.total || collator.compare(a.game, b.game));
  }

  function renderSearchResults(rawQuery) {
    const container = $("search-results");
    const status = $("search-status");
    const input = $("game-search-input");
    const q = normalizeText(rawQuery);
    container.replaceChildren();

    const allVods = getSearchableVods();
    if (!q) {
      const suggestions = buildGameSuggestions();
      status.textContent = `${suggestions.length} juegos disponibles · ${data.streams.length} streams en Twitch y ${allVods.length} VODs en YouTube`;
      const chipsWrap = el("div", { class: "search-chips-wrap" });
      for (const item of suggestions) {
        const chip = el("button", { type: "button", class: `search-chip ${catClass(item.category)}` }, [
          el("span", { class: "cat-dot", "aria-hidden": "true" }),
          el("span", { text: item.game }),
          el("span", { class: "search-chip-count", text: String(item.total) }),
        ]);
        chip.addEventListener("click", () => {
          input.value = item.game;
          renderSearchResults(item.game);
        });
        chipsWrap.append(chip);
      }
      container.append(
        el("div", { class: "search-group" }, [
          el("div", { class: "search-group-head" }, [
            el("span", { class: "search-group-title", text: "Juegos jugados por Suzu" }),
            el("span", { class: "muted-meta", text: "Pulsa uno o escribe arriba" }),
          ]),
          chipsWrap,
        ])
      );
      return;
    }

    const matchesItem = (item) => {
      const hay = normalizeText(`${item.game || ""} ${item.title || ""} ${data.categories[item.category]?.label || ""}`);
      return hay.includes(q);
    };

    const matchedVods = allVods
      .filter(matchesItem)
      .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));
    const matchedStreams = data.streams
      .filter(matchesItem)
      .sort((a, b) => (a.date === b.date ? (b.startTime || "").localeCompare(a.startTime || "") : b.date.localeCompare(a.date)));

    const total = matchedVods.length + matchedStreams.length;
    status.textContent = total === 0
      ? `Sin resultados para "${rawQuery.trim()}"`
      : `${total} resultado${total === 1 ? "" : "s"} (${matchedVods.length} VOD${matchedVods.length === 1 ? "" : "s"} en YouTube · ${matchedStreams.length} stream${matchedStreams.length === 1 ? "" : "s"} en Twitch)`;

    if (total === 0) {
      container.append(
        el("p", {
          class: "search-empty",
          text: `No se encontraron VODs de YouTube ni streams de Twitch para "${rawQuery.trim()}".`,
        })
      );
      return;
    }

    if (matchedVods.length > 0) {
      const list = el("ul", { class: "search-list" });
      for (const v of matchedVods) {
        const url = safeUrl(v.url) || data.profile.links.vods;
        const dateLabel = v.publishedLabel || (v.publishedAt ? shortDateFmt.format(parseISODate(v.publishedAt)) : "");
        list.append(
          el("li", {}, [
            el("a", {
              class: "search-vod-item",
              href: url,
              target: "_blank",
              rel: "noopener noreferrer",
            }, [
              el("div", { class: "search-vod-thumb" }, [
                makeThumbImg(v.thumb, v.fallbackThumb, `Miniatura de ${v.title}`, ""),
                v.duration ? el("span", { class: "vod-duration", text: v.duration }) : null,
              ]),
              el("div", { class: "search-item-main" }, [
                el("p", { class: "search-item-title", text: v.title }),
                el("div", { class: "search-item-meta" }, [
                  el("span", { text: v.game }),
                  el("span", { text: `${numFmt.format(v.views || 0)} vistas` }),
                  dateLabel ? el("span", { text: dateLabel }) : null,
                ]),
              ]),
            ]),
          ])
        );
      }
      container.append(
        el("section", { class: "search-group" }, [
          el("div", { class: "search-group-head" }, [
            el("span", { class: "search-group-title", text: "VODs en YouTube (Suzu Vods)" }),
            el("span", { class: "search-group-count", text: String(matchedVods.length) }),
          ]),
          list,
        ])
      );
    }

    if (matchedStreams.length > 0) {
      const list = el("ul", { class: "search-list" });
      for (const s of matchedStreams) {
        const chLabel = s.channel === "chuchuchama" ? "Chuchuchama" : "Suzu";
        const fallback = s.channel === "chuchuchama" ? data.profile.links.chuchuchama : data.profile.links.suzu;
        const url = safeUrl(s.twitchUrl) || fallback;
        const dateLabel = shortDateFmt.format(parseISODate(s.date)) + " " + s.date.slice(0, 4);
        const metricText = hasViewerData(s)
          ? `${numFmt.format(s.avgViewers)} media/h`
          : typeof s.vodViews === "number"
            ? `${numFmt.format(s.vodViews)} vistas`
            : "";

        list.append(
          el("li", {}, [
            el("a", {
              class: `search-stream-item ${catClass(s.category)}`,
              href: url,
              target: "_blank",
              rel: "noopener noreferrer",
            }, [
              el("div", { class: "search-item-main" }, [
                el("p", { class: "search-item-title", text: s.title || s.game }),
                el("div", { class: "search-item-meta" }, [
                  el("span", { text: dateLabel }),
                  el("span", { text: chLabel }),
                  el("span", { text: `${decFmt.format(s.hours)} h` }),
                  metricText ? el("span", { text: metricText }) : null,
                ]),
              ]),
              el("span", { class: "channel-tag", text: "Ir al stream ↗" }),
            ]),
          ])
        );
      }
      container.append(
        el("section", { class: "search-group" }, [
          el("div", { class: "search-group-head" }, [
            el("span", { class: "search-group-title", text: "Streams pasados en Twitch" }),
            el("span", { class: "search-group-count", text: String(matchedStreams.length) }),
          ]),
          list,
        ])
      );
    }
  }

  function initGameSearch() {
    const dialog = $("search-dialog");
    const input = $("game-search-input");
    const form = $("game-search-form");
    if (!dialog || !input) return;

    const openSearch = () => {
      if (!dialog.open) dialog.showModal();
      renderSearchResults(input.value);
      requestAnimationFrame(() => input.focus());
    };

    $("search-open-hub")?.addEventListener("click", () => {
      renderSearchResults(input.value);
    });
    $("search-open-sidebar")?.addEventListener("click", () => {
      renderSearchResults(input.value);
    });
    $("search-open-mobile")?.addEventListener("click", () => {
      renderSearchResults(input.value);
    });

    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      renderSearchResults(input.value);
    });
    input.addEventListener("input", () => renderSearchResults(input.value));

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      }
    });
  }

  // ----- 1-Plano Bento Hub ↔ Fullscreen Section View Transitions -----
  let activeSection = null;
  let lastOpenedSection = "calendario";

  function applySectionDOM(sectionId) {
    const hub = $("bento-hub");
    const workspace = $("section-workspace");
    const panels = document.querySelectorAll("[data-section-panel]");
    const railBtns = document.querySelectorAll("[data-rail-section]");

    if (!sectionId) {
      activeSection = null;
      document.body.dataset.view = "hub";
      if (hub) hub.hidden = false;
      if (workspace) workspace.hidden = true;
      for (const p of panels) p.classList.remove("is-active");
      for (const b of railBtns) b.removeAttribute("aria-current");
      return;
    }

    activeSection = sectionId;
    lastOpenedSection = sectionId;
    document.body.dataset.view = "section";
    if (hub) hub.hidden = true;
    if (workspace) workspace.hidden = false;

    for (const p of panels) {
      p.classList.toggle("is-active", p.dataset.sectionPanel === sectionId);
    }
    for (const b of railBtns) {
      if (b.dataset.railSection === sectionId) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    }
    if ($("mobile-section-label")) {
      $("mobile-section-label").textContent = SECTION_LABELS[sectionId] || "Suzu";
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function openSection(sectionId, { pushHash = true, animate = true, fromKeyboard = false } = {}) {
    if (!SECTION_LABELS[sectionId]) return;
    const fromHub = !activeSection;
    const tile = document.querySelector(`[data-open-section="${sectionId}"]`);
    const stage = $("main-content");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const focusHeading = () => {
      if (!fromKeyboard) return;
      const h = $(SECTION_HEADINGS[sectionId]);
      h?.focus({ preventScroll: true });
    };

    if (pushHash && location.hash !== `#${sectionId}`) {
      history.pushState({ section: sectionId }, "", `#${sectionId}`);
    }

    if (!animate || reduceMotion || !document.startViewTransition) {
      applySectionDOM(sectionId);
      focusHeading();
      return;
    }

    if (fromHub && tile) tile.style.viewTransitionName = "active-tile";
    const vt = document.startViewTransition(() => {
      if (tile) tile.style.viewTransitionName = "";
      applySectionDOM(sectionId);
      if (fromHub && stage) stage.style.viewTransitionName = "active-tile";
    });
    vt.finished.finally(() => {
      if (stage) stage.style.viewTransitionName = "";
      if (tile) tile.style.viewTransitionName = "";
      focusHeading();
    });
  }

  function closeToHub({ pushHash = true, animate = true, fromKeyboard = false } = {}) {
    if (!activeSection) return;
    const returnKey = activeSection || lastOpenedSection;
    const tile = document.querySelector(`[data-open-section="${returnKey}"]`);
    const stage = $("main-content");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const restoreFocus = () => {
      if (fromKeyboard) (tile || $("hub-title"))?.focus({ preventScroll: true });
      else document.activeElement?.blur?.();
    };

    if (pushHash && location.hash) {
      history.pushState({ section: null }, "", location.pathname + location.search);
    }

    if (!animate || reduceMotion || !document.startViewTransition) {
      applySectionDOM(null);
      restoreFocus();
      return;
    }

    if (stage) stage.style.viewTransitionName = "active-tile";
    const vt = document.startViewTransition(() => {
      if (stage) stage.style.viewTransitionName = "";
      applySectionDOM(null);
      if (tile) tile.style.viewTransitionName = "active-tile";
    });
    vt.finished.finally(() => {
      if (tile) tile.style.viewTransitionName = "";
      if (stage) stage.style.viewTransitionName = "";
      restoreFocus();
    });
  }

  function initHubNavigation() {
    applyTileAvatars();

    for (const tile of document.querySelectorAll("[data-open-section]")) {
      tile.addEventListener("click", (e) => openSection(tile.dataset.openSection, { fromKeyboard: e.detail === 0 }));
    }
    for (const btn of document.querySelectorAll("[data-rail-section]")) {
      btn.addEventListener("click", (e) => openSection(btn.dataset.railSection, { animate: false, fromKeyboard: e.detail === 0 }));
    }
    $("back-to-hub")?.addEventListener("click", (e) => closeToHub({ fromKeyboard: e.detail === 0 }));
    $("mobile-back-to-hub")?.addEventListener("click", (e) => closeToHub({ fromKeyboard: e.detail === 0 }));

    // Escape key returns to 1-plano bento hub when no modal dialog is open
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeSection && !document.querySelector("dialog[open]")) {
        closeToHub({ fromKeyboard: true });
      }
    });

    window.addEventListener("popstate", () => {
      const target = location.hash.replace(/^#/, "");
      if (SECTION_LABELS[target]) openSection(target, { pushHash: false, animate: true });
      else closeToHub({ pushHash: false, animate: true });
    });

    // Respect initial URL hash if user opened a deep link like #calendario
    const initial = location.hash.replace(/^#/, "");
    if (SECTION_LABELS[initial]) {
      applySectionDOM(initial);
    } else {
      applySectionDOM(null);
    }
  }

  // ----- Init -----
  function init() {
    buildMonthOptions();
    syncThemeUI();
    initGameSearch();
    wireFallbacks();
    wireChartTabs();
    wireShortsTabs();
    initHubNavigation();

    $("theme-toggle")?.addEventListener("click", toggleTheme);
    $("theme-toggle-hub")?.addEventListener("click", toggleTheme);
    $("theme-toggle-mobile")?.addEventListener("click", toggleTheme);

    for (const btn of document.querySelectorAll('[data-month-action="prev"]')) {
      btn.addEventListener("click", () => {
        const idx = availableMonths.findIndex((m) => m.key === monthKey(state.year, state.month));
        if (idx >= 0 && idx + 1 < availableMonths.length) {
          state.year = availableMonths[idx + 1].year;
          state.month = availableMonths[idx + 1].month;
          renderAll();
        }
      });
    }
    for (const btn of document.querySelectorAll('[data-month-action="next"]')) {
      btn.addEventListener("click", () => {
        const idx = availableMonths.findIndex((m) => m.key === monthKey(state.year, state.month));
        if (idx > 0) {
          state.year = availableMonths[idx - 1].year;
          state.month = availableMonths[idx - 1].month;
          renderAll();
        }
      });
    }
    for (const select of document.querySelectorAll("[data-month-select]")) {
      select.addEventListener("change", (e) => {
        const [y, m] = e.target.value.split("-").map(Number);
        state.year = y;
        state.month = m - 1;
        renderAll();
      });
    }

    for (const btn of document.querySelectorAll("[data-channel-filter]")) {
      btn.addEventListener("click", () => {
        state.channel = btn.dataset.channelFilter;
        for (const b of document.querySelectorAll("[data-channel-filter]")) {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        }
        renderAll();
      });
    }

    $("game-filter-select").addEventListener("change", (e) => {
      state.gameFilter = e.target.value;
      renderCalendar();
    });

    $("timezone-select").addEventListener("change", (e) => {
      state.timeZone = e.target.value;
      renderAll();
    });

    $("games-table").addEventListener("command", (e) => {
      if (e.command === "--sort") sortTableBy(e.source);
    });

    for (const a of document.querySelectorAll(".mobile-nav-link")) {
      a.addEventListener("click", () => $("mobile-nav-dialog").close());
    }

    const markDataLoaded = pageLoader.trackAssets();
    renderAll();
    pageLoader.set(42);
    loadRealDataIfAvailable(markDataLoaded);
  }

  init();
})();
