(() => {
  if (window.__avakLiveVideoCaptions) return;
  window.__avakLiveVideoCaptions = true;

  const SETTINGS_KEY = "avak_eitaa_pro_settings_v2";
  const PREFS_KEY = "avak_live_video_prefs_v1";
  const RATE = 16000;
  const CHANNEL_SUPPORT_URL = "https://eitaa.com/";

  // Live state
  let currentFile = null;
  let objectUrl = null;
  let root = null;
  let frame = null;
  let video = null;
  let captionBox = null;
  let statusBadge = null;
  let statusDot = null;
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
  let engineSelect = null;
  let langSelect = null;
  let ccBtn = null;
  let fsBtn = null;
  let textTrack = null;

  let tap = null;
  let asr = null;
  let active = null; // { mode: 'offline'|'api', language, profile }
  let busy = false;
  let segments = []; // [{ id, start, end, text, cue }]
  let nextSegId = 1;
  let partialText = "";
  let speechStartTime = null;
  let lastCommittedText = "";
  let lastCommittedUntil = 0;
  let lastRenderedKey = "";
  let rafId = null;
  let seekTimer = null;
  let userScrolledTranscript = false;

  // API streaming buffer state
  let apiSamples = [];
  let apiChunkStartTime = 0;
  let apiSilenceFrames = 0;
  let apiQueue = [];
  let apiBusy = false;

  const isFa = () => document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";

  const T = () => isFa() ? {
    title: "پلیر ویدئو و زیرنویس همزمان",
    liveBadge: "زنده",
    start: "شروع زیرنویس زنده",
    stop: "توقف زیرنویس",
    loading: "در حال آماده‌سازی موتور گفتار…",
    ready: "آماده — برای نمایش همزمان زیرنویس، دکمه شروع را بزنید.",
    listening: "در حال تشخیص گفتار و نمایش زنده زیرنویس…",
    paused: "پخش متوقف است (برای ادامه، ویدئو را پخش کنید)",
    ended: "پخش ویدئو به پایان رسید",
    noCore: "موتور آفلاین TinyASR بارگذاری نشد. فایل avak-core.js را بررسی کنید.",
    noApi: "پروفایل API تنظیم نشده است. حالت آفلاین را انتخاب کنید یا در تنظیمات API وارد کنید.",
    error: "خطا",
    engineOffline: "آفلاین (زنده)",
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
    fullscreen: "تمام‌صفحه با زیرنویس",
    styleCycle: "تغییر پس‌زمینه زیرنویس",
    close: "بستن پلیر",
    lines: "خط",
    supportTitle: "حمایت از توسعه آواک",
    supportDesc: "اگر آواک برای شما کاربردی است، با عضویت و معرفی کانال از بروزرسانی‌های رایگان حمایت کنید.",
    supportBtn: "عضویت و حمایت",
    autoplayHint: "برای شروع تشخیص گفتار، دکمه پخش ویدئو را بزنید.",
    downloading: "در حال دانلود",
  } : {
    title: "Video Player & Live Subtitles",
    liveBadge: "LIVE",
    start: "Start Live Subtitles",
    stop: "Stop Subtitles",
    loading: "Preparing speech engine…",
    ready: "Ready — click Start for real-time captions.",
    listening: "Recognizing speech & showing live captions…",
    paused: "Video paused (press play to continue)",
    ended: "Video playback ended",
    noCore: "Offline TinyASR core failed to load. Check avak-core.js.",
    noApi: "API profile is not configured. Switch to Offline mode or configure API in Settings.",
    error: "Error",
    engineOffline: "Offline (Live)",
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
    fullscreen: "Fullscreen with captions",
    styleCycle: "Switch caption style",
    close: "Close player",
    lines: "lines",
    supportTitle: "Support Avak Development",
    supportDesc: "If you find Avak useful, join and share our channel to support free updates.",
    supportBtn: "Join & Support",
    autoplayHint: "Press play on the video to start speech recognition.",
    downloading: "Downloading",
  };

  function readAppSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"); }
    catch { return {}; }
  }

  function readPrefs() {
    const def = { ccVisible: true, fontScale: 1, styleMode: "glass", engine: null, lang: null };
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
    if (statusTextEl) statusTextEl.textContent = text;
    if (statusBadge) {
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
    const level = Math.min(1, Math.pow(rms * 7.5, 0.75));
    const weights = [0.65, 1.0, 0.85, 0.55];
    eqBars.forEach((bar, i) => {
      const jitter = active && video && !video.paused ? (0.85 + Math.random() * 0.3) : 0;
      const h = active && video && !video.paused ? Math.max(18, Math.round(level * weights[i] * jitter * 100)) : 18;
      bar.style.height = `${h}%`;
    });
  }

  async function ensureCore() {
    if (window.AvakWebCore?.WebModelManager && window.AvakWebCore?.WebTinyAsr && window.AvakWebCore?.WebMediaAudioTap) {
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
      s.src = "./avak-core.js?v=1.0.4";
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
    return !!(window.AvakWebCore?.WebModelManager && window.AvakWebCore?.WebTinyAsr && window.AvakWebCore?.WebMediaAudioTap);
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
    if (!captionBox) return;
    captionBox.classList.toggle("is-hidden", !prefs.ccVisible);
    captionBox.dataset.style = prefs.styleMode || "glass";
    captionBox.style.setProperty("--av-cap-scale", String(prefs.fontScale || 1));
    if (ccBtn) {
      ccBtn.classList.toggle("is-active", !!prefs.ccVisible);
      ccBtn.title = prefs.ccVisible ? T().ccOn : T().ccOff;
    }
    if (textTrack) {
      textTrack.mode = prefs.ccVisible && document.fullscreenElement === video ? "showing" : "hidden";
    }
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

  function updateTrackCue(seg) {
    if (!seg || !seg.cue) return;
    try {
      seg.cue.text = seg.text;
      seg.cue.endTime = Math.max(seg.cue.startTime + 1.8, seg.end);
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

  function renderTranscriptList() {
    if (!transcriptList) return;
    const t = T();
    if (transcriptCount) {
      transcriptCount.textContent = `${segments.length} ${t.lines}`;
    }

    if (!segments.length && !partialText) {
      transcriptList.innerHTML = `<div class="av-tr-empty">${escapeHtml(t.transcriptEmpty)}</div>`;
      livePreviewRow = null;
      return;
    }

    const empty = transcriptList.querySelector(".av-tr-empty");
    if (empty) empty.remove();

    // Update or create live preview row
    if (partialText) {
      if (!livePreviewRow || !transcriptList.contains(livePreviewRow)) {
        livePreviewRow = document.createElement("div");
        livePreviewRow.className = "av-tr-row av-tr-live-row";
        transcriptList.appendChild(livePreviewRow);
      }
      const stamp = formatTime(speechStartTime != null ? speechStartTime : (video ? video.currentTime : 0));
      livePreviewRow.innerHTML =
        `<span class="av-tr-time av-tr-time-live">${stamp}</span>` +
        `<span class="av-tr-text">${escapeHtml(partialText)}<span class="av-tr-caret"></span></span>`;
      if (!userScrolledTranscript) {
        transcriptList.scrollTop = transcriptList.scrollHeight;
      }
    } else if (livePreviewRow) {
      livePreviewRow.remove();
      livePreviewRow = null;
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
    row.innerHTML =
      `<span class="av-tr-time">${formatTime(seg.start)}</span>` +
      `<span class="av-tr-text">${escapeHtml(seg.text)}</span>`;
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

  function updateTranscriptRow(seg) {
    if (!transcriptList || !seg) return;
    const row = transcriptList.querySelector(`.av-tr-row[data-seg-id="${seg.id}"]`);
    if (row) {
      const txt = row.querySelector(".av-tr-text");
      if (txt) txt.textContent = seg.text;
    }
  }

  function highlightActiveRow(segId) {
    if (!transcriptList) return;
    const prev = transcriptList.querySelector(".av-tr-row.is-current");
    if (prev && prev.dataset.segId === String(segId || "")) return;
    if (prev) prev.classList.remove("is-current");
    if (segId != null) {
      const el = transcriptList.querySelector(`.av-tr-row[data-seg-id="${segId}"]`);
      if (el) el.classList.add("is-current");
    }
  }

  function findSegmentAt(t) {
    for (let i = segments.length - 1; i >= 0; i--) {
      const s = segments[i];
      if (t >= s.start - 0.15 && t <= s.end + 0.45) {
        return s;
      }
    }
    return null;
  }

  function renderCaptions() {
    if (!video || !captionBox) return;
    const t = video.currentTime || 0;
    const now = performance.now();
    const isPlaying = !video.paused && !video.ended;

    let displayText = "";
    let isPartial = false;
    let activeSegId = null;

    if (active && isPlaying && partialText) {
      // Highest priority during live playback: real-time partial speech
      displayText = partialText;
      isPartial = true;
    } else if (active && lastCommittedText && now < lastCommittedUntil) {
      // Keep the most recently finalized live sentence readable for a smooth window
      displayText = lastCommittedText;
      const last = segments[segments.length - 1];
      activeSegId = last ? last.id : null;
    } else {
      // Historical replay / seeking / paused: match timestamped segments
      const seg = findSegmentAt(t);
      if (seg) {
        displayText = seg.text;
        activeSegId = seg.id;
      } else if (active && partialText) {
        displayText = partialText;
        isPartial = true;
      }
    }

    highlightActiveRow(activeSegId);

    const renderKey = `${isPartial ? "P" : "F"}:${displayText}`;
    if (renderKey === lastRenderedKey) return;
    lastRenderedKey = renderKey;

    if (!displayText) {
      captionBox.innerHTML = "";
      captionBox.classList.remove("has-text", "is-partial");
      return;
    }

    captionBox.classList.add("has-text");
    captionBox.classList.toggle("is-partial", isPartial);
    captionBox.innerHTML = `<span class="av-cap-line">${escapeHtml(displayText)}</span>`;
  }

  function startRaf() {
    if (rafId) cancelAnimationFrame(rafId);
    const loop = () => {
      renderCaptions();
      if (video && (active || segments.length > 0)) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    };
    rafId = requestAnimationFrame(loop);
  }

  function pushCommittedSegment(rawText, startOverride, endOverride, isReplace = false) {
    const text = String(rawText || "").trim();
    if (!text) return;
    const nowT = video ? (video.currentTime || 0) : 0;

    if (isReplace && segments.length > 0) {
      const last = segments[segments.length - 1];
      if (Math.abs(nowT - last.end) < 8) {
        last.text = text;
        last.end = Math.max(last.end, endOverride != null ? endOverride : nowT + 0.3);
        updateTrackCue(last);
        updateTranscriptRow(last);
        lastCommittedText = text;
        lastCommittedUntil = performance.now() + Math.max(2800, Math.min(6200, text.length * 72));
        renderCaptions();
        return;
      }
    }

    const prevEnd = segments.length > 0 ? segments[segments.length - 1].end : 0;
    const start = startOverride != null
      ? Math.max(0, startOverride)
      : Math.max(0, speechStartTime != null ? speechStartTime : Math.max(prevEnd, nowT - 1.6));
    const end = endOverride != null
      ? Math.max(start + 0.8, endOverride)
      : Math.max(start + 1.0, nowT + 0.35);

    const seg = { id: nextSegId++, start, end, text, cue: null };
    segments.push(seg);
    addCueToTrack(seg);
    appendTranscriptRow(seg);

    lastCommittedText = text;
    lastCommittedUntil = performance.now() + Math.max(2800, Math.min(6200, text.length * 72));
    speechStartTime = null;
    renderCaptions();
  }

  function handleAsrEvent(ev) {
    if (!active || !video) return;
    const nowT = video.currentTime || 0;

    if (ev.type === "partial") {
      const txt = String(ev.text || "").trim();
      if (txt && speechStartTime == null) {
        speechStartTime = Math.max(0, nowT - 0.5);
      }
      partialText = txt;
      renderTranscriptList();
      renderCaptions();
    } else if (ev.type === "commit") {
      partialText = "";
      renderTranscriptList();
      pushCommittedSegment(ev.text, null, null, false);
    } else if (ev.type === "replace") {
      partialText = "";
      renderTranscriptList();
      pushCommittedSegment(ev.text, null, null, true);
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

    // Keep small 0.2s tail overlap if cut mid-speech
    const overlapLen = !force && apiSilenceFrames < 3 ? Math.min(totalLen, Math.floor(RATE * 0.2)) : 0;
    apiSamples = overlapLen > 0 ? [merged.slice(totalLen - overlapLen)] : [];
    apiChunkStartTime = video ? Math.max(0, (video.currentTime || 0) - overlapLen / RATE) : startSec + durationSec;
    apiSilenceFrames = 0;

    // Skip near-silent chunks to prevent hallucinations & save quota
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
        if (!active) break;

        if (Array.isArray(data.segments) && data.segments.length) {
          const combined = [];
          for (const s of data.segments) {
            const text = String(s.text || "").trim();
            if (!text) continue;
            combined.push(text);
            const st = job.startSec + (Number(s.start) || 0);
            const en = job.startSec + (Number(s.end) || job.durationSec);
            pushCommittedSegment(text, st, en, false);
          }
          if (combined.length) {
            const full = combined.join(" ");
            lastCommittedText = full;
            lastCommittedUntil = performance.now() + Math.max(3200, Math.min(6800, full.length * 75));
            renderCaptions();
          }
        } else if (data.text && String(data.text).trim()) {
          pushCommittedSegment(data.text.trim(), job.startSec, job.startSec + job.durationSec, false);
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
    return appCfg.engineMode === "api" ? "api" : "offline";
  }

  function getSelectedLang() {
    if (langSelect) return langSelect.value;
    const prefs = readPrefs();
    if (prefs.lang) return prefs.lang;
    const appCfg = readAppSettings();
    return appCfg.language || "fa";
  }

  function getApiProfile() {
    const c = readAppSettings();
    const list = Array.isArray(c.apiProfiles) ? c.apiProfiles : [];
    const found = list.find((x) => x && x.id === c.activeApiProfileId) || list[0];
    return found && found.endpoint ? found : null;
  }

  async function stopSession(preserveModel = true) {
    if (tap) {
      tap.stop();
    }
    updateEqualizer(0);

    if (active && active.mode === "api") {
      flushApiChunk(true);
      apiSamples = [];
      apiQueue = [];
    }

    active = null;
    partialText = "";
    speechStartTime = null;
    renderTranscriptList();

    if (asr) {
      try {
        await asr.stop();
        if (!preserveModel) {
          asr.dispose();
          asr = null;
        }
      } catch {
        if (!preserveModel) asr = null;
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

  async function startSession() {
    if (busy || !video) return;
    busy = true;
    if (toggleBtn) toggleBtn.disabled = true;
    setHint("");

    const mode = getSelectedEngine();
    const lang = getSelectedLang();
    savePrefs({ engine: mode, lang });

    try {
      const ok = await ensureCore();
      if (!ok) throw new Error(T().noCore);

      const core = window.AvakWebCore;
      let profile = null;

      if (mode === "api") {
        profile = getApiProfile();
        if (!profile) {
          throw new Error(T().noApi);
        }
      } else {
        setStatus(T().loading, "loading");
        const mgr = new core.WebModelManager();
        const cached = await mgr.hasCachedAssets(lang);
        if (!cached) setProgress(true, 2, T().downloading);

        const bundle = await mgr.loadAssetsForLang(lang, ({ label, percent }) => {
          setProgress(true, percent, label);
          setStatus(`${label} (${percent}%)`, "loading");
        });
        setProgress(false);

        if (!asr) asr = new core.WebTinyAsr();
        asr.onEvent = handleAsrEvent;
        await asr.load(bundle);
        await asr.start(lang);
      }

      active = { mode, language: lang, profile };
      speechStartTime = null;
      partialText = "";
      apiSamples = [];
      apiQueue = [];
      apiSilenceFrames = 0;
      apiChunkStartTime = video.currentTime || 0;

      if (!tap) tap = new core.WebMediaAudioTap(video);
      await tap.start(
        (chunk, rms) => {
          if (!active) return;
          if (active.mode === "offline") {
            asr?.push(chunk);
          } else {
            if (!apiSamples.length) {
              apiChunkStartTime = Math.max(0, (video.currentTime || 0) - chunk.length / RATE);
            }
            apiSamples.push(chunk);
            const totalSamples = apiSamples.reduce((a, b) => a + b.length, 0);
            if (rms < 0.008) apiSilenceFrames++;
            else apiSilenceFrames = 0;

            // Flush at natural pause after 1.8s, or hard cap at 3.8s for snappy live captions
            if ((totalSamples >= RATE * 1.8 && apiSilenceFrames >= 5) || totalSamples >= RATE * 3.8) {
              flushApiChunk(false);
            }
          }
        },
        (rms) => updateEqualizer(rms)
      );

      if (root) root.classList.add("is-live");
      if (toggleBtn) {
        toggleBtn.classList.add("is-running");
        toggleBtn.innerHTML = `<span class="av-btn-dot"></span><span>${T().stop}</span>`;
      }

      // Automatically play the video so live captions begin immediately!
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

      startRaf();
    } catch (err) {
      await stopSession(true);
      setStatus(`${T().error}`, "error");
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

  function onSeek() {
    renderCaptions();
    if (!active || !video) return;
    clearTimeout(seekTimer);
    seekTimer = setTimeout(async () => {
      if (!active || !video) return;
      partialText = "";
      speechStartTime = null;
      lastCommittedText = "";
      lastCommittedUntil = 0;
      renderTranscriptList();
      renderCaptions();
      if (active.mode === "offline" && asr) {
        await asr.reset(active.language).catch(() => {});
      } else if (active.mode === "api") {
        apiSamples = [];
        apiChunkStartTime = video.currentTime || 0;
      }
    }, 240);
  }

  function buildExport(format) {
    if (!segments.length) return "";
    if (format === "txt") {
      return segments.map((s) => s.text).join("\n");
    }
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
    partialText = "";
    lastCommittedText = "";
    lastCommittedUntil = 0;
    lastRenderedKey = "";
    clearNativeTrack();
    if (transcriptList) transcriptList.innerHTML = "";
    renderTranscriptList();
    renderCaptions();
  }

  async function cleanup() {
    await stopSession(false);
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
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
    root = frame = video = captionBox = statusBadge = statusDot = statusTextEl = null;
    toggleBtn = hintEl = progressWrap = progressFill = progressText = null;
    transcriptList = transcriptCount = livePreviewRow = engineSelect = langSelect = ccBtn = fsBtn = null;
    textTrack = null;
    tap = null;
    eqBars = [];
    segments = [];
    lastRenderedKey = "";
  }

  async function mount(file) {
    if (!isVideoFile(file)) return;
    await cleanup();
    currentFile = file;

    const t = T();
    const prefs = readPrefs();
    const appCfg = readAppSettings();
    const initEngine = prefs.engine || (appCfg.engineMode === "api" ? "api" : "offline");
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
        <video class="av-live-video" controls playsinline preload="metadata"></video>
        <div class="av-lv-live-pill" aria-hidden="true">
          <span class="av-lv-live-dot"></span>
          <span>${escapeHtml(t.liveBadge)}</span>
          <span class="av-lv-eq"><i></i><i></i><i></i><i></i></span>
        </div>
        <div class="av-live-caption" aria-live="polite" data-style="glass"></div>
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

      <div class="av-support-banner">
        <div class="av-support-info">
          <div class="av-support-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          </div>
          <div class="av-support-text">
            <strong>${escapeHtml(t.supportTitle)}</strong>
            <span>${escapeHtml(t.supportDesc)}</span>
          </div>
        </div>
        <a class="av-support-btn" href="${CHANNEL_SUPPORT_URL}" target="_blank" rel="noopener noreferrer">
          <span>${escapeHtml(t.supportBtn)}</span>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </a>
      </div>
    `;

    attachRootToDom();

    frame = root.querySelector(".av-lv-stage");
    video = root.querySelector(".av-live-video");
    captionBox = root.querySelector(".av-live-caption");
    statusBadge = root.querySelector(".av-lv-status");
    statusDot = root.querySelector(".av-lv-dot");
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
    ccBtn = root.querySelector(".av-lv-cc");
    fsBtn = root.querySelector(".av-lv-fs");

    objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;
    ensureNativeTrack();
    applyCaptionPreferences();

    // Events
    toggleBtn.addEventListener("click", toggle);
    root.querySelector(".av-lv-close-btn").addEventListener("click", () => cleanup());

    engineSelect.addEventListener("change", async () => {
      savePrefs({ engine: engineSelect.value });
      if (active) {
        await stopSession(true);
        await startSession();
      }
    });

    langSelect.addEventListener("change", async () => {
      savePrefs({ lang: langSelect.value });
      if (active) {
        if (active.mode === "offline" && asr) {
          active.language = langSelect.value;
          await asr.reset(langSelect.value).catch(() => {});
        } else {
          active.language = langSelect.value;
        }
      }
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

    video.addEventListener("seeking", onSeek);
    video.addEventListener("timeupdate", renderCaptions);
    video.addEventListener("pause", () => {
      updateEqualizer(0);
      if (active) {
        if (active.mode === "api") flushApiChunk(true);
        setStatus(T().paused, "paused");
      }
      renderCaptions();
    });
    video.addEventListener("play", () => {
      if (active) {
        setHint("");
        setStatus(T().listening, "live");
        startRaf();
      } else if (segments.length) {
        startRaf();
      }
    });
    video.addEventListener("ended", () => {
      updateEqualizer(0);
      if (active) {
        if (active.mode === "api") flushApiChunk(true);
        else asr?.stop();
        setStatus(T().ended, "idle");
      }
    });
  }

  // Global capture-phase file detection (survives React dynamic re-mounts)
  document.addEventListener("change", (e) => {
    const target = e.target;
    if (target && target.tagName === "INPUT" && target.type === "file") {
      const f = target.files && target.files[0];
      if (f && isVideoFile(f)) {
        setTimeout(() => mount(f), 60);
      }
    }
  }, true);

  document.addEventListener("drop", (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f && isVideoFile(f)) {
      setTimeout(() => mount(f), 120);
    }
  }, true);

  // Re-attach player if React re-renders .av-file-hero and temporarily detaches our card
  const observer = new MutationObserver(() => {
    if (root && currentFile && !document.body.contains(root)) {
      const host = document.querySelector(".av-file-hero") || document.querySelector('[class*="file-hero"]');
      if (host) attachRootToDom();
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("fullscreenchange", applyCaptionPreferences);
  window.addEventListener("beforeunload", () => { cleanup(); });
})();
