(() => {
  if (window.__avakLiveVideoCaptions) return;
  window.__avakLiveVideoCaptions = true;

  const SETTINGS_KEY = "avak_eitaa_pro_settings_v2";
  const PREFS_KEY = "avak_live_video_prefs_v1";
  const RATE = 16000;

  let currentFile = null;
  let currentFileSig = "";
  let mountSeq = 0;
  let objectUrl = null;
  let root = null;
  let frame = null;
  let video = null;
  let captionBox = null;
  let captionSpan = null;
  let statusBadge = null;
  let statusTextEl = null;
  let toggleBtn = null;
  let hintEl = null;
  let progressWrap = null;
  let progressFill = null;
  let progressText = null;
  let eqBars = [];
  let transcriptList = null;
  let transcriptCount = null;
  let livePreviewRow = null;
  let livePreviewTime = null;
  let livePreviewBody = null;
  let engineSelect = null;
  let langSelect = null;
  let ccBtn = null;
  let modeBtn = null;
  let fsBtn = null;
  let textTrack = null;

  let decodedFeeder = null;
  let liveTap = null;
  let usingDecodedFeeder = false;
  let asr = null;
  let active = null; // { mode: 'offline'|'api', language, profile }
  let busy = false;
  let isSeeking = false;
  let segments = []; // [{ id, start, end, text, cue }]
  let nextSegId = 1;

  // Monotonic non-jittering live caption state
  let lockedPartialWords = [];
  let partialText = "";
  let speechStartTime = null;
  let lastCommittedText = "";
  let lastCommittedUntil = 0;
  let lastRenderedKey = "";
  let lastRenderedSegId = null;
  let lastHighlightedWord = -1;
  let renderTimer = null;
  let seekTimer = null;
  let userScrolledTranscript = false;
  let lastEqUpdate = 0;
  let currentHighlightedId = null;

  // API streaming buffer state
  let apiSamples = [];
  let apiChunkStartTime = 0;
  let apiSilenceFrames = 0;
  let apiQueue = [];
  let apiBusy = false;
  const INITIAL_PREBUFFER_SECONDS = 25;
  let isPrebuffering = false;
  let prebufferCursor = 0;
  let prebufferCommittedUntil = 0;

  const isFa = () => document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";

  const T = () => isFa() ? {
    title: "پلیر ویدئو و زیرنویس همزمان",
    liveBadge: "زنده",
    start: "شروع زیرنویس زنده",
    stop: "توقف زیرنویس",
    loading: "در حال آماده‌سازی موتور گفتار…",
    extracting: "در حال آماده‌سازی صدای ویدئو…",
    buffering: "در حال ساخت بافر اولیه زیرنویس (۲۵ ثانیه)…",
    prebufferUnavailable: "برای این فایل امکان آماده‌سازی پیش‌نگر وجود ندارد؛ زیرنویس به‌صورت زنده پردازش می‌شود.",
    ready: "آماده — برای نمایش همزمان زیرنویس، دکمه شروع را بزنید.",
    listening: "در حال تشخیص گفتار و نمایش زنده زیرنویس…",
    paused: "پخش متوقف است (برای ادامه، ویدئو را پخش کنید)",
    ended: "پخش ویدئو به پایان رسید",
    noCore: "موتور آفلاین TinyASR بارگذاری نشد. فایل avak-core.js را بررسی کنید.",
    noApi: "پروفایل API تنظیم نشده است. حالت آفلاین را انتخاب کنید یا در تنظیمات API وارد کنید.",
    error: "خطا",
    engineOffline: "TinyASR",
    engineShenava: "شنوا (فارسی)",
    engineApi: "سرویس API",
    langFa: "فارسی",
    langEn: "انگلیسی",
    langBi: "دوزبانه",
    transcriptTitle: "متن زنده و زمان‌بندی‌شده",
    transcriptEmpty: "با شروع پخش ویدئو، جملات تشخیص داده‌شده همراه با زمان دقیق اینجا ظاهر می‌شوند. با کلیک روی هر جمله می‌توانید به همان لحظه از ویدئو بروید.",
    copy: "کپی متن",
    copied: "کپی شد ✓",
    srt: "دانلود SRT",
    vtt: "دانلود VTT",
    clear: "پاک‌سازی",
    ccOn: "زیرنویس فعال",
    ccOff: "زیرنویس پنهان",
    modeStable: "پایدار",
    modeFinal: "قطعی",
    modeStableTip: "حالت پایدار: کلمات بدون اصلاح و پرش فقط اضافه می‌شوند (برای تغییر به حالت فقط جملات قطعی کلیک کنید)",
    modeFinalTip: "حالت فقط قطعی: فقط جملات کامل و نهایی نمایش داده می‌شوند (صفر اصلاح)",
    fullscreen: "تمام‌صفحه با زیرنویس",
    styleCycle: "تغییر پس‌زمینه زیرنویس",
    close: "بستن پلیر",
    lines: "خط",
    autoplayHint: "برای شروع تشخیص گفتار، دکمه پخش ویدئو را بزنید.",
    downloading: "در حال دانلود",
  } : {
    title: "Video Player & Live Subtitles",
    liveBadge: "LIVE",
    start: "Start Live Subtitles",
    stop: "Stop Subtitles",
    loading: "Preparing speech engine…",
    extracting: "Preparing video audio track…",
    buffering: "Preparing the initial 25-second subtitle buffer…",
    prebufferUnavailable: "Pre-buffering is unavailable for this file; subtitles will be processed live.",
    ready: "Ready — click Start for real-time captions.",
    listening: "Recognizing speech & showing live captions…",
    paused: "Video paused (press play to continue)",
    ended: "Video playback ended",
    noCore: "Offline TinyASR core failed to load. Check avak-core.js.",
    noApi: "API profile is not configured. Switch to Offline mode or configure API in Settings.",
    error: "Error",
    engineOffline: "TinyASR",
    engineShenava: "Shenava (Persian)",
    engineApi: "API Mode",
    langFa: "Persian",
    langEn: "English",
    langBi: "Bilingual",
    transcriptTitle: "Live Timestamped Transcript",
    transcriptEmpty: "Recognized sentences with timestamps appear here as the video plays. Click any line to jump to that moment.",
    copy: "Copy",
    copied: "Copied ✓",
    srt: "SRT",
    vtt: "VTT",
    clear: "Clear",
    ccOn: "Captions On",
    ccOff: "Captions Hidden",
    modeStable: "Locked",
    modeFinal: "Final",
    modeStableTip: "Locked mode: words only append forward without annoying rewrites (click to switch to Final-only)",
    modeFinalTip: "Final-only mode: shows only completed sentences (zero rewrites)",
    fullscreen: "Fullscreen with captions",
    styleCycle: "Switch caption style",
    close: "Close player",
    lines: "lines",
    autoplayHint: "Press play on the video to start speech recognition.",
    downloading: "Downloading",
  };

  function fileSignature(f) {
    return f ? `${f.name || ""}:${f.size || 0}:${f.lastModified || 0}` : "";
  }

  function readAppSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"); }
    catch { return {}; }
  }

  function readPrefs() {
    const def = { ccVisible: true, fontScale: 1, styleMode: "glass", captionMode: "final", engine: null, lang: null };
    try { return Object.assign(def, JSON.parse(localStorage.getItem(PREFS_KEY) || "{}")); }
    catch { return def; }
  }

  function savePrefs(patch) {
    const next = Object.assign(readPrefs(), patch);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch {}
    return next;
  }

  function isVideoFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith("video/")) return true;
    return /\.(mp4|webm|mov|m4v|mkv|avi|ogv|3gp)$/i.test(file.name || "");
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function formatTimestamp(sec, sep) {
    const totalMs = Math.max(0, Math.round((sec || 0) * 1000));
    const ms = totalMs % 1000;
    const totalSec = Math.floor(totalMs / 1000);
    const s = totalSec % 60;
    const m = Math.floor(totalSec / 60) % 60;
    const h = Math.floor(totalSec / 3600);
    const pad = (n, w = 2) => String(n).padStart(w, "0");
    return `${pad(h)}:${pad(m)}:${pad(s)}${sep}${pad(ms, 3)}`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setStatus(text, state = "idle") {
    if (statusTextEl && statusTextEl.textContent !== text) {
      statusTextEl.textContent = text;
    }
    if (statusBadge && statusBadge.dataset.state !== state) {
      statusBadge.dataset.state = state;
    }
  }

  function setHint(text, isError = false) {
    if (!hintEl) return;
    hintEl.textContent = text || "";
    hintEl.classList.toggle("is-error", !!isError);
  }

  function setProgress(show, percent = 0, label = "") {
    if (!progressWrap) return;
    progressWrap.hidden = !show;
    if (progressFill) progressFill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
    if (progressText) progressText.textContent = label ? `${label} (${percent}%)` : `${percent}%`;
  }

  function updateEqualizer(rms) {
    if (!eqBars.length) return;
    const now = performance.now();
    if (rms > 0 && now - lastEqUpdate < 110) return;
    lastEqUpdate = now;
    const level = Math.min(1, Math.pow(rms * 7.5, 0.72));
    const weights = [0.65, 1.0, 0.85, 0.55];
    const playing = !!(active && !isSeeking && video && !video.paused && !video.ended);
    for (let i = 0; i < eqBars.length; i++) {
      const scale = playing ? Math.max(0.2, Math.min(1, level * weights[i] * (0.85 + Math.random() * 0.3))) : 0.2;
      eqBars[i].style.transform = `scaleY(${scale.toFixed(2)})`;
    }
  }

  async function ensureCore() {
    if (window.AvakWebCore?.WebModelManager && window.AvakWebCore?.WebTinyAsr && window.AvakWebCore?.WebDecodedAudioFeeder) {
      return true;
    }
    await new Promise((resolve) => {
      const existing = document.querySelector('script[src*="avak-core.js"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => resolve(), { once: true });
        setTimeout(resolve, 1500);
        return;
      }
      const s = document.createElement("script");
      s.src = "./avak-core.js?v=1.1.3";
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
    return !!(window.AvakWebCore?.WebModelManager && window.AvakWebCore?.WebTinyAsr);
  }

  function findMountTarget() {
    const host =
      document.querySelector(".av-file-hero") ||
      document.querySelector('[class*="file-hero"]') ||
      document.querySelector("main") ||
      document.querySelector("#root");
    const drop = host && (host.querySelector(".av-dropzone") || host.querySelector('[class*="dropzone"]'));
    return { host, drop };
  }

  function attachRootToDom() {
    if (!root) return false;
    if (document.body.contains(root)) return true;
    const { host, drop } = findMountTarget();
    if (!host) return false;
    if (drop && drop.parentNode) {
      drop.insertAdjacentElement("afterend", root);
    } else {
      host.appendChild(root);
    }
    return true;
  }

  function applyCaptionPreferences() {
    const prefs = readPrefs();
    const t = T();
    if (!captionBox) return;
    captionBox.classList.toggle("is-hidden", !prefs.ccVisible);
    captionBox.dataset.style = prefs.styleMode || "glass";
    captionBox.style.setProperty("--av-cap-scale", String(prefs.fontScale || 1));
    if (ccBtn) {
      ccBtn.classList.toggle("is-active", !!prefs.ccVisible);
      ccBtn.title = prefs.ccVisible ? t.ccOn : t.ccOff;
    }
    if (modeBtn) {
      const isFinal = prefs.captionMode === "final";
      modeBtn.textContent = isFinal ? t.modeFinal : t.modeStable;
      modeBtn.title = isFinal ? t.modeFinalTip : t.modeStableTip;
      modeBtn.classList.toggle("is-active", isFinal);
    }
    // Captions are drawn by the custom overlay inside the fullscreen stage.
    // Keep the native browser track hidden to prevent duplicate subtitle layers.
    if (textTrack) textTrack.mode = "hidden";
  }

  function ensureNativeTrack() {
    if (!video || textTrack) return;
    try {
      textTrack = video.addTextTrack("subtitles", isFa() ? "زیرنویس زنده آواک" : "Avak Live Subtitles", isFa() ? "fa" : "en");
      textTrack.mode = "hidden";
    } catch {
      textTrack = null;
    }
  }

  function addCueToTrack(seg) {
    if (!textTrack || typeof VTTCue === "undefined") return;
    try {
      const start = Math.max(0, seg.start);
      const end = Math.max(start + 1.8, seg.end);
      const cue = new VTTCue(start, end, seg.text);
      textTrack.addCue(cue);
      seg.cue = cue;
    } catch {}
  }

  function clearNativeTrack() {
    if (!textTrack || !textTrack.cues) return;
    try {
      while (textTrack.cues.length > 0) {
        textTrack.removeCue(textTrack.cues[0]);
      }
    } catch {}
  }

  function clearLivePartial() {
    lockedPartialWords = [];
    partialText = "";
    speechStartTime = null;
    renderLivePreviewRow();
  }

  /**
   * Monotonic Forward-Only Stabilizer:
   * - Prefers TinyASR's confirmed `stableText` (`e.open`), ignoring speculative flickering `e.tail`.
   * - NEVER modifies or erases already-displayed words — new words only append forward!
   */
  function updateMonotonicPartial(ev) {
    const mode = readPrefs().captionMode || "stable";
    if (mode === "final") {
      // Even in final-only mode, use the first ASR partial to anchor sentence timing.
      if (speechStartTime == null) {
        const audioTime = Number.isFinite(asr?.lastProcessedTimeSec) ? asr.lastProcessedTimeSec : (video ? video.currentTime || 0 : 0);
        speechStartTime = Math.max(0, audioTime - 1.1);
      }
      if (partialText) clearLivePartial();
      return;
    }

    const stableStr = String(ev.stableText || "").trim();
    const fullStr = String(ev.text || "").trim();

    let candidateWords = [];
    if (stableStr) {
      candidateWords = stableStr.split(/\s+/).filter(Boolean);
    } else if (fullStr) {
      // Hold back the trailing speculative word when `open` hasn't confirmed yet
      const all = fullStr.split(/\s+/).filter(Boolean);
      if (all.length >= 3) {
        candidateWords = all.slice(0, all.length - 1);
      }
    }

    if (!candidateWords.length) return;

    // Strictly monotonic: NEVER shorten or rewrite locked words — only append newly confirmed words
    if (candidateWords.length > lockedPartialWords.length) {
      const added = candidateWords.slice(lockedPartialWords.length);
      lockedPartialWords = lockedPartialWords.concat(added);
      const nextText = lockedPartialWords.join(" ").trim();
      if (nextText !== partialText) {
        if (!partialText && speechStartTime == null) {
          speechStartTime = Math.max(0, (video ? video.currentTime : 0) - 0.35);
        }
        partialText = nextText;
        renderLivePreviewRow();
        renderCaptions();
      }
    }
  }

  function renderLivePreviewRow() {
    if (!transcriptList) return;
    const t = T();
    if (transcriptCount) {
      transcriptCount.textContent = `${segments.length} ${t.lines}`;
    }

    if (!segments.length && !partialText) {
      if (!transcriptList.querySelector(".av-tr-empty")) {
        transcriptList.innerHTML = `<div class="av-tr-empty">${escapeHtml(t.transcriptEmpty)}</div>`;
      }
      livePreviewRow = livePreviewTime = livePreviewBody = null;
      return;
    }

    const empty = transcriptList.querySelector(".av-tr-empty");
    if (empty) empty.remove();

    if (partialText) {
      if (!livePreviewRow || !transcriptList.contains(livePreviewRow)) {
        livePreviewRow = document.createElement("div");
        livePreviewRow.className = "av-tr-row av-tr-live-row";
        livePreviewTime = document.createElement("span");
        livePreviewTime.className = "av-tr-time av-tr-time-live";
        const textWrap = document.createElement("span");
        textWrap.className = "av-tr-text";
        livePreviewBody = document.createElement("span");
        const caret = document.createElement("span");
        caret.className = "av-tr-caret";
        textWrap.appendChild(livePreviewBody);
        textWrap.appendChild(caret);
        livePreviewRow.appendChild(livePreviewTime);
        livePreviewRow.appendChild(textWrap);
        transcriptList.appendChild(livePreviewRow);
      }
      livePreviewTime.textContent = formatTime(speechStartTime != null ? speechStartTime : (video ? video.currentTime : 0));
      livePreviewBody.textContent = partialText;
      if (!userScrolledTranscript) {
        transcriptList.scrollTop = transcriptList.scrollHeight;
      }
    } else if (livePreviewRow) {
      livePreviewRow.remove();
      livePreviewRow = livePreviewTime = livePreviewBody = null;
    }
  }

  function appendTranscriptRow(seg) {
    if (!transcriptList) return;
    const empty = transcriptList.querySelector(".av-tr-empty");
    if (empty) empty.remove();

    const row = document.createElement("button");
    row.type = "button";
    row.className = "av-tr-row";
    row.dataset.segId = String(seg.id);

    const timeEl = document.createElement("span");
    timeEl.className = "av-tr-time";
    timeEl.textContent = formatTime(seg.start);

    const textEl = document.createElement("span");
    textEl.className = "av-tr-text";
    textEl.textContent = seg.text;

    row.appendChild(timeEl);
    row.appendChild(textEl);

    row.addEventListener("click", () => {
      if (!video) return;
      video.currentTime = Math.max(0, seg.start);
      if (video.paused) video.play().catch(() => {});
      renderCaptions();
    });

    if (livePreviewRow && transcriptList.contains(livePreviewRow)) {
      transcriptList.insertBefore(row, livePreviewRow);
    } else {
      transcriptList.appendChild(row);
    }

    if (transcriptCount) {
      transcriptCount.textContent = `${segments.length} ${T().lines}`;
    }
    if (!userScrolledTranscript) {
      transcriptList.scrollTop = transcriptList.scrollHeight;
    }
  }

  function highlightActiveRow(segId) {
    if (!transcriptList || segId === currentHighlightedId) return;
    if (currentHighlightedId != null) {
      const prev = transcriptList.querySelector(`.av-tr-row[data-seg-id="${currentHighlightedId}"]`);
      if (prev) prev.classList.remove("is-current");
    }
    currentHighlightedId = segId;
    if (segId != null) {
      const el = transcriptList.querySelector(`.av-tr-row[data-seg-id="${segId}"]`);
      if (el) el.classList.add("is-current");
    }
  }

  function findSegmentAt(t) {
    for (let i = segments.length - 1; i >= 0; i--) {
      const s = segments[i];
      if (t >= s.start - 0.15 && t <= s.end + 0.5) {
        return s;
      }
    }
    return null;
  }

  function renderCaptions() {
    if (!video || !captionBox || !captionSpan) return;
    const t = video.currentTime || 0;
    // Show finalized, timestamped sentences only; never render partial hypotheses.
    const seg = isPrebuffering ? null : findSegmentAt(t);
    const activeSegId = seg ? seg.id : null;
    highlightActiveRow(activeSegId);

    const renderKey = seg ? `${seg.id}:${seg.text}` : "";
    if (renderKey !== lastRenderedKey) {
      lastRenderedKey = renderKey;
      lastRenderedSegId = seg ? seg.id : null;
      lastHighlightedWord = -1;
      if (!seg) {
        captionSpan.textContent = "";
        captionBox.classList.remove("has-text", "is-partial");
      } else {
        let wordIndex = 0;
        captionSpan.innerHTML = seg.text.split(/(\s+)/).map((part) => {
          if (!part) return "";
          if (/^\s+$/.test(part)) return escapeHtml(part);
          return `<span class="av-cap-word" data-word-index="${wordIndex++}">${escapeHtml(part)}</span>`;
        }).join("");
        captionBox.classList.add("has-text");
        captionBox.classList.remove("is-partial");
      }
    }

    if (seg && lastRenderedSegId === seg.id) {
      const words = captionSpan.querySelectorAll(".av-cap-word");
      if (words.length) {
        // Word timing is estimated evenly across the finalized sentence interval.
        const duration = Math.max(0.5, seg.end - seg.start);
        const progress = Math.max(0, Math.min(0.999, (t - seg.start) / duration));
        const activeWord = Math.min(words.length - 1, Math.floor(progress * words.length));
        if (activeWord !== lastHighlightedWord) {
          words.forEach((word, index) => word.classList.toggle("is-current", index === activeWord));
          lastHighlightedWord = activeWord;
        }
      }
    }
  }

  function startRenderLoop() {
    if (renderTimer) return;
    renderCaptions();
    renderTimer = setInterval(() => {
      if (!video || video.paused || video.ended) {
        stopRenderLoop();
        return;
      }
      renderCaptions();
    }, 150);
  }

  function stopRenderLoop() {
    if (renderTimer) {
      clearInterval(renderTimer);
      renderTimer = null;
    }
  }

  function pushCommittedSegment(rawText, startOverride, endOverride) {
    const text = String(rawText || "").trim();
    if (!text) return;
    const nowT = video ? (video.currentTime || 0) : 0;

    const prevEnd = segments.length > 0 ? segments[segments.length - 1].end : 0;
    const start = startOverride != null
      ? Math.max(0, startOverride)
      : Math.max(0, speechStartTime != null ? speechStartTime : Math.max(Math.min(prevEnd, nowT), nowT - 1.5));
    const end = endOverride != null
      ? Math.max(start + 0.9, endOverride)
      : Math.max(start + 1.1, nowT + 0.35);

    // Avoid duplicate segments when user seeks back over already-transcribed video
    const duplicate = segments.find((s) => Math.abs(s.start - start) < 2.2 && (s.text === text || s.text.includes(text)));
    if (duplicate) {
      lastCommittedText = duplicate.text;
      lastCommittedUntil = performance.now() + Math.max(2600, Math.min(5800, duplicate.text.length * 70));
      clearLivePartial();
      renderCaptions();
      return;
    }

    const seg = { id: nextSegId++, start, end, text, cue: null };
    segments.push(seg);
    addCueToTrack(seg);
    appendTranscriptRow(seg);

    lastCommittedText = text;
    lastCommittedUntil = performance.now() + Math.max(2800, Math.min(6200, text.length * 72));
    clearLivePartial();
    renderCaptions();
  }

  function handleAsrEvent(ev) {
    if (!active || !video || isSeeking) return;

    if (ev.type === "partial") {
      // Keep a timestamp anchor even while the initial buffer hides partial text.
      if (isPrebuffering && speechStartTime == null) {
        speechStartTime = Math.max(prebufferCommittedUntil, prebufferCursor - 1.1, 0);
      } else if (!isPrebuffering) {
        updateMonotonicPartial(ev);
      }
    } else if (ev.type === "commit") {
      // Finalize cleanly — locked forever once committed!
      const finalTxt = String(ev.text || "").trim();
      if (finalTxt) {
        const audioEnd = Number.isFinite(asr?.lastProcessedTimeSec)
          ? asr.lastProcessedTimeSec
          : (isPrebuffering ? prebufferCursor : (video.currentTime || 0));
        const fallbackStart = Math.max(0, audioEnd - 2.8);
        const start = speechStartTime != null
          ? Math.min(audioEnd - 0.35, speechStartTime)
          : Math.max(prebufferCommittedUntil, fallbackStart);
        const end = Math.max(start + 0.6, audioEnd);
        prebufferCommittedUntil = end;
        pushCommittedSegment(finalTxt, start, end);
      } else {
        clearLivePartial();
      }
    } else if (ev.type === "replace") {
      // NEVER retroactively mutate already-committed sentences (stops annoying text jumping!)
      clearLivePartial();
    } else if (ev.type === "error") {
      setStatus(`${T().error}: ${ev.message}`, "error");
      setHint(ev.message, true);
    }
  }

  // --- API Streaming Mode Helpers ---
  function encodeWav(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeStr = (off, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, samples.length * 2, true);
    let off = 44;
    for (let i = 0; i < samples.length; i++) {
      const x = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(off, x < 0 ? x * 32768 : x * 32767, true);
      off += 2;
    }
    return new Blob([buffer], { type: "audio/wav" });
  }

  function flushApiChunk(force = false) {
    if (!active || active.mode !== "api" || !apiSamples.length) return;
    const totalLen = apiSamples.reduce((a, b) => a + b.length, 0);
    if (!force && totalLen < RATE * 1.2) return;

    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const chunk of apiSamples) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    const startSec = apiChunkStartTime;
    const durationSec = totalLen / RATE;

    const overlapLen = !force && apiSilenceFrames < 3 ? Math.min(totalLen, Math.floor(RATE * 0.2)) : 0;
    apiSamples = overlapLen > 0 ? [merged.slice(totalLen - overlapLen)] : [];
    apiChunkStartTime = video ? Math.max(0, (video.currentTime || 0) - overlapLen / RATE) : startSec + durationSec;
    apiSilenceFrames = 0;

    const rms = window.AvakWebCore.computeRms(merged);
    if (rms < 0.004) return;

    apiQueue.push({ samples: merged, startSec, durationSec });
    processApiQueue();
  }

  async function processApiQueue() {
    if (apiBusy || !active || active.mode !== "api") return;
    apiBusy = true;
    while (apiQueue.length && active && active.mode === "api") {
      const job = apiQueue.shift();
      try {
        const blob = encodeWav(job.samples, RATE);
        const data = await callTranscribeApi(blob, active);
        if (!active || isSeeking) break;

        if (Array.isArray(data.segments) && data.segments.length) {
          const combined = [];
          for (const s of data.segments) {
            const text = String(s.text || "").trim();
            if (!text) continue;
            combined.push(text);
            const st = job.startSec + (Number(s.start) || 0);
            const en = job.startSec + (Number(s.end) || job.durationSec);
            pushCommittedSegment(text, st, en);
          }
          if (combined.length) {
            const full = combined.join(" ");
            lastCommittedText = full;
            lastCommittedUntil = performance.now() + Math.max(3200, Math.min(6800, full.length * 75));
            renderCaptions();
          }
        } else if (data.text && String(data.text).trim()) {
          pushCommittedSegment(data.text.trim(), job.startSec, job.startSec + job.durationSec);
        }
      } catch (e) {
        setStatus(`${T().error}: ${e?.message || e}`, "error");
        setHint(e?.message || String(e), true);
      }
    }
    apiBusy = false;
  }

  async function callTranscribeApi(blob, session) {
    const p = session.profile;
    const form = new FormData();
    form.append("file", blob, "avak-live.wav");
    form.append("model", p.model || "whisper-1");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "segment");
    const lang = String(session.language || "fa").split("-")[0];
    if (lang && lang !== "en-fa" && lang !== "auto") {
      form.append("language", lang);
    }
    if (p.prompt) form.append("prompt", p.prompt);

    let headers = {};
    try { headers = JSON.parse(p.extraHeaders || "{}"); } catch {}
    if (p.apiKey) headers.Authorization = "Bearer " + p.apiKey;

    const res = await fetch(p.endpoint.trim(), { method: "POST", headers, body: form });
    const raw = await res.text();
    let parsed = {};
    try { parsed = JSON.parse(raw); } catch {}
    if (!res.ok) {
      throw new Error((parsed.error && parsed.error.message) || raw.slice(0, 160) || `HTTP ${res.status}`);
    }
    return parsed;
  }

  function getSelectedEngine() {
    if (engineSelect) return engineSelect.value;
    const prefs = readPrefs();
    if (prefs.engine) return prefs.engine;
    const appCfg = readAppSettings();
    return appCfg.engineMode === "api" ? "api" : appCfg.engineMode === "shenava" ? "shenava" : "offline";
  }

  function getSelectedLang() {
    if (langSelect) return langSelect.value;
    const prefs = readPrefs();
    if (prefs.lang) return prefs.lang;
    const appCfg = readAppSettings();
    return engineSelect && engineSelect.value === "shenava" ? "fa" : (appCfg.language || "fa");
  }

  function getApiProfile() {
    const c = readAppSettings();
    const list = Array.isArray(c.apiProfiles) ? c.apiProfiles : [];
    const found = list.find((x) => x && x.id === c.activeApiProfileId) || list[0];
    return found && found.endpoint ? found : null;
  }

  async function stopSession(preserveResources = true) {
    if (seekTimer) { clearTimeout(seekTimer); seekTimer = null; }
    isSeeking = false;
    isPrebuffering = false;
    prebufferCursor = 0;
    prebufferCommittedUntil = 0;

    if (decodedFeeder) {
      decodedFeeder.stop();
      if (!preserveResources) {
        decodedFeeder.dispose();
        decodedFeeder = null;
      }
    }
    if (liveTap) {
      liveTap.stop();
      if (!preserveResources) liveTap = null;
    }
    updateEqualizer(0);

    if (active && active.mode === "api") {
      flushApiChunk(true);
      apiSamples = [];
      apiQueue = [];
    }

    active = null;
    clearLivePartial();

    if (asr) {
      try {
        await asr.stop(!preserveResources);
        if (!preserveResources) {
          asr.dispose();
          asr = null;
        }
      } catch {
        if (!preserveResources) asr = null;
      }
    }

    if (toggleBtn) {
      toggleBtn.classList.remove("is-running");
      toggleBtn.innerHTML = `<span class="av-btn-dot"></span><span>${T().start}</span>`;
    }
    if (root) root.classList.remove("is-live");
    setProgress(false);
    setStatus(T().ready, "idle");
    renderCaptions();
  }

  function handleIncomingPcm(chunk, rms, sourceStartSec, sourceEndSec) {
    if (!active || isSeeking) return;
    if (active.mode !== "api") {
      const timelineEnd = Number.isFinite(sourceEndSec) ? sourceEndSec : (video ? video.currentTime || 0 : 0);
      asr?.push(chunk, timelineEnd);
    } else {
      if (!apiSamples.length) {
        apiChunkStartTime = Math.max(0, (video ? video.currentTime : 0) - chunk.length / RATE);
      }
      apiSamples.push(chunk);
      const totalSamples = apiSamples.reduce((a, b) => a + b.length, 0);
      if (rms < 0.008) apiSilenceFrames++;
      else apiSilenceFrames = 0;

      if ((totalSamples >= RATE * 1.8 && apiSilenceFrames >= 3) || totalSamples >= RATE * 3.8) {
        flushApiChunk(false);
      }
    }
  }

  async function startSession() {
    if (busy || !video) return;
    busy = true;
    if (toggleBtn) toggleBtn.disabled = true;
    setHint("");

    const mode = getSelectedEngine();
    const lang = mode === "shenava" ? "fa" : getSelectedLang();
    savePrefs({ engine: mode, lang });

    try {
      const ok = await ensureCore();
      if (!ok) throw new Error(T().noCore);

      const core = window.AvakWebCore;
      let profile = null;

      if (mode === "api") {
        profile = getApiProfile();
        if (!profile) throw new Error(T().noApi);
      } else {
        setStatus(T().loading, "loading");
        const mgr = new core.WebModelManager();
        const modelLang = mode === "shenava" ? "shenava-fa" : lang;
        const cached = await mgr.hasCachedAssets(modelLang);
        if (!cached) setProgress(true, 2, T().downloading);

        const bundle = await mgr.loadAssetsForLang(modelLang, ({ label, percent }) => {
          setProgress(true, percent, label);
          setStatus(`${label} (${percent}%)`, "loading");
        });
        setProgress(false);

        if (!asr) asr = new core.WebTinyAsr();
        asr.onEvent = handleAsrEvent;
        await asr.load(bundle);
        await asr.start(mode === "shenava" ? "fa" : lang);
      }

      active = { mode, language: lang, profile };
      isSeeking = false;
      clearLivePartial();
      apiSamples = [];
      apiQueue = [];
      apiSilenceFrames = 0;
      apiChunkStartTime = video.currentTime || 0;

      usingDecodedFeeder = false;
      let feederStartAt = video.currentTime || 0;
      if (core.WebDecodedAudioFeeder && currentFile && core.WebDecodedAudioFeeder.canDecode(currentFile, video)) {
        try {
          if (!decodedFeeder || decodedFeeder.file !== currentFile) {
            decodedFeeder?.dispose();
            decodedFeeder = new core.WebDecodedAudioFeeder(video, currentFile);
          }
          if (!decodedFeeder.mono) setStatus(T().extracting, "loading");
          await decodedFeeder.prepare();
          usingDecodedFeeder = true;

          const mediaDuration = decodedFeeder.durationSec || (Number.isFinite(video.duration) ? video.duration : 0);
          const prebufferEnd = Math.min(INITIAL_PREBUFFER_SECONDS, mediaDuration || INITIAL_PREBUFFER_SECONDS);
          if (prebufferEnd > 0.5) {
            isPrebuffering = true;
            prebufferCursor = 0;
            prebufferCommittedUntil = 0;
            setStatus(T().buffering, "loading");

            const endSample = Math.min(decodedFeeder.mono.length, Math.floor(prebufferEnd * RATE));
            if (mode === "offline" && asr?.pushAndWait) {
              const chunkSamples = Math.floor(RATE * 0.28);
              for (let offset = 0; offset < endSample; offset += chunkSamples) {
                if (!active || !video) throw new Error("Prebuffer cancelled");
                const end = Math.min(endSample, offset + chunkSamples);
                prebufferCursor = end / RATE;
                await asr.pushAndWait(decodedFeeder.mono.slice(offset, end), prebufferCursor);
              }
            } else if (mode === "api") {
              const samples = decodedFeeder.mono.slice(0, endSample);
              const data = await callTranscribeApi(encodeWav(samples, RATE), active);
              if (!active || !video) throw new Error("Prebuffer cancelled");
              if (Array.isArray(data.segments) && data.segments.length) {
                for (const item of data.segments) {
                  const text = String(item.text || "").trim();
                  if (!text) continue;
                  const start = Math.max(0, Number(item.start) || 0);
                  const end = Math.max(start + 0.9, Number(item.end) || prebufferEnd);
                  pushCommittedSegment(text, start, end);
                }
              } else if (data.text && String(data.text).trim()) {
                pushCommittedSegment(String(data.text).trim(), 0, prebufferEnd);
              }
            }
            prebufferCursor = prebufferEnd;
            feederStartAt = prebufferEnd;
            isPrebuffering = false;
          }

          await decodedFeeder.start(
            handleIncomingPcm,
            (rms) => updateEqualizer(rms),
            () => {
              // Silent fallback resync if jump happened without seek events
              if (isSeeking || !active) return;
              speechStartTime = null;
              clearLivePartial();
              if (active.mode !== "api" && asr) {
                speechStartTime = null;
                asr.resetInstant(active.language).catch(() => {});
              } else if (active.mode === "api") {
                apiSamples = [];
                apiChunkStartTime = video ? (video.currentTime || 0) : 0;
              }
            },
            feederStartAt
          );
        } catch (prebufferError) {
          isPrebuffering = false;
          usingDecodedFeeder = false;
          throw prebufferError;
        }
      }

      if (!usingDecodedFeeder) {
        setHint(T().prebufferUnavailable);
        if (!liveTap) liveTap = new core.WebMediaAudioTap(video);
        await liveTap.start(handleIncomingPcm, (rms) => updateEqualizer(rms));
      }

      if (root) root.classList.add("is-live");
      if (toggleBtn) {
        toggleBtn.classList.add("is-running");
        toggleBtn.innerHTML = `<span class="av-btn-dot"></span><span>${T().stop}</span>`;
      }

      if (video.paused || video.ended) {
        try {
          await video.play();
          setStatus(T().listening, "live");
        } catch {
          setStatus(T().paused, "paused");
          setHint(T().autoplayHint);
        }
      } else {
        setStatus(T().listening, "live");
      }

      startRenderLoop();
    } catch (err) {
      await stopSession(true);
      setStatus(T().error, "error");
      setHint(err?.message || String(err), true);
    } finally {
      busy = false;
      if (toggleBtn) toggleBtn.disabled = false;
    }
  }

  async function toggle() {
    if (active) await stopSession(true);
    else await startSession();
  }

  // Zero-hang two-phase seek handler:
  // Phase 1 (`seeking`): IMMEDIATELY halt feeding & clear queues; DO NOT touch WASM while dragging.
  function onSeekingStart() {
    isSeeking = true;
    if (seekTimer) { clearTimeout(seekTimer); seekTimer = null; }
    decodedFeeder?.pauseFeeding();
    liveTap?.pauseFeeding();
    asr?.clearPending();
    apiSamples = [];
    apiQueue = [];
    lastCommittedText = "";
    lastCommittedUntil = 0;
    clearLivePartial();
    renderCaptions();
  }

  // Phase 2 (`seeked`): Debounce 200ms after user stops scrubbing, then do ONE instant <1ms reset & resume!
  function onSeekedDone() {
    renderCaptions();
    if (!active || !video) {
      isSeeking = false;
      return;
    }
    if (seekTimer) clearTimeout(seekTimer);
    seekTimer = setTimeout(async () => {
      seekTimer = null;
      if (!active || !video) {
        isSeeking = false;
        return;
      }
      const targetSec = video.currentTime || 0;
      clearLivePartial();
      apiSamples = [];
      apiQueue = [];
      apiChunkStartTime = targetSec;

      if (active.mode !== "api" && asr) {
        await asr.resetInstant(active.language).catch(() => {});
      }

      // Only unpause if another seek didn't start while awaiting reset
      if (!seekTimer && video && !video.seeking) {
        isSeeking = false;
        decodedFeeder?.resumeFeeding(video.currentTime || targetSec);
        liveTap?.resumeFeeding();
        renderCaptions();
      }
    }, 200);
  }

  function buildExport(format) {
    if (!segments.length) return "";
    if (format === "txt") return segments.map((s) => s.text).join("\n");
    if (format === "srt") {
      return segments
        .map((s, idx) => `${idx + 1}\n${formatTimestamp(s.start, ",")} --> ${formatTimestamp(s.end, ",")}\n${s.text}\n`)
        .join("\n");
    }
    if (format === "vtt") {
      return "WEBVTT\n\n" + segments
        .map((s) => `${formatTimestamp(s.start, ".")} --> ${formatTimestamp(s.end, ".")}\n${s.text}\n`)
        .join("\n");
    }
    return "";
  }

  function downloadText(content, ext) {
    if (!content) return;
    const base = (currentFile && currentFile.name ? currentFile.name.replace(/\.[^.]+$/, "") : "avak-subtitles");
    const blob = new Blob(["\uFEFF" + content], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${base}.${ext}`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }

  function clearTranscript() {
    segments = [];
    lockedPartialWords = [];
    partialText = "";
    lastCommittedText = "";
    lastCommittedUntil = 0;
    lastRenderedKey = "";
    currentHighlightedId = null;
    clearNativeTrack();
    if (transcriptList) transcriptList.innerHTML = "";
    renderLivePreviewRow();
    renderCaptions();
  }

  async function cleanup() {
    stopRenderLoop();
    await stopSession(false);
    if (seekTimer) clearTimeout(seekTimer);
    seekTimer = null;

    if (video) {
      if (window.AvakWebCore?.WebMediaAudioTap) {
        await window.AvakWebCore.WebMediaAudioTap.destroyGraph(video).catch(() => {});
      }
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch {}
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    if (root) root.remove();
    currentFile = null;
    currentFileSig = "";
    root = frame = video = captionBox = captionSpan = statusBadge = statusTextEl = null;
    toggleBtn = hintEl = progressWrap = progressFill = progressText = null;
    transcriptList = transcriptCount = livePreviewRow = livePreviewTime = livePreviewBody = null;
    engineSelect = langSelect = ccBtn = modeBtn = fsBtn = null;
    textTrack = null;
    decodedFeeder = null;
    liveTap = null;
    usingDecodedFeeder = false;
    isSeeking = false;
    eqBars = [];
    segments = [];
    lockedPartialWords = [];
    lastRenderedKey = "";
    currentHighlightedId = null;
  }

  async function mount(file) {
    if (!isVideoFile(file)) return;
    const sig = fileSignature(file);
    if (sig && sig === currentFileSig && root && document.body.contains(root)) return;

    const mySeq = ++mountSeq;
    currentFileSig = sig;
    await cleanup();
    if (mySeq !== mountSeq) return;

    currentFile = file;
    currentFileSig = sig;

    const t = T();
    const prefs = readPrefs();
    const appCfg = readAppSettings();
    const initEngine = appCfg.engineMode === "shenava" ? "shenava" : (prefs.engine || (appCfg.engineMode === "api" ? "api" : "offline"));
    const initLang = prefs.lang || appCfg.language || "fa";

    root = document.createElement("section");
    root.className = "av-live-video-card";
    root.innerHTML = `
      <div class="av-lv-header">
        <div class="av-lv-title-wrap">
          <span class="av-lv-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="4" width="20" height="16" rx="3"></rect>
              <path d="M7 15h4M15 15h2M7 11h2M13 11h4"></path>
            </svg>
          </span>
          <div class="av-lv-titles">
            <strong>${escapeHtml(t.title)}</strong>
            <span class="av-lv-filename">${escapeHtml(file.name || "")}</span>
          </div>
        </div>
        <div class="av-lv-head-right">
          <div class="av-lv-status" data-state="idle">
            <span class="av-lv-dot"></span>
            <span class="av-lv-status-text">${escapeHtml(t.ready)}</span>
          </div>
          <button type="button" class="av-lv-icon-btn av-lv-close-btn" title="${escapeHtml(t.close)}" aria-label="${escapeHtml(t.close)}">✕</button>
        </div>
      </div>

      <div class="av-lv-stage">
        <video class="av-live-video" controls playsinline preload="auto"></video>
        <div class="av-lv-live-pill" aria-hidden="true">
          <span class="av-lv-live-dot"></span>
          <span>${escapeHtml(t.liveBadge)}</span>
          <span class="av-lv-eq"><i></i><i></i><i></i><i></i></span>
        </div>
        <div class="av-live-caption" aria-live="polite" data-style="glass"><span class="av-cap-line"></span></div>
      </div>

      <div class="av-lv-progress" hidden>
        <div class="av-lv-progress-track"><div class="av-lv-progress-fill"></div></div>
        <span class="av-lv-progress-text"></span>
      </div>

      <div class="av-lv-controls">
        <div class="av-lv-controls-main">
          <button type="button" class="av-btn av-btn-primary av-lv-toggle">
            <span class="av-btn-dot"></span>
            <span>${escapeHtml(t.start)}</span>
          </button>

          <div class="av-lv-selects">
            <select class="av-lv-select av-lv-engine" aria-label="Engine">
              <option value="offline" ${initEngine === "offline" ? "selected" : ""}>${escapeHtml(t.engineOffline)}</option>
              <option value="shenava" ${initEngine === "shenava" ? "selected" : ""}>${escapeHtml(t.engineShenava)}</option>
              <option value="api" ${initEngine === "api" ? "selected" : ""}>${escapeHtml(t.engineApi)}</option>
            </select>
            <select class="av-lv-select av-lv-lang" aria-label="Language">
              <option value="fa" ${initLang === "fa" ? "selected" : ""}>${escapeHtml(t.langFa)}</option>
              <option value="en" ${initLang === "en" ? "selected" : ""}>${escapeHtml(t.langEn)}</option>
              <option value="en-fa" ${initLang === "en-fa" ? "selected" : ""}>${escapeHtml(t.langBi)}</option>
            </select>
          </div>
        </div>

        <div class="av-lv-controls-tools">
          <button type="button" class="av-lv-chip av-lv-mode" title="${escapeHtml(t.modeStableTip)}">${escapeHtml(t.modeStable)}</button>
          <button type="button" class="av-lv-chip av-lv-cc is-active" title="${escapeHtml(t.ccOn)}">CC</button>
          <button type="button" class="av-lv-chip av-lv-font-dec" title="A-">A-</button>
          <button type="button" class="av-lv-chip av-lv-font-inc" title="A+">A+</button>
          <button type="button" class="av-lv-chip av-lv-style" title="${escapeHtml(t.styleCycle)}">◐</button>
          <button type="button" class="av-lv-chip av-lv-fs" title="${escapeHtml(t.fullscreen)}">⛶</button>
        </div>
      </div>

      <div class="av-live-video-hint"></div>

      <div class="av-lv-transcript">
        <div class="av-lv-transcript-head">
          <div class="av-lv-transcript-title">
            <strong>${escapeHtml(t.transcriptTitle)}</strong>
            <span class="av-lv-count">0 ${escapeHtml(t.lines)}</span>
          </div>
          <div class="av-lv-transcript-actions">
            <button type="button" class="av-lv-mini-btn av-lv-copy">${escapeHtml(t.copy)}</button>
            <button type="button" class="av-lv-mini-btn av-lv-srt">${escapeHtml(t.srt)}</button>
            <button type="button" class="av-lv-mini-btn av-lv-vtt">${escapeHtml(t.vtt)}</button>
            <button type="button" class="av-lv-mini-btn av-lv-clear">${escapeHtml(t.clear)}</button>
          </div>
        </div>
        <div class="av-lv-transcript-list">
          <div class="av-tr-empty">${escapeHtml(t.transcriptEmpty)}</div>
        </div>
      </div>
    `;

    attachRootToDom();

    frame = root.querySelector(".av-lv-stage");
    video = root.querySelector(".av-live-video");
    captionBox = root.querySelector(".av-live-caption");
    captionSpan = root.querySelector(".av-cap-line");
    statusBadge = root.querySelector(".av-lv-status");
    statusTextEl = root.querySelector(".av-lv-status-text");
    toggleBtn = root.querySelector(".av-lv-toggle");
    hintEl = root.querySelector(".av-live-video-hint");
    progressWrap = root.querySelector(".av-lv-progress");
    progressFill = root.querySelector(".av-lv-progress-fill");
    progressText = root.querySelector(".av-lv-progress-text");
    eqBars = Array.from(root.querySelectorAll(".av-lv-eq i"));
    transcriptList = root.querySelector(".av-lv-transcript-list");
    transcriptCount = root.querySelector(".av-lv-count");
    engineSelect = root.querySelector(".av-lv-engine");
    langSelect = root.querySelector(".av-lv-lang");
    if (langSelect) langSelect.hidden = engineSelect.value === "shenava";
    modeBtn = root.querySelector(".av-lv-mode");
    ccBtn = root.querySelector(".av-lv-cc");
    fsBtn = root.querySelector(".av-lv-fs");

    objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;
    ensureNativeTrack();
    applyCaptionPreferences();

    toggleBtn.addEventListener("click", toggle);
    root.querySelector(".av-lv-close-btn").addEventListener("click", () => cleanup());

    engineSelect.addEventListener("change", async () => {
      if (langSelect) langSelect.hidden = engineSelect.value === "shenava";
      savePrefs({ engine: engineSelect.value });
      if (active) {
        await stopSession(true);
        await startSession();
      }
    });

    langSelect.addEventListener("change", async () => {
      savePrefs({ lang: langSelect.value });
      if (active) {
        active.language = langSelect.value;
        if (active.mode !== "api" && asr) {
          await asr.resetInstant(langSelect.value).catch(() => {});
        }
      }
    });

    modeBtn.addEventListener("click", () => {
      const p = readPrefs();
      const next = p.captionMode === "final" ? "stable" : "final";
      savePrefs({ captionMode: next });
      if (next === "final") clearLivePartial();
      applyCaptionPreferences();
      renderCaptions();
    });

    ccBtn.addEventListener("click", () => {
      const p = readPrefs();
      savePrefs({ ccVisible: !p.ccVisible });
      applyCaptionPreferences();
    });

    root.querySelector(".av-lv-font-dec").addEventListener("click", () => {
      const p = readPrefs();
      savePrefs({ fontScale: Math.max(0.75, +(Number(p.fontScale || 1) - 0.1).toFixed(2)) });
      applyCaptionPreferences();
    });

    root.querySelector(".av-lv-font-inc").addEventListener("click", () => {
      const p = readPrefs();
      savePrefs({ fontScale: Math.min(1.5, +(Number(p.fontScale || 1) + 0.1).toFixed(2)) });
      applyCaptionPreferences();
    });

    root.querySelector(".av-lv-style").addEventListener("click", () => {
      const modes = ["glass", "solid", "outline"];
      const p = readPrefs();
      const idx = modes.indexOf(p.styleMode || "glass");
      savePrefs({ styleMode: modes[(idx + 1) % modes.length] });
      applyCaptionPreferences();
    });

    fsBtn.addEventListener("click", () => {
      if (!frame) return;
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      } else {
        (frame.requestFullscreen || frame.webkitRequestFullscreen)?.call(frame)?.catch?.(() => {});
      }
    });

    const copyBtn = root.querySelector(".av-lv-copy");
    copyBtn.addEventListener("click", async () => {
      const txt = buildExport("txt");
      if (!txt) return;
      try {
        await navigator.clipboard.writeText(txt);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      const old = copyBtn.textContent;
      copyBtn.textContent = T().copied;
      setTimeout(() => { copyBtn.textContent = old; }, 1400);
    });

    root.querySelector(".av-lv-srt").addEventListener("click", () => downloadText(buildExport("srt"), "srt"));
    root.querySelector(".av-lv-vtt").addEventListener("click", () => downloadText(buildExport("vtt"), "vtt"));
    root.querySelector(".av-lv-clear").addEventListener("click", clearTranscript);

    transcriptList.addEventListener("scroll", () => {
      const gap = transcriptList.scrollHeight - transcriptList.scrollTop - transcriptList.clientHeight;
      userScrolledTranscript = gap > 36;
    });

    video.addEventListener("seeking", onSeekingStart);
    video.addEventListener("seeked", onSeekedDone);
    video.addEventListener("timeupdate", renderCaptions);
    video.addEventListener("pause", () => {
      stopRenderLoop();
      updateEqualizer(0);
      if (active && !isSeeking) {
        if (active.mode === "api") flushApiChunk(true);
        setStatus(T().paused, "paused");
      }
      renderCaptions();
    });
    video.addEventListener("play", () => {
      if (active) {
        setHint("");
        setStatus(T().listening, "live");
        startRenderLoop();
      } else if (segments.length) {
        startRenderLoop();
      }
    });
    video.addEventListener("ended", () => {
      stopRenderLoop();
      updateEqualizer(0);
      if (active) {
        if (active.mode === "api") flushApiChunk(true);
        else asr?.stop(false);
        setStatus(T().ended, "idle");
      }
    });
  }

  window.addEventListener("avak:file-selected", (e) => {
    const f = e && e.detail && e.detail.file;
    if (f && isVideoFile(f)) {
      mount(f);
    } else if (f) {
      cleanup();
    }
  });

  document.addEventListener("change", (e) => {
    const target = e.target;
    if (target && target.tagName === "INPUT" && target.type === "file" && target.closest(".av-dropzone")) {
      const f = target.files && target.files[0];
      if (f && isVideoFile(f)) {
        setTimeout(() => mount(f), 50);
      }
    }
  }, true);

  const observer = new MutationObserver(() => {
    if (!root || !currentFile || document.body.contains(root)) return;
    const host = document.querySelector(".av-file-hero") || document.querySelector('[class*="file-hero"]');
    if (host) attachRootToDom();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("fullscreenchange", applyCaptionPreferences);
  window.addEventListener("beforeunload", () => { cleanup(); });
})();
