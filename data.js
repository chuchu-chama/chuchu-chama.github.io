/* ==========================================================================
   Datos de Suzu (chuchuchama)
   - Shorts y VODs: IDs, títulos, duraciones, vistas y miniaturas reales
     obtenidos públicamente de @chuchuchama/shorts y @ChuchuVODS/videos.
   - Calendario mensual Ene–Dic 2026 y métricas de Twitch: historial de
     muestra basado en las sagas y juegos reales vistos en Suzu VODS.
   ========================================================================== */

window.SUZU_DATA = (() => {
  const TWITCH_MAIN = "https://www.twitch.tv/suzu";
  const TWITCH_ALT = "https://www.twitch.tv/chuchuchama";

  const categories = {
    nintendo: { label: "Nintendo / Aventura" },
    action: { label: "Acción / RPG" },
    party: { label: "Party / Collab" },
    chat: { label: "Just Chatting" },
    horror: { label: "Terror / Indie" },
    special: { label: "Especial / Extensible" },
    other: { label: "Sin categoría" },
  };

  // Monthly schedule themes aligned with real series from @ChuchuVODS
  const monthPlans = [
    { year: 2026, month: 1, baseAvg: 325, mainGame: "The Legend of Zelda: Echoes of Wisdom", mainCat: "nintendo", secondGame: "Luigi's Mansion 2 HD", secondCat: "nintendo", altGame: "Metaphor: ReFantazio" },
    { year: 2026, month: 2, baseAvg: 340, mainGame: "The Legend of Zelda: Echoes of Wisdom", mainCat: "nintendo", secondGame: "Super Mario Party Jamboree", secondCat: "party", altGame: "Metaphor: ReFantazio" },
    { year: 2026, month: 3, baseAvg: 358, mainGame: "Stellar Blade", mainCat: "action", secondGame: "Terror Indie", secondCat: "horror", altGame: "Metaphor: ReFantazio" },
    { year: 2026, month: 4, baseAvg: 372, mainGame: "Stellar Blade", mainCat: "action", secondGame: "Super Mario Party Jamboree", secondCat: "party", altGame: "Persona 3 Reload" },
    { year: 2026, month: 5, baseAvg: 365, mainGame: "Black Myth: Wukong", mainCat: "action", secondGame: "Luigi's Mansion 2 HD", secondCat: "nintendo", altGame: "Persona 3 Reload" },
    { year: 2026, month: 6, baseAvg: 382, mainGame: "Black Myth: Wukong", mainCat: "action", secondGame: "Super Mario Party Jamboree", secondCat: "party", altGame: "Persona 3 Reload" },
    { year: 2026, month: 7, baseAvg: 396, mainGame: "The Legend of Zelda: Tears of the Kingdom", mainCat: "nintendo", secondGame: "Terror Indie", secondCat: "horror", altGame: "Octopath Traveler II" },
    { year: 2026, month: 8, baseAvg: 405, mainGame: "Super Mario Sunshine", mainCat: "nintendo", secondGame: "Terror Indie", secondCat: "horror", altGame: "Octopath Traveler II" },
    { year: 2026, month: 9, baseAvg: 418, mainGame: "NieR: Automata", mainCat: "action", secondGame: "Super Mario Sunshine", secondCat: "nintendo", altGame: "Octopath Traveler II" },
    { year: 2026, month: 10, baseAvg: 426, mainGame: "Super Mario World", mainCat: "nintendo", secondGame: "The Plant Shop", secondCat: "horror", altGame: "Metaphor: ReFantazio" },
    { year: 2026, month: 11, baseAvg: 438, mainGame: "Onimusha: Way of the Sword", mainCat: "action", secondGame: "Sally Face", secondCat: "horror", thirdGame: "SHINKANSEN 0", thirdCat: "horror", altGame: "Metaphor: ReFantazio" },
    { year: 2026, month: 12, baseAvg: 462, mainGame: "Onimusha: Way of the Sword", mainCat: "action", secondGame: "Kirby's Adventure", secondCat: "nintendo", thirdGame: "Super Mario Party Jamboree", thirdCat: "party", altGame: "Metaphor: ReFantazio" },
  ];

  // Deterministic pseudo-random helper so metrics stay stable across reloads
  function seeded(n) {
    const x = Math.sin(n * 9301 + 49297) * 233280;
    return x - Math.floor(x);
  }

  function buildYearStreams() {
    const list = [];
    const pad = (v) => String(v).padStart(2, "0");

    for (const plan of monthPlans) {
      const { year, month, baseAvg } = plan;
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      // Cap December 2026 at Dec 22 (leave recent 4+ days without sample streams)
      const maxDay = month === 12 ? 22 : daysInMonth;

      for (let d = 1; d <= maxDay; d++) {
        const dt = new Date(Date.UTC(year, month - 1, d, 12, 0, 0));
        const dow = dt.getUTCDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
        const iso = `${year}-${pad(month)}-${pad(d)}`;
        const seed = seeded(year * 10000 + month * 100 + d);

        // Suzu's birthday special on December 10
        if (month === 12 && d === 10) {
          list.push({
            id: `s-${iso}`,
            date: iso,
            startTime: "20:30",
            channel: "suzu",
            twitchUrl: TWITCH_MAIN,
            game: "Especial Cumpleaños Suzu",
            category: "special",
            hours: 5.0,
            avgViewers: 642,
            peakViewers: 938,
            chatPerMin: 94,
            title: "Especial de cumpleaños de Suzu-sama en Twitch",
          });
          continue;
        }

        // Rest days: Sunday and most Wednesdays
        if (dow === 0 || (dow === 3 && seed > 0.25)) continue;

        let channel = "suzu";
        let game = plan.mainGame;
        let category = plan.mainCat;
        let startTime = "21:00";
        let hours = 3.5;
        let mult = 1.0;
        let chat = 46;
        let title = `${game} en directo`;

        if (dow === 1) {
          // Monday: main game
          hours = 3.25 + Math.round(seed * 3) * 0.25;
          mult = 1.06;
          chat = 48 + Math.round(seed * 10);
          title = `${game} — avanzando historia`;
        } else if (dow === 2) {
          // Tuesday: Just Chatting or short indie
          if (d % 14 <= 7) {
            game = "Just Chatting";
            category = "chat";
            hours = 2.0 + Math.round(seed * 2) * 0.25;
            mult = 0.91;
            chat = 60 + Math.round(seed * 12);
            title = "Charlita y chismecito en directo";
          } else {
            game = plan.secondGame;
            category = plan.secondCat;
            hours = 2.75 + Math.round(seed * 2) * 0.25;
            mult = 0.97;
            chat = 52 + Math.round(seed * 12);
            title = `Noche de ${game}`;
          }
        } else if (dow === 3) {
          // Rare Wednesday bonus stream
          game = plan.thirdGame || plan.secondGame;
          category = plan.thirdCat || plan.secondCat;
          hours = 2.5;
          mult = 0.94;
          chat = 50;
          title = `Directo extra de ${game}`;
        } else if (dow === 4) {
          // Thursday: main game peak
          hours = 3.75 + Math.round(seed * 3) * 0.25;
          mult = 1.13;
          chat = 54 + Math.round(seed * 14);
          title = `${game} — sesión larga de jueves`;
        } else if (dow === 5) {
          // Friday: party/horror/variety
          game = plan.thirdGame || plan.secondGame;
          category = plan.thirdCat || plan.secondCat;
          hours = 3.0 + Math.round(seed * 2) * 0.25;
          mult = 1.08;
          chat = 64 + Math.round(seed * 14);
          title = `Viernes de ${game}`;
        } else if (dow === 6) {
          // Saturday: alternate channel Chuchuchama (JRPG chill)
          if (seed > 0.72) continue;
          channel = "chuchuchama";
          game = plan.altGame;
          category = "action";
          startTime = "21:30";
          hours = 3.5 + Math.round(seed * 2) * 0.25;
          mult = 0.44;
          chat = 26 + Math.round(seed * 8);
          title = `Sábado tranquilo de ${game}`;
        }

        const jitter = 0.94 + seed * 0.14;
        const avgViewers = Math.round(baseAvg * mult * jitter);
        const peakViewers = Math.round(avgViewers * (1.28 + seed * 0.2));

        list.push({
          id: `s-${iso}`,
          date: iso,
          startTime,
          channel,
          twitchUrl: channel === "chuchuchama" ? TWITCH_ALT : TWITCH_MAIN,
          game,
          category,
          hours: Math.round(hours * 100) / 100,
          avgViewers,
          peakViewers,
          chatPerMin: chat,
          title,
        });
      }
    }

    return list;
  }

  return {
    profile: {
      name: "Suzu",
      handle: "@chuchuchama",
      birthday: { month: 12, day: 10 },
      baseTimeZone: "Europe/Madrid",
      baseStartHour: "21:00",
      links: {
        suzu: TWITCH_MAIN,
        chuchuchama: TWITCH_ALT,
        shorts: "https://www.youtube.com/@chuchuchama/shorts",
        vods: "https://www.youtube.com/@ChuchuVODS/videos",
      },
    },

    categories,

    weeklyTemplate: [
      { day: "Lun", live: true, topic: "Aventura principal" },
      { day: "Mar", live: true, topic: "Just Chatting / Indie" },
      { day: "Mié", live: false, topic: "Descanso / Clips" },
      { day: "Jue", live: true, topic: "Acción / Bosses" },
      { day: "Vie", live: true, topic: "Terror o Party" },
      { day: "Sáb", live: true, topic: "JRPG (Chuchuchama)" },
      { day: "Dom", live: false, topic: "Descanso" },
    ],

    // 12 months of Twitch streams (Ene 2026 – Dic 2026)
    streams: buildYearStreams(),

    // Real YouTube Shorts from @chuchuchama/shorts (real IDs, titles, view counts, oar2 thumbnails)
    shortsTop: [
      { id: "8jDdKbv0wpU", title: "dulce o transferencia", views: 10000, viewsLabel: "10 mil vistas", url: "https://www.youtube.com/shorts/8jDdKbv0wpU", thumb: "https://i.ytimg.com/vi/8jDdKbv0wpU/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/8jDdKbv0wpU/hqdefault.jpg" },
      { id: "uT06noxr1-o", title: "el tema favorito de luisito", views: 5200, viewsLabel: "5,2 mil vistas", url: "https://www.youtube.com/shorts/uT06noxr1-o", thumb: "https://i.ytimg.com/vi/uT06noxr1-o/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/uT06noxr1-o/hqdefault.jpg" },
      { id: "oQ7AGp3hCh8", title: "cangrejo rico 🦀", views: 3600, viewsLabel: "3,6 mil vistas", url: "https://www.youtube.com/shorts/oQ7AGp3hCh8", thumb: "https://i.ytimg.com/vi/oQ7AGp3hCh8/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/oQ7AGp3hCh8/hqdefault.jpg" },
      { id: "ie4ItcXaGHo", title: "se lo que hiciste 👁️", views: 3500, viewsLabel: "3,5 mil vistas", url: "https://www.youtube.com/shorts/ie4ItcXaGHo", thumb: "https://i.ytimg.com/vi/ie4ItcXaGHo/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/ie4ItcXaGHo/hqdefault.jpg" },
      { id: "b57FUm7-LLc", title: "no quiero ver eso", views: 3300, viewsLabel: "3,3 mil vistas", url: "https://www.youtube.com/shorts/b57FUm7-LLc", thumb: "https://i.ytimg.com/vi/b57FUm7-LLc/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/b57FUm7-LLc/hqdefault.jpg" },
      { id: "Mq0UFx44_5o", title: "dejen dormir", views: 3200, viewsLabel: "3,2 mil vistas", url: "https://www.youtube.com/shorts/Mq0UFx44_5o", thumb: "https://i.ytimg.com/vi/Mq0UFx44_5o/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/Mq0UFx44_5o/hqdefault.jpg" },
      { id: "J8MMF12oteI", title: "puedo explicarlo", views: 3100, viewsLabel: "3,1 mil vistas", url: "https://www.youtube.com/shorts/J8MMF12oteI", thumb: "https://i.ytimg.com/vi/J8MMF12oteI/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/J8MMF12oteI/hqdefault.jpg" },
      { id: "29AhwcwKYAI", title: "tentaculos", views: 2900, viewsLabel: "2,9 mil vistas", url: "https://www.youtube.com/shorts/29AhwcwKYAI", thumb: "https://i.ytimg.com/vi/29AhwcwKYAI/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/29AhwcwKYAI/hqdefault.jpg" },
    ],

    shortsRecent: [
      { id: "PbXAWzNxdvg", title: "que estas leyendo?", views: 1400, viewsLabel: "1,4 mil vistas", url: "https://www.youtube.com/shorts/PbXAWzNxdvg", thumb: "https://i.ytimg.com/vi/PbXAWzNxdvg/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/PbXAWzNxdvg/hqdefault.jpg" },
      { id: "IwAW0R6YvyE", title: "de que te ries? 😠", views: 508, viewsLabel: "508 vistas", url: "https://www.youtube.com/shorts/IwAW0R6YvyE", thumb: "https://i.ytimg.com/vi/IwAW0R6YvyE/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/IwAW0R6YvyE/hqdefault.jpg" },
      { id: "wHY9waYxVSo", title: "siempre pasa lo mismo", views: 1300, viewsLabel: "1,3 mil vistas", url: "https://www.youtube.com/shorts/wHY9waYxVSo", thumb: "https://i.ytimg.com/vi/wHY9waYxVSo/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/wHY9waYxVSo/hqdefault.jpg" },
      { id: "RTzBX7ukA74", title: "que cursed 😨", views: 1200, viewsLabel: "1,2 mil vistas", url: "https://www.youtube.com/shorts/RTzBX7ukA74", thumb: "https://i.ytimg.com/vi/RTzBX7ukA74/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/RTzBX7ukA74/hqdefault.jpg" },
      { id: "lSzUHiwJGKI", title: "bad ending", views: 277, viewsLabel: "277 vistas", url: "https://www.youtube.com/shorts/lSzUHiwJGKI", thumb: "https://i.ytimg.com/vi/lSzUHiwJGKI/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/lSzUHiwJGKI/hqdefault.jpg" },
      { id: "oz5PS2t9zfY", title: "distracción", views: 292, viewsLabel: "292 vistas", url: "https://www.youtube.com/shorts/oz5PS2t9zfY", thumb: "https://i.ytimg.com/vi/oz5PS2t9zfY/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/oz5PS2t9zfY/hqdefault.jpg" },
      { id: "4qVoyAkUrhg", title: "me engañaron 🥺", views: 2700, viewsLabel: "2,7 mil vistas", url: "https://www.youtube.com/shorts/4qVoyAkUrhg", thumb: "https://i.ytimg.com/vi/4qVoyAkUrhg/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/4qVoyAkUrhg/hqdefault.jpg" },
      { id: "XUMT9MLsMEQ", title: "pervertido", views: 845, viewsLabel: "845 vistas", url: "https://www.youtube.com/shorts/XUMT9MLsMEQ", thumb: "https://i.ytimg.com/vi/XUMT9MLsMEQ/oar2.jpg", fallbackThumb: "https://i.ytimg.com/vi/XUMT9MLsMEQ/hqdefault.jpg" },
    ],

    // Real YouTube VODs from @ChuchuVODS/videos (real IDs, titles, durations, views, hq720 thumbnails)
    vods: [
      { id: "1ROMk2MA8hc", title: "Suzu juega Kirby's Adventure", game: "Kirby's Adventure", category: "nintendo", duration: "2:38:02", views: 134, publishedLabel: "hace 2 días", url: "https://www.youtube.com/watch?v=1ROMk2MA8hc", thumb: "https://i.ytimg.com/vi/1ROMk2MA8hc/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/1ROMk2MA8hc/hqdefault.jpg" },
      { id: "QA5Z5IjGrEY", title: "Suzu juega Onimusha: Way of the Sword | Episodio #12 (Final)", game: "Onimusha: Way of the Sword", category: "action", duration: "4:00:04", views: 56, publishedLabel: "hace 2 sem.", url: "https://www.youtube.com/watch?v=QA5Z5IjGrEY", thumb: "https://i.ytimg.com/vi/QA5Z5IjGrEY/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/QA5Z5IjGrEY/hqdefault.jpg" },
      { id: "eJSyCTndV-k", title: "Suzu juega Onimusha: Way of the Sword | Episodio #11", game: "Onimusha: Way of the Sword", category: "action", duration: "2:54:40", views: 36, publishedLabel: "hace 2 sem.", url: "https://www.youtube.com/watch?v=eJSyCTndV-k", thumb: "https://i.ytimg.com/vi/eJSyCTndV-k/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/eJSyCTndV-k/hqdefault.jpg" },
      { id: "XMLLlbPGNxQ", title: "Suzu juega SHINKANSEN 0", game: "SHINKANSEN 0", category: "horror", duration: "1:13:37", views: 148, publishedLabel: "hace 1 m", url: "https://www.youtube.com/watch?v=XMLLlbPGNxQ", thumb: "https://i.ytimg.com/vi/XMLLlbPGNxQ/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/XMLLlbPGNxQ/hqdefault.jpg" },
      { id: "wYSgIW5XMwc", title: "Suzu juega Sally Face | Episodio #1", game: "Sally Face", category: "horror", duration: "2:43:03", views: 252, publishedLabel: "hace 1 m", url: "https://www.youtube.com/watch?v=wYSgIW5XMwc", thumb: "https://i.ytimg.com/vi/wYSgIW5XMwc/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/wYSgIW5XMwc/hqdefault.jpg" },
      { id: "kGIwCy7asQA", title: "Suzu juega The Plant Shop", game: "The Plant Shop", category: "horror", duration: "1:28:08", views: 178, publishedLabel: "hace 2 m", url: "https://www.youtube.com/watch?v=kGIwCy7asQA", thumb: "https://i.ytimg.com/vi/kGIwCy7asQA/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/kGIwCy7asQA/hqdefault.jpg" },
      { id: "B9SmRrnd6Uk", title: "Suzu juega Super Mario World | Episodio #1", game: "Super Mario World", category: "nintendo", duration: "2:56:04", views: 172, publishedLabel: "hace 2 m", url: "https://www.youtube.com/watch?v=B9SmRrnd6Uk", thumb: "https://i.ytimg.com/vi/B9SmRrnd6Uk/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/B9SmRrnd6Uk/hqdefault.jpg" },
      { id: "73yhNtpiTLQ", title: "Suzu juega NieR: Automata | Episodio #1", game: "NieR: Automata", category: "action", duration: "3:11:12", views: 153, publishedLabel: "hace 3 m", url: "https://www.youtube.com/watch?v=73yhNtpiTLQ", thumb: "https://i.ytimg.com/vi/73yhNtpiTLQ/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/73yhNtpiTLQ/hqdefault.jpg" },
      { id: "CijTuBct8Mc", title: "Suzu juega Super Mario Sunshine | Episodio #5 (Final)", game: "Super Mario Sunshine", category: "nintendo", duration: "2:47:42", views: 113, publishedLabel: "hace 3 m", url: "https://www.youtube.com/watch?v=CijTuBct8Mc", thumb: "https://i.ytimg.com/vi/CijTuBct8Mc/hq720.jpg", fallbackThumb: "https://i.ytimg.com/vi/CijTuBct8Mc/hqdefault.jpg" },
    ],
  };
})();
