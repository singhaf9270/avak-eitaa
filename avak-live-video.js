(() => {
  if (window.__avakLiveVideoCaptions) return;
  window.__avakLiveVideoCaptions = true;

  const VERSION = "v3.0";
  const KEY = "avak_eitaa_pro_settings_v2";
  const RATE = 16000;
  // لینک کانال یا صفحه حمایت را اینجا جایگزین کنید
  const CHANNEL_SUPPORT_URL = "https://eitaa.com/";

  let url = null, root = null, video = null, caption = null, status = null, button = null;
  let ctx = null, source = null, processor = null, active = null;
  let asr = null, sessionStartVideoTime = 0, lastEventTime = 0, partialText = "";
  let segments = [], rafId = null, seekingResetTimer = null;

  const fa = () => document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";
  const L = () => fa()
    ? {
        title: "پخش ویدئو با زیرنویس هوشمند",
        start: "شروع زیرنویس زنده",
        stop: "توقف زیرنویس",
        ready: "ویدئو آماده است؛ برای تولید زیرنویس پخش را آغاز کنید.",
        work: "در حال تشخیص گفتار و ساخت زیرنویس…",
        noCore: "موتور آفلاین TinyASR بارگذاری نشده است. فایل avak-core.js را بررسی کنید.",
        error: "خطا در دریافت زیرنویس",
        paused: "مکث ویدئو",
        loading: "بارگذاری مدل آفلاین…",
        supportBadge: "پروژه رایگان و متن‌باز",
        supportTitle: "از ادامه توسعه آواک حمایت کنید",
        supportDesc: "با عضویت در کانال و معرفی این ابزار به دوستانتان، به ساخت قابلیت‌های جدید و رایگان کمک می‌کنید.",
        supportBtn: "حمایت و عضویت در کانال",
      }
    : {
        title: "Video player with live captions",
        start: "Start live captions",
        stop: "Stop captions",
        ready: "Video ready. Press play to generate captions.",
        work: "Recognizing speech and generating captions…",
        noCore: "Offline TinyASR core is not loaded. Check avak-core.js.",
        error: "Caption request failed",
        paused: "Video paused",
        loading: "Loading offline model…",
        supportBadge: "Free & Open Project",
        supportTitle: "Support Avak Development",
        supportDesc: "Join our channel and share this tool with friends to help keep new features free for everyone.",
        supportBtn: "Join & Support Channel",
      };

  const cfg = () => {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}"); }
    catch { return {}; }
  };

  function setStatus(s) {
    if (status) status.textContent = "● " + s;
  }

  function isVideoFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith("video/")) return true;
    return /\.(mp4|webm|mov|m4v|mkv|avi)$/i.test(file.name || "");
  }

  function findMountTarget() {
    const host =
      document.querySelector(".av-file-hero") ||
      document.querySelector('[class*="file-hero"]') ||
      document.querySelector("#root") ||
      document.body;
    const drop = host && (host.querySelector(".av-dropzone") || host.querySelector('[class*="dropzone"]'));
    return { host, drop };
  }

  async function ensureCore() {
    if (window.AvakWebCore?.WebModelManager && window.AvakWebCore?.WebTinyAsr) return true;
    await new Promise((resolve) => {
      const existing = document.querySelector('script[src*="avak-core.js"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => resolve(), { once: true });
        setTimeout(resolve, 1500);
        return;
      }
      const s = document.createElement("script");
      s.src = "./avak-core.js?v=3";
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
    return !!(window.AvakWebCore?.WebModelManager && window.AvakWebCore?.WebTinyAsr);
  }

  function cleanup() {
    stopAudio();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (seekingResetTimer) clearTimeout(seekingResetTimer);
    seekingResetTimer = null;
    if (video) {
      try { video.pause(); video.removeAttribute("src"); video.load(); } catch {}
    }
    if (url) URL.revokeObjectURL(url);
    url = null; active = null; segments = []; partialText = "";
    if (root) root.remove();
    root = video = caption = status = button = null;
  }

  function mount(file) {
    cleanup();
    if (!isVideoFile(file)) return;
    const { host, drop } = findMountTarget();
    if (!host) return;

    const t = L();
    root = document.createElement("section");
    root.className = "av-live-video-card";
    root.innerHTML =
      '<div class="av-live-video-head">' +
        '<div class="av-live-title-wrap">' +
          '<strong>' + t.title + '</strong>' +
          '<span class="av-live-version-pill">' + VERSION + '</span>' +
        '</div>' +
        '<span class="av-live-video-state">● ' + t.ready + '</span>' +
      '</div>' +
      '<div class="av-live-video-frame">' +
        '<video class="av-live-video" controls playsinline preload="metadata"></video>' +
        '<div class="av-live-caption" aria-live="polite"></div>' +
      '</div>' +
      '<div class="av-live-video-actions">' +
        '<button type="button" class="av-btn av-btn-primary av-live-caption-toggle">' + t.start + '</button>' +
        '<span class="av-live-video-hint"></span>' +
      '</div>' +
      '<div class="av-support-card">' +
        '<div class="av-support-glow" aria-hidden="true"></div>' +
        '<div class="av-support-body">' +
          '<div class="av-support-badge-row">' +
            '<span class="av-support-icon-wrap" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>' +
            '</span>' +
            '<div class="av-support-copy">' +
              '<span class="av-support-chip">' + t.supportBadge + '</span>' +
              '<strong>' + t.supportTitle + '</strong>' +
              '<p>' + t.supportDesc + '</p>' +
            '</div>' +
          '</div>' +
          '<a class="av-support-cta" href="' + CHANNEL_SUPPORT_URL + '" target="_blank" rel="noopener noreferrer">' +
            '<span>' + t.supportBtn + '</span>' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>' +
          '</a>' +
        '</div>' +
      '</div>';

    if (drop && drop.parentNode) {
      drop.insertAdjacentElement("afterend", root);
    } else {
      host.appendChild(root);
    }

    video = root.querySelector("video");
    caption = root.querySelector(".av-live-caption");
    status = root.querySelector(".av-live-video-state");
    button = root.querySelector(".av-live-caption-toggle");

    url = URL.createObjectURL(file);
    video.src = url;

    button.addEventListener("click", toggle);
    video.addEventListener("seeking", onSeek);
    video.addEventListener("pause", () => { if (active) setStatus(L().paused); });
    video.addEventListener("play", () => { if (active) { setStatus(L().work); startRaf(); } });
  }

  function onSeek() {
    if (!active || !asr || !video) return;
    clearTimeout(seekingResetTimer);
    seekingResetTimer = setTimeout(() => {
      partialText = "";
      sessionStartVideoTime = video.currentTime || 0;
      lastEventTime = sessionStartVideoTime;
      asr.stop();
      asr.start(active.language);
    }, 180);
  }

  async function toggle() {
    if (active) {
      active = null;
      stopAudio();
      button.textContent = L().start;
      setStatus(L().ready);
      return;
    }

    const hint = root && root.querySelector(".av-live-video-hint");
    if (hint) hint.textContent = "";

    const ok = await ensureCore();
    if (!ok) {
      if (hint) hint.textContent = L().noCore;
      return;
    }

    const core = window.AvakWebCore;
    const c = cfg();
    const lang = c.language || "fa";
    active = { language: lang };
    button.textContent = L().stop;
    setStatus(L().loading);

    try {
      const mgr = new core.WebModelManager();
      const bundle = await mgr.loadAssetsForLang(lang, ({ label, percent }) => {
        setStatus(`${label} (${percent}%)`);
      });

      const cloneBuf = (ab) => ab.slice(0);
      asr = new core.WebTinyAsr();
      asr.onEvent = (ev) => {
        if (!active || !video) return;
        const nowT = video.currentTime || 0;
        if (ev.type === "partial") {
          partialText = ev.text || "";
        } else if (ev.type === "commit" || ev.type === "replace") {
          const text = String(ev.text || "").trim();
          partialText = "";
          if (text) {
            const start = Math.max(sessionStartVideoTime, lastEventTime);
            const end = Math.max(start + 0.8, nowT + 0.35);
            segments.push({ start, end, text });
            lastEventTime = end;
          }
        } else if (ev.type === "error") {
          setStatus(L().error + ": " + ev.message);
        }
      };

      await asr.load({
        wasm: cloneBuf(bundle.wasm),
        model: cloneBuf(bundle.model),
        vad: cloneBuf(bundle.vad),
        key: bundle.key,
      });

      sessionStartVideoTime = video.currentTime || 0;
      lastEventTime = sessionStartVideoTime;
      asr.start(lang);
      await startAudio();
      setStatus(L().work);
      startRaf();
    } catch (e) {
      active = null;
      stopAudio();
      button.textContent = L().start;
      setStatus(L().error + ": " + (e?.message || e));
    }
  }

  async function startAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw Error("Web Audio unavailable");
    ctx = new AC();
    await ctx.resume();
    source = ctx.createMediaElementSource(video);
    processor = ctx.createScriptProcessor(4096, 2, 1);
    source.connect(processor);
    processor.connect(ctx.destination);
    let ratioAccum = 0;

    processor.onaudioprocess = (e) => {
      if (!active || !asr || !video || video.paused || video.ended) return;
      const a = e.inputBuffer.getChannelData(0);
      const b = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : a;
      const out = e.outputBuffer.getChannelData(0);
      for (let i = 0; i < out.length; i++) out[i] = a[i];

      const ratio = ctx.sampleRate / RATE;
      const samples = [];
      for (let i = 0; i < a.length; i++) {
        ratioAccum += 1;
        if (ratioAccum >= ratio) {
          ratioAccum -= ratio;
          samples.push((a[i] + b[i]) * 0.5);
        }
      }
      if (samples.length) asr.push(Float32Array.from(samples));
    };
  }

  function stopAudio() {
    if (processor) {
      processor.onaudioprocess = null;
      try { processor.disconnect(); } catch {}
    }
    if (source) {
      try { source.disconnect(); } catch {}
    }
    if (ctx) ctx.close().catch(() => {});
    if (asr) {
      try { asr.stop(); asr.dispose(); } catch {}
      asr = null;
    }
    processor = source = ctx = null;
  }

  function startRaf() {
    if (rafId) cancelAnimationFrame(rafId);
    const tick = () => {
      render();
      if (active && video && !video.paused && !video.ended) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function render() {
    if (!video || !caption) return;
    const t = video.currentTime || 0;
    const seg = segments.find((x) => t >= x.start && t <= x.end + 0.4);
    caption.textContent = seg ? seg.text : (active && !video.paused ? partialText : "");
  }

  const style = document.createElement("style");
  style.textContent = `
    .av-live-video-card {
      margin: 16px 0;
      padding: 16px;
      border: 1px solid var(--av-border, rgba(148, 163, 184, .22));
      border-radius: 20px;
      background: var(--av-card-bg, rgba(100, 116, 139, .06));
      direction: inherit;
    }
    .av-live-video-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }
    .av-live-title-wrap {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .av-live-video-head strong {
      font-size: 14.5px;
    }
    .av-live-version-pill {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(59, 130, 246, .14);
      color: #3b82f6;
      border: 1px solid rgba(59, 130, 246, .28);
      letter-spacing: .2px;
    }
    .av-live-video-state {
      font-size: 11px;
      color: var(--av-muted, #94a3b8);
    }
    .av-live-video-frame {
      position: relative;
      overflow: hidden;
      border-radius: 14px;
      background: #05070c;
      aspect-ratio: 16/9;
    }
    .av-live-video {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      background: #05070c;
    }
    .av-live-caption {
      position: absolute;
      left: 5%;
      right: 5%;
      bottom: 12%;
      min-height: 0;
      text-align: center;
      color: #fff;
      font-size: clamp(16px, 2.7vw, 25px);
      font-weight: 750;
      line-height: 1.55;
      text-shadow: 0 2px 3px #000, 0 3px 12px #000;
      background: rgba(0, 0, 0, .58);
      border-radius: 8px;
      padding: 4px 10px;
      pointer-events: none;
      white-space: pre-wrap;
    }
    .av-live-caption:empty {
      display: none;
    }
    .av-live-video-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-top: 12px;
    }
    .av-live-video-hint {
      font-size: 11px;
      line-height: 1.7;
      color: var(--av-muted, #94a3b8);
    }

    /* کارت پیشرفته حمایت از کانال */
    .av-support-card {
      position: relative;
      overflow: hidden;
      margin-top: 16px;
      padding: 16px 18px;
      border-radius: 16px;
      border: 1px solid rgba(59, 130, 246, .26);
      background: linear-gradient(135deg, rgba(37, 99, 235, .10) 0%, rgba(16, 185, 129, .08) 55%, rgba(236, 72, 153, .08) 100%);
      box-shadow: 0 8px 24px rgba(15, 23, 42, .08);
    }
    .av-support-glow {
      position: absolute;
      inset-inline-start: -40px;
      top: -40px;
      width: 140px;
      height: 140px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(59, 130, 246, .22), transparent 70%);
      pointer-events: none;
    }
    .av-support-body {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .av-support-badge-row {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 220px;
      flex: 1;
    }
    .av-support-icon-wrap {
      width: 44px;
      height: 44px;
      border-radius: 14px;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      color: #f43f5e;
      background: linear-gradient(135deg, rgba(244, 63, 94, .16), rgba(251, 113, 133, .10));
      border: 1px solid rgba(244, 63, 94, .28);
      box-shadow: 0 6px 16px rgba(244, 63, 94, .14);
    }
    .av-support-copy {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .av-support-chip {
      align-self: flex-start;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(16, 185, 129, .14);
      color: #10b981;
      border: 1px solid rgba(16, 185, 129, .24);
    }
    .av-support-copy strong {
      font-size: 14px;
      font-weight: 800;
      letter-spacing: -.1px;
    }
    .av-support-copy p {
      margin: 0;
      font-size: 11.5px;
      line-height: 1.7;
      color: var(--av-muted, #94a3b8);
    }
    .av-support-cta {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: 12px;
      font-size: 12.5px;
      font-weight: 700;
      color: #fff;
      text-decoration: none;
      background: linear-gradient(135deg, #2563eb, #4f46e5);
      box-shadow: 0 8px 20px rgba(37, 99, 235, .30);
      transition: transform .18s ease, box-shadow .18s ease, filter .18s ease;
      white-space: nowrap;
    }
    .av-support-cta:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 24px rgba(37, 99, 235, .38);
      filter: brightness(1.06);
    }
    .av-support-cta:active {
      transform: translateY(0);
    }
    html[dir="rtl"] .av-support-cta svg {
      transform: rotate(180deg);
    }
    @media (max-width: 600px) {
      .av-support-body {
        flex-direction: column;
        align-items: stretch;
      }
      .av-support-cta {
        width: 100%;
      }
    }
  `;
  document.head.appendChild(style);

  const observer = new MutationObserver(() => {
    const input = document.querySelector('input[type="file"]');
    if (input && !input.__avakLiveBound) {
      input.__avakLiveBound = true;
      input.addEventListener("change", () => {
        const f = input.files && input.files[0];
        if (f) mount(f);
      });
    }
    const drop = document.querySelector(".av-dropzone") || document.querySelector('[class*="dropzone"]');
    if (drop && !drop.__avakLiveDrop) {
      drop.__avakLiveDrop = true;
      drop.addEventListener("drop", (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) setTimeout(() => mount(f), 100);
      });
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("beforeunload", cleanup);
})();
