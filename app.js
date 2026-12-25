(() => {
  const data = window.WRAPPED_DATA;
  const custom = window.WRAPPED_CUSTOM || {};

  if (!data) {
    document.body.innerHTML =
      '<div style="color:#fff;font-family:monospace;padding:40px">data.js не найден. Запусти parse_chat.py.</div>';
    return;
  }

  const fmt = new Intl.NumberFormat("ru-RU");

  function getCustomMember(member) {
    const map = custom.members || {};
    return map[member.id] || map[member.name] || {};
  }

  function displayName(member) {
    const c = getCustomMember(member);
    return c.displayName || member.name;
  }

  function displayNick(member) {
    const c = getCustomMember(member);
    return c.nickname || `УЧАСТНИК #${member.rank}`;
  }

  function displayVerdict(member) {
    const c = getCustomMember(member);
    return c.verdict || "Добавь свою подпись в custom.js";
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function findMemberByIdOrName(id, name) {
    return (
      data.members.find((m) => m.id === id) ||
      data.members.find((m) => m.name === name) || { id, name, rank: 0 }
    );
  }

  // Build slides HTML
  const stage = document.getElementById("stage");
  const rail = document.getElementById("progressRail");
  const counter = document.getElementById("slideCounter");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const fsBtn = document.getElementById("fsBtn");
  const demoBadge = document.getElementById("demoBadge");
  const tickerTrack = document.getElementById("tickerTrack");
  const hudClock = document.getElementById("hudClock");

  if (data.isPlaceholder && demoBadge) {
    demoBadge.classList.add("visible");
  }

  // Live ticking HUD clock
  function updateClock() {
    if (!hudClock) return;
    const now = new Date();
    hudClock.textContent = now.toLocaleTimeString("ru-RU", { hour12: false });
  }
  updateClock();
  setInterval(updateClock, 1000);

  // Ambient live dot/radar canvas (60fps, monochrome + subtle red pulses)
  const canvas = document.getElementById("ambientCanvas");
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext("2d");
    let w = 0;
    let h = 0;
    const nodes = [];
    const pulses = [];

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    for (let i = 0; i < 34; i++) {
      nodes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() < 0.16 ? 2.4 : 1.3,
        red: Math.random() < 0.16,
        phase: Math.random() * Math.PI * 2,
      });
    }

    let lastPulse = 0;
    function frame(t) {
      ctx.clearRect(0, 0, w, h);

      // Periodic sonar pulse from subtle corners/center
      if (t - lastPulse > 2800) {
        lastPulse = t;
        pulses.push({
          x: w * (0.2 + Math.random() * 0.6),
          y: h * (0.2 + Math.random() * 0.6),
          r: 8,
          maxR: Math.min(w, h) * 0.42,
          alpha: 0.24,
        });
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.r += 1.4;
        p.alpha *= 0.985;
        if (p.r > p.maxR || p.alpha < 0.008) {
          pulses.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(215, 25, 33, ${p.alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Connect close drifting nodes + draw them
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < -10) a.x = w + 10;
        if (a.x > w + 10) a.x = -10;
        if (a.y < -10) a.y = h + 10;
        if (a.y > h + 10) a.y = -10;

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 130) {
            const lineAlpha = (1 - dist / 130) * 0.09;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = a.red || b.red
              ? `rgba(215, 25, 33, ${(lineAlpha * 1.4).toFixed(3)})`
              : `rgba(244, 244, 245, ${lineAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        const pulse = 0.55 + 0.45 * Math.sin(t * 0.003 + a.phase);
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fillStyle = a.red
          ? `rgba(215, 25, 33, ${(0.45 + pulse * 0.45).toFixed(3)})`
          : `rgba(244, 244, 245, ${(0.18 + pulse * 0.25).toFixed(3)})`;
        ctx.fill();
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // Build scrolling telemetry ticker
  if (tickerTrack) {
    const tickerItems = [
      `<span class="tk-red">● LIVE</span>`,
      `<span>${esc(data.year)} ARCHIVE</span>`,
      `<span class="tk-hi">${fmt.format(data.totals.messages)} MSGS</span>`,
      `<span>${data.totals.membersCount} NODES ONLINE</span>`,
      `<span class="tk-hi">PEAK ${esc(data.totals.peakMonth).toUpperCase()}</span>`,
      `<span>${fmt.format(data.totals.audioTotal)} AUDIO NOTES</span>`,
      `<span class="tk-red">◆</span>`,
      `<span>PEAK HOUR ${esc(data.totals.peakHour)}</span>`,
      `<span class="tk-hi">${fmt.format(data.totals.reactions)} REACTIONS</span>`,
      `<span>${esc(data.dateRange.start)} — ${esc(data.dateRange.end)}</span>`,
    ].join("");
    tickerTrack.innerHTML = tickerItems + tickerItems + tickerItems + tickerItems;
  }

  const chatTitle = custom.title || data.chatName || "ИТОГИ ГОДА";
  const maxMsgs = Math.max(...data.members.map((m) => m.messages), 1);
  const maxMonth = Math.max(...data.monthly.map((m) => m.count), 1);
  const maxHour = Math.max(...data.hourly.map((h) => h.count), 1);
  const peakMonthIdx = data.monthly.findIndex((m) => m.count === maxMonth);
  const peakHourIdx = data.hourly.findIndex((h) => h.count === maxHour);

  const slidesHTML = [];

  // 01: COVER
  slidesHTML.push(`
    <section class="slide" data-label="ВСТУПЛЕНИЕ">
      <div class="slide-inner">
        <div class="cover-grid">
          <div>
            <div class="kicker reveal"><span class="dot"></span>${esc(custom.subtitle || "ARCHIVE // 2026")}</div>
            <h1 class="title-xl reveal d1">ИТОГИ<br><span class="accent-red">${esc(data.year)}</span></h1>
            <div class="cover-sub reveal d2">
              ${esc(chatTitle)}<br>
              ПЕРИОД: ${esc(data.dateRange.start)} — ${esc(data.dateRange.end)}
            </div>
            <button class="cta-btn reveal d3" id="startBtn" type="button">
              <span>ЗАПУСТИТЬ</span>
              <span>→</span>
            </button>
          </div>
          <div class="cover-glyph reveal d2">
            <div class="glyph-sweep"></div>
            <div class="glyph-ring-inner"></div>
            <div class="glyph-dot-orbit"></div>
            <div class="cover-glyph-inner">
              ${
                custom.groupLogo
                  ? `<img class="cover-logo" src="${esc(custom.groupLogo)}" alt="${esc(chatTitle)}" />`
                  : `SYS // ${esc(data.year)}<br>${esc(data.totals.membersCount)} NODES<br><span class="accent-red">●</span> ONLINE`
              }
            </div>
          </div>
        </div>
        <div class="cover-stats-strip reveal d4">
          <div class="strip-item">
            <div class="label">СООБЩЕНИЙ</div>
            <div class="val">${fmt.format(data.totals.messages)}</div>
          </div>
          <div class="strip-item">
            <div class="label">УЧАСТНИКОВ</div>
            <div class="val">${data.totals.membersCount}</div>
          </div>
          <div class="strip-item">
            <div class="label">АКТИВНЫХ ДНЕЙ</div>
            <div class="val">${data.totals.activeDays}</div>
          </div>
          <div class="strip-item">
            <div class="label">ПИКОВЫЙ МЕСЯЦ</div>
            <div class="val">${esc(data.totals.peakMonth)}</div>
          </div>
        </div>
      </div>
    </section>
  `);

  // 02: TELEMETRY
  slidesHTML.push(`
    <section class="slide" data-label="МАСШТАБ">
      <div class="slide-inner">
        <div class="kicker reveal"><span class="dot"></span>02 // ТЕЛЕМЕТРИЯ ЧАТА</div>
        <h2 class="title-lg reveal d1">ЦИФРЫ <span class="accent-red">ГОДА</span></h2>
        <div class="kpi-grid">
          <div class="kpi-card highlight reveal d1">
            <div class="kpi-code"><span>MSGS.TOTAL</span><span>01</span></div>
            <div class="kpi-num" data-count="${data.totals.messages}">0</div>
            <div class="kpi-label">всего сообщений за год</div>
          </div>
          <div class="kpi-card reveal d2">
            <div class="kpi-code"><span>WORDS.COUNT</span><span>02</span></div>
            <div class="kpi-num" data-count="${data.totals.words}">0</div>
            <div class="kpi-label">написано слов</div>
          </div>
          <div class="kpi-card reveal d3">
            <div class="kpi-code"><span>AVG.DAILY</span><span>03</span></div>
            <div class="kpi-num" data-count="${data.totals.avgPerDay}" data-decimals="1">0</div>
            <div class="kpi-label">сообщений в активный день</div>
          </div>
          <div class="kpi-card reveal d4">
            <div class="kpi-code"><span>AUDIO.NOTES</span><span>04</span></div>
            <div class="kpi-num" data-count="${data.totals.audioTotal}">0</div>
            <div class="kpi-label">${fmt.format(data.totals.voice)} гс · ${fmt.format(data.totals.videoNotes)} кружков</div>
          </div>
          <div class="kpi-card reveal d5">
            <div class="kpi-code"><span>STICKERS</span><span>05</span></div>
            <div class="kpi-num" data-count="${data.totals.stickers}">0</div>
            <div class="kpi-label">стикеров отправлено</div>
          </div>
          <div class="kpi-card reveal d6">
            <div class="kpi-code"><span>REACTIONS</span><span>06</span></div>
            <div class="kpi-num" data-count="${data.totals.reactions}">0</div>
            <div class="kpi-label">реакций собрано</div>
          </div>
        </div>
      </div>
    </section>
  `);

  // 03: LEADERBOARD
  const boardRows = data.members
    .map((m, idx) => {
      const pctWidth = Math.max(4, Math.round((m.messages / maxMsgs) * 100));
      return `
        <div class="board-row ${idx === 0 ? "top1" : ""} reveal d${Math.min(idx + 1, 6)}">
          <div class="board-rank">0${m.rank}</div>
          <div class="board-name-wrap">
            <div class="board-name">${esc(displayName(m))}</div>
            <div class="board-nick">${esc(displayNick(m))}</div>
          </div>
          <div class="bar-track">
            <div class="bar-fill" data-width="${pctWidth}%"></div>
          </div>
          <div class="board-val">
            <div class="count">${fmt.format(m.messages)}</div>
            <div class="pct">${m.sharePct}% чата</div>
          </div>
        </div>
      `;
    })
    .join("");

  slidesHTML.push(`
    <section class="slide" data-label="РЕЙТИНГ">
      <div class="slide-inner">
        <div class="kicker reveal"><span class="dot"></span>03 // ЛИДЕРБОРД</div>
        <h2 class="title-lg reveal d1">КТО <span class="accent-red">ТАЩИЛ</span> ЧАТ</h2>
        <div class="board">${boardRows}</div>
      </div>
    </section>
  `);

  // 04: AWARDS
  const awardCards = data.awards
    .map((a, idx) => {
      const m = findMemberByIdOrName(a.memberId, a.name);
      return `
        <div class="award-card reveal d${Math.min(idx + 1, 6)}">
          <div>
            <div class="award-head">
              <span>${esc(a.code)}</span>
              <span class="pip"></span>
            </div>
            <div class="award-title">${esc(a.title)}</div>
            <div class="award-sub">${esc(a.subtitle)}</div>
          </div>
          <div class="award-foot">
            <div class="award-winner">${esc(displayName(m))}</div>
            <div class="award-metric">
              <strong>${esc(a.value)}</strong>
              <span>${esc(a.detail)}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  slidesHTML.push(`
    <section class="slide" data-label="НОМИНАЦИИ">
      <div class="slide-inner">
        <div class="kicker reveal"><span class="dot"></span>04 // СПЕЦНОМИНАЦИИ</div>
        <h2 class="title-lg reveal d1">ПРОТОКОЛ <span class="accent-red">ОТЛИЧИЙ</span></h2>
        <div class="awards-grid">${awardCards}</div>
      </div>
    </section>
  `);

  // 05: RHYTHM
  const monthlyBars = data.monthly
    .map((m, idx) => {
      const h = Math.max(6, Math.round((m.count / maxMonth) * 100));
      const peak = idx === peakMonthIdx;
      return `
        <div class="cbar-col ${peak ? "peak" : ""}" title="${m.label}: ${fmt.format(m.count)}">
          <div class="cbar ${peak ? "peak" : ""}" data-height="${h}%"></div>
          <div class="cbar-label">${esc(m.label)}</div>
        </div>
      `;
    })
    .join("");

  const hourlyBars = data.hourly
    .map((item, idx) => {
      const h = Math.max(6, Math.round((item.count / maxHour) * 100));
      const peak = idx === peakHourIdx;
      return `
        <div class="cbar-col ${peak ? "peak" : ""}" title="${item.label}:00 — ${fmt.format(item.count)}">
          <div class="cbar ${peak ? "peak" : ""}" data-height="${h}%"></div>
          <div class="cbar-label">${idx % 3 === 0 ? esc(item.label) : ""}</div>
        </div>
      `;
    })
    .join("");

  slidesHTML.push(`
    <section class="slide" data-label="РИТМ">
      <div class="slide-inner">
        <div class="kicker reveal"><span class="dot"></span>05 // АКТИВНОСТЬ</div>
        <h2 class="title-lg reveal d1">КОГДА МЫ <span class="accent-red">ЖИЛИ</span></h2>
        <div class="charts-stack">
          <div class="chart-panel reveal d2">
            <div class="chart-title-row">
              <span>ПО МЕСЯЦАМ</span>
              <span>ПИК: <strong class="accent-red">${esc(data.totals.peakMonth)} (${fmt.format(data.totals.peakMonthCount)})</strong></span>
            </div>
            <div class="chart-bars">${monthlyBars}</div>
          </div>
          <div class="chart-panel reveal d3">
            <div class="chart-title-row">
              <span>ПО ЧАСАМ СУТОК</span>
              <span>ПИК: <strong class="accent-red">${esc(data.totals.peakHour)}</strong></span>
            </div>
            <div class="chart-bars hourly">${hourlyBars}</div>
          </div>
        </div>
      </div>
    </section>
  `);

  // 06: PEAK DAY
  const peakTopRows = data.peakDay.top
    .map((row, idx) => {
      const m = findMemberByIdOrName(row.memberId, row.name);
      return `
        <div class="peak-row">
          <span>0${idx + 1} · ${esc(displayName(m))}</span>
          <span class="pcount">${fmt.format(row.count)}</span>
        </div>
      `;
    })
    .join("");

  slidesHTML.push(`
    <section class="slide" data-label="ПИКОВЫЙ ДЕНЬ">
      <div class="slide-inner">
        <div class="kicker reveal"><span class="dot"></span>06 // АНОМАЛИЯ ГОДА</div>
        <h2 class="title-lg reveal d1">САМЫЙ <span class="accent-red">ГРОМКИЙ</span> ДЕНЬ</h2>
        <div class="peak-grid">
          <div class="peak-hero reveal d2">
            <div>
              <div class="peak-date">${esc(data.peakDay.label)}</div>
              <div class="peak-count">${fmt.format(data.peakDay.count)} СООБЩЕНИЙ ЗА 24 ЧАСА</div>
            </div>
            <div class="peak-note">${esc(custom.peakDayNote || "Впиши в custom.js, что тогда произошло.")}</div>
          </div>
          <div class="peak-side reveal d3">
            <div class="kicker" style="margin-bottom:4px">ГЛАВНЫЕ ВИНОВНИКИ</div>
            ${peakTopRows}
          </div>
        </div>
      </div>
    </section>
  `);

  // 07: DUO & SPECIALS
  const duoBlock = data.duo
    ? (() => {
        const a = findMemberByIdOrName(data.duo.memberAId, data.duo.memberA);
        const b = findMemberByIdOrName(data.duo.memberBId, data.duo.memberB);
        return `
          <div class="spec-card wide reveal d2">
            <div class="kicker" style="margin-bottom:8px">ГЛАВНЫЙ ДУЭТ // ЧАЩЕ ВСЕГО ОТВЕЧАЛИ ДРУГ ДРУГУ</div>
            <div class="duo-pair">
              <span>${esc(displayName(a))}</span>
              <span class="duo-link" aria-hidden="true"><span class="duo-link-line"></span></span>
              <span>${esc(displayName(b))}</span>
            </div>
            <div class="spec-detail">${fmt.format(data.duo.replies)} взаимных реплаев за год</div>
          </div>
        `;
      })()
    : "";

  const phantomBlock = data.phantom
    ? (() => {
        const p = findMemberByIdOrName(data.phantom.memberId, data.phantom.name);
        return `
          <div class="spec-card reveal d3">
            <div class="kicker" style="margin-bottom:6px">ПРИЗРАК ГОДА</div>
            <div class="spec-big">${esc(displayName(p))}</div>
            <div class="spec-detail">максимальная тишина: ${esc(data.phantom.days)} дн. (${esc(data.phantom.from)} → ${esc(data.phantom.to)})</div>
          </div>
        `;
      })()
    : "";

  const stickerBlock = data.stickerLord
    ? (() => {
        const s = findMemberByIdOrName("", data.stickerLord.name);
        return `
          <div class="spec-card reveal d4">
            <div class="kicker" style="margin-bottom:6px">СТИКЕР-ЛОРД</div>
            <div class="spec-big">${esc(displayName(s))}</div>
            <div class="spec-detail">${fmt.format(data.stickerLord.count)} стикеров вместо слов</div>
          </div>
        `;
      })()
    : "";

  slidesHTML.push(`
    <section class="slide" data-label="СВЯЗИ">
      <div class="slide-inner">
        <div class="kicker reveal"><span class="dot"></span>07 // ДИНАМИКА</div>
        <h2 class="title-lg reveal d1">ДУЭТ И <span class="accent-red">ПАУЗЫ</span></h2>
        <div class="duo-grid">
          ${duoBlock}
          ${phantomBlock}
          ${stickerBlock}
        </div>
      </div>
    </section>
  `);

  // 08: LEXICON
  const wordChips = data.topWords
    .map(
      (w, idx) => `
        <div class="word-chip ${idx < 3 ? "top" : ""}">
          <span>${esc(w.word)}</span>
          <span class="wc">${fmt.format(w.count)}</span>
        </div>
      `
    )
    .join("");

  const emojiTiles = data.topEmojis
    .map(
      (e) => `
        <div class="emoji-tile">
          <span class="em">${esc(e.emoji)}</span>
          <span class="ec">${fmt.format(e.count)}</span>
        </div>
      `
    )
    .join("");

  const topStickerBlock = data.topSticker
    ? (() => {
        const sender = findMemberByIdOrName(
          data.topSticker.topSenderId || "",
          data.topSticker.topSender || ""
        );
        const imgSrc = custom.topStickerImage || (data.topSticker.isFileIncluded ? data.topSticker.file : "");
        const isWebm = imgSrc && /\.webm$/i.test(imgSrc);
        const mediaHtml = imgSrc
          ? isWebm
            ? `<video class="media-stage-el" src="${esc(imgSrc)}" autoplay loop muted playsinline></video>`
            : `<img class="media-stage-el" src="${esc(imgSrc)}" alt="Стикер года" />`
          : `<div class="sticker-glyph-lg">${esc(data.topSticker.emoji || "🏷️")}</div>`;
        const note = custom.topStickerNote
          ? `<div class="sticker-note">${esc(custom.topStickerNote)}</div>`
          : "";
        return `
          <div class="media-showcase-card sticker-card reveal d2">
            <div class="kicker" style="margin-bottom:10px"><span class="dot"></span>СТИКЕР ГОДА</div>
            <div class="media-stage-box">${mediaHtml}</div>
            <div class="media-showcase-foot">
              <div class="sticker-count">${fmt.format(data.topSticker.count)} <span class="muted">РАЗ</span></div>
              <div class="sticker-meta">
                главный амбассадор: <strong>${esc(displayName(sender))}</strong> (${fmt.format(data.topSticker.topSenderCount)})
              </div>
              ${note}
            </div>
          </div>
        `;
      })()
    : "";

  const topGifBlock = data.topGif
    ? (() => {
        const sender = findMemberByIdOrName(
          data.topGif.topSenderId || "",
          data.topGif.topSender || ""
        );
        const imgSrc = custom.topGifImage || (data.topGif.isFileIncluded ? data.topGif.file : "");
        const isVideo = imgSrc && /\.(mp4|webm)$/i.test(imgSrc);
        const mediaHtml = imgSrc
          ? isVideo
            ? `<video class="media-stage-el" src="${esc(imgSrc)}" autoplay loop muted playsinline></video>`
            : `<img class="media-stage-el" src="${esc(imgSrc)}" alt="Гифка года" />`
          : `<div class="gif-glyph-lg">GIF</div>`;
        const note = custom.topGifNote
          ? `<div class="sticker-note">${esc(custom.topGifNote)}</div>`
          : "";
        return `
          <div class="media-showcase-card gif-card reveal d3">
            <div class="kicker" style="margin-bottom:10px"><span class="dot"></span>ГИФКА ГОДА</div>
            <div class="media-stage-box gif-stage-box">${mediaHtml}</div>
            <div class="media-showcase-foot">
              <div class="sticker-count">${fmt.format(data.topGif.count)} <span class="muted">РАЗ</span></div>
              <div class="sticker-meta">
                главный амбассадор: <strong>${esc(displayName(sender))}</strong> (${fmt.format(data.topGif.topSenderCount)})
              </div>
              ${note}
            </div>
          </div>
        `;
      })()
    : "";

  if (topStickerBlock || topGifBlock) {
    slidesHTML.push(`
      <section class="slide" data-label="МЕДИА ГОДА">
        <div class="slide-inner">
          <div class="kicker reveal"><span class="dot"></span>08 // МЕДИА АРХИВ</div>
          <h2 class="title-lg reveal d1">СТИКЕР И <span class="accent-red">ГИФКА</span> ГОДА</h2>
          <div class="media-heroes-grid">${topStickerBlock}${topGifBlock}</div>
        </div>
      </section>
    `);
  }

  const reactionsPanel =
    Array.isArray(data.topReactions) && data.topReactions.length
      ? `
          <div class="chart-panel reveal d4">
            <div class="chart-title-row"><span>ТОП РЕАКЦИЙ</span><span>${fmt.format(data.totals.reactions)} ВСЕГО</span></div>
            <div class="premium-emoji-grid">
              ${data.topReactions
                .map((r) => {
                  const media = r.file
                    ? r.isVideo
                      ? `<video class="ce-media" src="${esc(r.file)}" autoplay loop muted playsinline></video>`
                      : `<img class="ce-media" src="${esc(r.file)}" alt="${esc(r.emoji)}" />`
                    : `<span class="em" style="font-size:24px;line-height:1">${esc(r.emoji)}</span>`;
                  return `
                    <div class="ce-tile react-tile">
                      ${media}
                      <span class="ec">${fmt.format(r.count)}</span>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
      : "";

  const customEmojiPanel =
    Array.isArray(data.topCustomEmojis) && data.topCustomEmojis.length
      ? `
          <div class="chart-panel reveal d5">
            <div class="chart-title-row"><span>TG PREMIUM // БЕЗ ПЕРЕСЫЛОК</span><span>ИЗ ВАШИХ СООБЩЕНИЙ</span></div>
            <div class="premium-emoji-grid">
              ${data.topCustomEmojis
                .map((ce) => {
                  const media = ce.isVideo
                    ? `<video class="ce-media" src="${esc(ce.file)}" autoplay loop muted playsinline></video>`
                    : `<img class="ce-media" src="${esc(ce.file)}" alt="${esc(ce.emoji)}" />`;
                  return `
                    <div class="ce-tile">
                      ${media}
                      <span class="ec">${fmt.format(ce.count)}</span>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
      : "";

  const bottomLexicon =
    reactionsPanel || customEmojiPanel
      ? `<div class="sub-panels-grid">${reactionsPanel}${customEmojiPanel}</div>`
      : "";

  slidesHTML.push(`
    <section class="slide" data-label="СЛОВАРЬ">
      <div class="slide-inner">
        <div class="kicker reveal"><span class="dot"></span>09 // ЛЕКСИКОН</div>
        <h2 class="title-lg reveal d1">СЛОВАРЬ <span class="accent-red">ГОДА</span></h2>
        <div class="lexicon-grid">
          <div class="chart-panel reveal d2">
            <div class="chart-title-row"><span>ТОП СЛОВ</span><span>БЕЗ ШУМА И ПРЕДЛОГОВ</span></div>
            <div class="chip-grid">${wordChips}</div>
          </div>
          <div class="chart-panel reveal d3">
            <div class="chart-title-row"><span>ТОП ЭМОДЗИ</span><span>ЧАСТОТА</span></div>
            <div class="emoji-grid">${emojiTiles}</div>
          </div>
        </div>
        ${bottomLexicon}
      </div>
    </section>
  `);

  // 09..14: MEMBER DOSSIERS
  data.members.forEach((m, idx) => {
    const buddy = findMemberByIdOrName("", m.topBuddy);
    slidesHTML.push(`
      <section class="slide" data-label="${esc(displayName(m))}">
        <div class="slide-inner">
          <div class="kicker reveal"><span class="dot"></span>ДОСЬЕ 0${idx + 1} / 0${data.members.length}</div>
          <div class="dossier-card reveal d1">
            <div class="dossier-orbit" aria-hidden="true"></div>
            <div class="dossier-left">
              <div class="dossier-rank">РАНГ #${m.rank} · ${m.sharePct}% ЧАТА</div>
              <div class="dossier-name">${esc(displayName(m))}</div>
              <div class="dossier-nick">${esc(displayNick(m))}</div>
            </div>
            <div class="dossier-specs">
              <div class="dspec">
                <div class="dl">СООБЩЕНИЙ</div>
                <div class="dv">${fmt.format(m.messages)}</div>
              </div>
              <div class="dspec">
                <div class="dl">СРЕДНЯЯ ДЛИНА</div>
                <div class="dv">${m.avgChars} симв.</div>
              </div>
              <div class="dspec">
                <div class="dl">НОЧЬЮ (00–05)</div>
                <div class="dv">${m.nightPct}%</div>
              </div>
              <div class="dspec">
                <div class="dl">ГС + КРУЖКИ</div>
                <div class="dv">${fmt.format(m.audioTotal)}</div>
              </div>
              <div class="dspec">
                <div class="dl">КОРОННОЕ СЛОВО</div>
                <div class="dv">${esc(m.topWord)}</div>
              </div>
              <div class="dspec">
                <div class="dl">РЕАКЦИЯ / НАПАРНИК</div>
                <div class="dv dv-inline">
                  ${
                    m.topReaction
                      ? m.topReaction.file
                        ? m.topReaction.isVideo
                          ? `<video class="ce-inline" src="${esc(m.topReaction.file)}" autoplay loop muted playsinline></video>`
                          : `<img class="ce-inline" src="${esc(m.topReaction.file)}" alt="${esc(m.topReaction.emoji)}" />`
                        : `<span>${esc(m.topReaction.emoji)}</span>`
                      : esc(m.topEmoji)
                  }
                  <span>· ${esc(displayName(buddy))}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `);
  });

  // FINAL SLIDE
  slidesHTML.push(`
    <section class="slide" data-label="ФИНАЛ">
      <div class="slide-inner">
        <div class="outro-box">
          <div class="eq-bars reveal" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
          </div>
          <div class="kicker reveal"><span class="dot"></span>END OF ARCHIVE // ${esc(data.year)}</div>
          <h2 class="title-xl reveal d1">${esc(custom.outroTitle || `${data.year} // DONE`).replace(
            String(data.year),
            `<span class="accent-red">${esc(data.year)}</span>`
          )}</h2>
          <p class="outro-text reveal d2">${esc(
            custom.outroText || "С наступающим! Увидимся в чате в новом году."
          )}</p>
          <button class="cta-btn reveal d3" id="restartBtn" type="button">
            <span>СМОТРЕТЬ СНАЧАЛА</span>
            <span>↺</span>
          </button>
        </div>
      </div>
    </section>
  `);

  stage.innerHTML = slidesHTML.join("");
  const slides = Array.from(stage.querySelectorAll(".slide"));

  // Build progress segments
  rail.innerHTML = slides
    .map(
      (s, i) =>
        `<div class="progress-seg" data-idx="${i}" title="${esc(s.dataset.label || "")}"></div>`
    )
    .join("");
  const segs = Array.from(rail.querySelectorAll(".progress-seg"));

  let current = 0;

  function animateCounters(slide) {
    slide.querySelectorAll("[data-count]").forEach((el) => {
      const target = Number(el.dataset.count || 0);
      const decimals = Number(el.dataset.decimals || 0);
      const duration = 900;
      const start = performance.now();

      function tick(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = target * eased;
        el.textContent =
          decimals > 0
            ? val.toLocaleString("ru-RU", {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
              })
            : fmt.format(Math.round(val));
        if (t < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function animateBars(slide) {
    slide.querySelectorAll(".bar-fill[data-width]").forEach((el) => {
      el.style.width = "0%";
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          el.style.width = el.dataset.width;
        });
      });
    });

    slide.querySelectorAll(".cbar[data-height]").forEach((el, i) => {
      el.style.height = "0%";
      setTimeout(() => {
        el.style.height = el.dataset.height;
      }, 80 + i * 22);
    });
  }

  function goTo(index) {
    const next = Math.max(0, Math.min(slides.length - 1, index));
    slides.forEach((s, i) => {
      s.classList.remove("active", "exit-up");
      if (i < next) s.classList.add("exit-up");
    });

    current = next;
    const activeSlide = slides[current];
    activeSlide.classList.add("active");

    segs.forEach((seg, i) => {
      seg.classList.toggle("done", i < current);
      seg.classList.toggle("active", i === current);
    });

    counter.textContent = `${String(current + 1).padStart(2, "0")} / ${String(
      slides.length
    ).padStart(2, "0")}`;

    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === slides.length - 1;

    animateCounters(activeSlide);
    animateBars(activeSlide);
  }

  // Events
  prevBtn.addEventListener("click", () => goTo(current - 1));
  nextBtn.addEventListener("click", () => goTo(current + 1));

  segs.forEach((seg) => {
    seg.addEventListener("click", () => goTo(Number(seg.dataset.idx)));
  });

  const startBtn = document.getElementById("startBtn");
  if (startBtn) startBtn.addEventListener("click", () => goTo(1));

  const restartBtn = document.getElementById("restartBtn");
  if (restartBtn) restartBtn.addEventListener("click", () => goTo(0));

  fsBtn.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
      e.preventDefault();
      goTo(current + 1);
    } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
      e.preventDefault();
      goTo(current - 1);
    } else if (e.key === "Home") {
      goTo(0);
    } else if (e.key === "End") {
      goTo(slides.length - 1);
    }
  });

  // Touch swipe for phones
  let touchX = null;
  stage.addEventListener(
    "touchstart",
    (e) => {
      touchX = e.changedTouches[0]?.clientX ?? null;
    },
    { passive: true }
  );
  stage.addEventListener(
    "touchend",
    (e) => {
      if (touchX === null) return;
      const dx = (e.changedTouches[0]?.clientX ?? touchX) - touchX;
      if (Math.abs(dx) > 48) {
        goTo(dx < 0 ? current + 1 : current - 1);
      }
      touchX = null;
    },
    { passive: true }
  );

  goTo(0);
})();
