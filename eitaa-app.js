(() => {
  if (!window.AvakWebCore) return;
  const { WebModelManager, WebMicCapture, WebTinyAsr } = window.AvakWebCore;

  const statusText = document.getElementById("statusText");
  const progressWrap = document.getElementById("progressWrap");
  const progressLabel = document.getElementById("progressLabel");
  const progressBar = document.getElementById("progressBar");
  const langSelect = document.getElementById("langSelect");
  const toggleRecBtn = document.getElementById("toggleRecBtn");
  const copyBtn = document.getElementById("copyBtn");
  const clearBtn = document.getElementById("clearBtn");
  const interimText = document.getElementById("interimText");
  const transcriptArea = document.getElementById("transcriptArea");

  if (!toggleRecBtn || !transcriptArea) return;

  const models = new WebModelManager();
  const mic = new WebMicCapture();
  const asr = new WebTinyAsr();

  let recording = false;
  let busy = false;
  let lastCommittedChunk = "";

  const eitaaBridge = window.Eitaa?.WebApp || window.eitaa || null;

  function setStatus(msg) {
    if (statusText) statusText.textContent = msg;
  }

  function appendCommitted(text, isReplace = false) {
    const clean = String(text || "").trim();
    if (!clean) return;
    let cur = transcriptArea.value;

    if (isReplace && lastCommittedChunk && cur.endsWith(lastCommittedChunk)) {
      cur = cur.slice(0, cur.length - lastCommittedChunk.length).trimEnd();
    }

    const needSpace = cur && !/\s$/.test(cur) && !/^[.,!?;:،؛؟]/.test(clean);
    transcriptArea.value = cur + (needSpace ? " " : "") + clean;
    lastCommittedChunk = clean;
    transcriptArea.scrollTop = transcriptArea.scrollHeight;
  }

  let lockedInterim = [];
  asr.onEvent = (ev) => {
    if (ev.type === "partial") {
      const s = String(ev.stableText || "").trim();
      const words = s ? s.split(/\s+/).filter(Boolean) : [];
      if (words.length > lockedInterim.length) {
        lockedInterim = lockedInterim.concat(words.slice(lockedInterim.length));
        if (interimText) interimText.textContent = lockedInterim.join(" ");
      }
    } else if (ev.type === "commit") {
      lockedInterim = [];
      if (interimText) interimText.textContent = "";
      appendCommitted(ev.text, false);
    } else if (ev.type === "replace") {
      lockedInterim = [];
      if (interimText) interimText.textContent = "";
    } else if (ev.type === "error") {
      setStatus(`خطا: ${ev.message}`);
    }
  };

  async function startRecording() {
    if (busy || recording) return;
    busy = true;
    toggleRecBtn.disabled = true;

    try {
      const lang = (langSelect && langSelect.value) || "fa";
      setStatus("بررسی و بارگذاری مدل آفلاین…");
      const cached = await models.hasCachedAssets(lang);
      if (progressWrap && !cached) progressWrap.style.display = "flex";

      const bundle = await models.loadAssetsForLang(lang, ({ label, percent }) => {
        if (progressLabel) progressLabel.textContent = `${label} (${percent}%)`;
        if (progressBar) progressBar.value = percent;
      });

      if (progressWrap) progressWrap.style.display = "none";
      await asr.load(bundle);
      await asr.start(lang);

      lastCommittedChunk = "";
      await mic.start(
        (chunk) => { if (recording) asr.push(chunk); },
        (rms) => {
          const lvl = Math.min(1, rms * 8);
          toggleRecBtn.style.setProperty("--avak-audio-level", lvl.toFixed(3));
        }
      );

      recording = true;
      toggleRecBtn.textContent = "توقف ضبط";
      toggleRecBtn.className = "danger is-recording";
      setStatus("در حال شنیدن زنده…");
    } catch (err) {
      if (progressWrap) progressWrap.style.display = "none";
      setStatus(`خطا در شروع ضبط: ${err?.message || err}`);
      await mic.stop().catch(() => {});
    } finally {
      busy = false;
      toggleRecBtn.disabled = false;
    }
  }

  async function stopRecording() {
    if (busy || !recording) return;
    busy = true;
    toggleRecBtn.disabled = true;
    setStatus("در حال نهایی‌سازی متن…");

    try {
      recording = false;
      toggleRecBtn.style.setProperty("--avak-audio-level", "0");
      await mic.stop();
      await asr.stop();
      if (interimText) interimText.textContent = "";
      toggleRecBtn.textContent = "شروع ضبط";
      toggleRecBtn.className = "primary";
      setStatus("متوقف شد");
    } finally {
      busy = false;
      toggleRecBtn.disabled = false;
    }
  }

  toggleRecBtn.addEventListener("click", () => {
    if (recording) stopRecording();
    else startRecording();
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      if (!transcriptArea.value) return;
      try {
        await navigator.clipboard.writeText(transcriptArea.value);
        setStatus("متن با موفقیت کپی شد");
      } catch (_) {
        transcriptArea.select();
        document.execCommand("copy");
        setStatus("متن کپی شد");
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      transcriptArea.value = "";
      lastCommittedChunk = "";
      if (interimText) interimText.textContent = "";
      setStatus("پاک شد");
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && recording) {
      stopRecording();
    }
  });

  if (eitaaBridge?.ready) {
    try { eitaaBridge.ready(); } catch (_) {}
  }
})();
