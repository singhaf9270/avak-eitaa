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

  async function startRecording(sourceStream = null) {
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
        },
        sourceStream
      );

      recording = true;
      if (sourceStream && systemAudioBtn) systemAudioBtn.textContent = "توقف ضبط صدای سیستم";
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
      if (systemAudioBtn) systemAudioBtn.textContent = "ضبط صدای سیستم";
      setStatus("متوقف شد");
    } finally {
      busy = false;
      toggleRecBtn.disabled = false;
    }
  }

  const systemAudioBtn = document.createElement("button");
  systemAudioBtn.type = "button";
  systemAudioBtn.className = "avak-secondary-action";
  systemAudioBtn.textContent = "ضبط صدای سیستم";
  systemAudioBtn.title = "صدای تب، پنجره یا کل سیستم را دریافت و به متن تبدیل می‌کند";
  function isSystemAudioCaptureEnabled() {
    try {
      const settings = JSON.parse(localStorage.getItem("avak_eitaa_pro_settings_v2") || "{}");
      return settings.enableSystemAudioCapture === true;
    } catch (_) { return false; }
  }
  systemAudioBtn.hidden = !isSystemAudioCaptureEnabled();
  window.addEventListener("storage", (event) => {
    if (event.key === "avak_eitaa_pro_settings_v2") systemAudioBtn.hidden = !isSystemAudioCaptureEnabled();
  });
  toggleRecBtn.insertAdjacentElement("afterend", systemAudioBtn);

  async function startSystemAudioRecording() {
    if (recording) { await stopRecording(); return; }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setStatus("این مرورگر از دریافت صدای تب/سیستم پشتیبانی نمی‌کند.");
      return;
    }
    let stream = null;
    try {
      // Must be called directly from the user's click so the browser can show its source picker.
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const tracks = stream.getAudioTracks();
      if (!tracks.length) {
        stream.getTracks().forEach((track) => track.stop());
        setStatus("منبع انتخاب‌شده صدای قابل دریافت ندارد. هنگام اشتراک‌گذاری، گزینه اشتراک صدا را فعال کنید.");
        return;
      }
      await startRecording(stream);
      if (!recording) stream.getTracks().forEach((track) => track.stop());
    } catch (err) {
      stream?.getTracks?.().forEach((track) => track.stop());
      setStatus(`ضبط صدای سیستم شروع نشد: ${err?.message || err}`);
    }
  }

  systemAudioBtn.addEventListener("click", () => {
    if (recording) stopRecording();
    else startSystemAudioRecording();
  });

  const modelUpdateBtn = document.createElement("button");
  modelUpdateBtn.type = "button";
  modelUpdateBtn.className = "avak-secondary-action avak-model-update-action";
  modelUpdateBtn.textContent = "بررسی به‌روزرسانی موتور";
  modelUpdateBtn.style.marginInlineStart = "8px";
  systemAudioBtn.insertAdjacentElement("afterend", modelUpdateBtn);

  async function checkTinyAsrUpdates(showStatus = true) {
    try {
      const lang = (langSelect && langSelect.value) || "fa";
      const result = await models.checkForUpdates(lang);
      modelUpdateBtn.textContent = result.available ? "به‌روزرسانی موتور آماده است" : "موتور به‌روز است";
      modelUpdateBtn.dataset.updateAvailable = result.available ? "true" : "false";
      if (showStatus) setStatus(result.available
        ? "نسخه جدید موتور یا مدل گفتار موجود است. برای نصب، دوباره دکمه به‌روزرسانی را بزنید."
        : "موتور و مدل گفتار به‌روز هستند.");
      return result;
    } catch (err) {
      if (showStatus) setStatus(`بررسی به‌روزرسانی ناموفق بود: ${err?.message || err}`);
      return { available: false, error: err };
    }
  }

  modelUpdateBtn.addEventListener("click", async () => {
    if (recording || busy) {
      setStatus("برای به‌روزرسانی ابتدا ضبط را متوقف کنید.");
      return;
    }
    modelUpdateBtn.disabled = true;
    try {
      const result = await checkTinyAsrUpdates(false);
      if (!result.available) {
        setStatus(result.error ? "بررسی به‌روزرسانی ناموفق بود." : "موتور و مدل گفتار به‌روز هستند.");
        return;
      }
      const accepted = window.confirm("نسخه جدید موتور یا مدل گفتار موجود است. فایل‌های لازم دانلود و جایگزین شوند؟ مدل قبلی تا پایان دانلود موفق حفظ می‌شود.");
      if (!accepted) return;
      asr.dispose();
      setStatus("در حال دانلود و نصب به‌روزرسانی موتور و مدل فارسی…");
      if (progressWrap) progressWrap.style.display = "flex";
      const resultUpdate = await models.updateAssetsForLang((langSelect && langSelect.value) || "fa", ({ label, percent }) => {
        if (progressLabel) progressLabel.textContent = `${label} (${percent}%)`;
        if (progressBar) progressBar.value = percent;
      });
      if (progressWrap) progressWrap.style.display = "none";
      setStatus(resultUpdate.updated
        ? `به‌روزرسانی با موفقیت نصب شد (${resultUpdate.updated} فایل). برای شروع ضبط دوباره اقدام کنید.`
        : "موتور و مدل گفتار از قبل به‌روز هستند.");
      await checkTinyAsrUpdates(false);
    } catch (err) {
      if (progressWrap) progressWrap.style.display = "none";
      setStatus(`به‌روزرسانی انجام نشد؛ نسخه قبلی حفظ شده است: ${err?.message || err}`);
    } finally {
      modelUpdateBtn.disabled = false;
    }
  });

  checkTinyAsrUpdates(false);
  setInterval(() => {
    if (!document.hidden) checkTinyAsrUpdates(false);
  }, 6 * 60 * 60 * 1000);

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
