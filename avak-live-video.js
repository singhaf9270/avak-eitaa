(() => {
  if (window.__avakLiveVideoCaptions) return;
  window.__avakLiveVideoCaptions = true;

  const KEY = "avak_eitaa_pro_settings_v2";
  const RATE = 16000;
  let url = null, root = null, video = null, caption = null, status = null, button = null;
  let ctx = null, source = null, processor = null, active = null;
  let asr = null, sessionStartVideoTime = 0, lastEventTime = 0, partialText = "";
  let segments = [], rafId = null, seekingResetTimer = null;

  const fa = () => document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";
  const L = () => fa()
    ? { title: "پخش ویدئو با زیرنویس هوشمند", start: "شروع زیرنویس زنده", stop: "توقف زیرنویس", ready: "ویدئو آماده است؛ برای تولید زیرنویس پخش را آغاز کنید.", work: "در حال تشخیص گفتار و ساخت زیرنویس…", noCore: "موتور آفلاین TinyASR بارگذاری نشده است.", error: "خطا در دریافت زیرنویس" }
    : { title: "Video player with live captions", start: "Start live captions", stop: "Stop captions", ready: "Video ready. Press play to generate captions.", work: "Recognizing speech and generating captions…", noCore: "Offline TinyASR core is not loaded.", error: "Caption request failed" };

  const cfg = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };

  function setStatus(s) { if (status) status.textContent = "● " + s; }

  function cleanup() {
    stopAudio();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (video) { try { video.pause(); video.removeAttribute("src"); video.load(); } catch {} }
    if (url) URL.revokeObjectURL(url);
    url = null; active = null; segments = []; partialText = "";
    if (root) root.remove();
    root = video = caption = status = button = null;
  }

  function mount(file) {
    cleanup();
    if (!file || !file.type.startsWith("video/")) return;
    const host = document.querySelector(".av-file-hero");
    const drop = host && host.querySelector(".av-dropzone");
    if (!host || !drop) return;
    const t = L();
    root = document.createElement("section");
    root.className = "av-live-video-card";
    root.innerHTML =
      '<div class="av-live-video-head"><strong>' + t.title + '</strong><span class="av-live-video-state">● ' + t.ready + '</span></div>' +
      '<div class="av-live-video-frame"><video class="av-live-video" controls playsinline preload="metadata"></video><div class="av-live-caption" aria-live="polite"></div></div>' +
      '<div class="av-live-video-actions"><button type="button" class="av-btn av-btn-primary av-live-caption-toggle">' + t.start + '</button><span class="av-live-video-hint"></span></div>';
    drop.insertAdjacentElement("afterend", root);
    video = root.querySelector("video");
    caption = root.querySelector(".av-live-caption");
    status = root.querySelector(".av-live-video-state");
    button = root.querySelector("button");
    url = URL.createObjectURL(file);
    video.src = url;

    button.addEventListener("click", toggle);
    video.addEventListener("seeking", onSeek);
    video.addEventListener("pause", () => { if (active) setStatus(fa() ? "مکث ویدئو" : "Video paused"); });
    video.addEventListener("play", () => { if (active) { setStatus(L().work); startRaf(); } });
  }

  function onSeek() {
    if (!active || !asr) return;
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
    const core = window.AvakWebCore;
    if (!core?.WebModelManager || !core?.WebTinyAsr) {
      root.querySelector(".av-live-video-hint").textContent = L().noCore;
      return;
    }
    const c = cfg();
    const lang = c.language || "fa";
    active = { language: lang };
    button.textContent = L().stop;
    setStatus(fa() ? "بارگذاری مدل آفلاین…" : "Loading offline model…");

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
      if (!active || !asr || video.paused || video.ended) return;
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
    if (processor) { processor.onaudioprocess = null; try { processor.disconnect(); } catch {} }
    if (source) { try { source.disconnect(); } catch {} }
    if (ctx) ctx.close().catch(() => {});
    if (asr) { try { asr.stop(); asr.dispose(); } catch {} asr = null; }
    processor = source = ctx = null;
  }

  function startRaf() {
    if (rafId) cancelAnimationFrame(rafId);
    const tick = () => {
      render();
      if (active && video && !video.paused && !video.ended) rafId = requestAnimationFrame(tick);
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
  style.textContent =
    ".av-live-video-card{margin:16px 0;padding:14px;border:1px solid var(--av-border,rgba(148,163,184,.2));border-radius:18px;background:var(--av-card-bg,rgba(100,116,139,.06));direction:inherit}.av-live-video-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap}.av-live-video-head strong{font-size:14px}.av-live-video-state{font-size:11px;color:var(--av-muted,#94a3b8)}.av-live-video-frame{position:relative;overflow:hidden;border-radius:13px;background:#05070c;aspect-ratio:16/9}.av-live-video{display:block;width:100%;height:100%;object-fit:contain;background:#05070c}.av-live-caption{position:absolute;left:5%;right:5%;bottom:12%;min-height:0;text-align:center;color:#fff;font-size:clamp(16px,2.7vw,25px);font-weight:750;line-height:1.55;text-shadow:0 2px 3px #000,0 3px 12px #000;background:rgba(0,0,0,.58);border-radius:8px;padding:4px 10px;pointer-events:none;white-space:pre-wrap}.av-live-caption:empty{display:none}.av-live-video-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:12px}.av-live-video-hint{font-size:11px;line-height:1.7;color:var(--av-muted,#94a3b8)}";
  document.head.appendChild(style);

  const observer = new MutationObserver(() => {
    const input = document.querySelector(".av-file-hero .av-dropzone input[type=file]");
    if (input && !input.__avakLiveBound) {
      input.__avakLiveBound = true;
      input.addEventListener("change", () => { const f = input.files && input.files[0]; if (f) mount(f); });
    }
    const drop = document.querySelector(".av-file-hero .av-dropzone");
    if (drop && !drop.__avakLiveDrop) {
      drop.__avakLiveDrop = true;
      drop.addEventListener("drop", (e) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) setTimeout(() => mount(f), 100); });
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("beforeunload", cleanup);
})();
