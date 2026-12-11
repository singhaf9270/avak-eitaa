(() => {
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

  const models = new WebModelManager();
  const mic = new WebMicCapture();
  const asr = new WebTinyAsr();

  let recording = false;
  let busy = false;

  // اگر برنامک ایتا Bridge یا WebApp آبجکتی در window تزریق کند، اینجا وصل می‌شود
  const eitaaBridge = window.Eitaa?.WebApp || window.eitaa || null;

  function setStatus(msg) {
    statusText.textContent = msg;
  }

  function appendCommitted(text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    const cur = transcriptArea.value;
    const needSpace = cur && !/\s$/.test(cur) && !/^[.,!?;:،؛؟]/.test(clean);
    transcriptArea.value = cur + (needSpace ? " " : "") + clean;
    transcriptArea.scrollTop = transcriptArea.scrollHeight;
  }

  asr.onEvent = (ev) => {
    if (ev.type === "partial") {
      interimText.textContent = ev.text || "";
    } else if (ev.type === "commit" || ev.type === "replace") {
      interimText.textContent = "";
      appendCommitted(ev.text);
    } else if (ev.type === "error") {
      setStatus(`خطا: ${ev.message}`);
    }
  };

  async function startRecording() {
    if (busy || recording) return;
    busy = true;
    toggleRecBtn.disabled = true;

    try {
      const lang = langSelect.value || "fa";
      setStatus("بررسی و بارگذاری مدل...");
      progressWrap.style.display = "flex";

      const bundle = await models.loadAssetsForLang(lang, ({ label, percent }) => {
        progressLabel.textContent = `${label} (${percent}%)`;
        progressBar.value = percent;
      });

      progressWrap.style.display = "none";
      await asr.load(bundle);
      asr.start(lang);

      await mic.start((chunk) => {
        if (recording) asr.push(chunk);
      });

      recording = true;
      toggleRecBtn.textContent = "توقف ضبط";
      toggleRecBtn.className = "danger";
      setStatus("در حال شنیدن...");
    } catch (err) {
      progressWrap.style.display = "none";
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
    setStatus("در حال نهایی‌سازی...");

    try {
      recording = false;
      await mic.stop();
      asr.stop();
      interimText.textContent = "";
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

  copyBtn.addEventListener("click", async () => {
    if (!transcriptArea.value) return;
    try {
      await navigator.clipboard.writeText(transcriptArea.value);
      setStatus("متن کپی شد");
    } catch (_) {
      transcriptArea.select();
      document.execCommand("copy");
      setStatus("متن انتخاب/کپی شد");
    }
  });

  clearBtn.addEventListener("click", () => {
    transcriptArea.value = "";
    interimText.textContent = "";
    setStatus("پاک شد");
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && recording) {
      stopRecording();
    }
  });

  if (eitaaBridge?.ready) {
    try { eitaaBridge.ready(); } catch (_) {}
  }
})();