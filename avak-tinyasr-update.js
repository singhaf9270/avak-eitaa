(() => {
  if (window.__avakTinyUpdater) return;
  window.__avakTinyUpdater = true;

  const DB = "avak-eitaa-offline-models";
  const STORE = "assets";
  const RAW = "https://raw.githubusercontent.com/dkaraush/tinyasr/main/";
  const FILES = {
    "tinyasr.wasm": ["web/tinyasr.wasm", false],
    "silero_vad.onnx": ["models/silero_vad.onnx.gz", true],
    "fa.tzf": ["models/fa.tzf.gz", true],
    "en-fa.tzf": ["models/en-fa.tzf.gz", true],
    "en-ru-uk.tzf": ["models/en-ru-uk.tzf.gz", true],
    "en-es-it-pt.tzf": ["models/en-es-it-pt.tzf.gz", true],
    "uz.tzf": ["models/uz.tzf.gz", true],
    "en-km.tzf": ["models/en-km.tzf.gz", true],
    "ar.tzf": ["models/ar.tzf.gz", true],
    "id-ms.tzf": ["models/id-ms.tzf.gz", true],
    "fr-de.tzf": ["models/fr-de.tzf.gz", true],
    "zh.tzf": ["models/zh.tzf.gz", true],
    "tr-az.tzf": ["models/tr-az.tzf.gz", true],
    "hi-mr-ur.tzf": ["models/hi-mr-ur.tzf.gz", true],
    "pl-cs-sk.tzf": ["models/pl-cs-sk.tzf.gz", true]
  };

  const fa = () => document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";
  const words = {
    title: "به‌روزرسانی موتور گفتار TinyASR",
    checking: "در حال بررسی نسخه موتور…",
    current: "موتور TinyASR به‌روز است.",
    available: "نسخه تازه‌ای از موتور یا مدل گفتار منتشر شده است.",
    download: "دریافت و نصب نسخه تازه",
    downloading: "در حال دریافت فایل‌های جدید…",
    ready: "نسخه تازه دریافت شد؛ برای استفاده از آن آواک را دوباره بارگذاری کن.",
    reload: "بارگذاری مجدد آواک",
    failed: "بررسی یا دریافت به‌روزرسانی ناموفق بود. اتصال اینترنت را بررسی کن.",
    none: "هنوز مدل TinyASR در این دستگاه ذخیره نشده است."
  };
  const en = {
    title: "TinyASR engine updates",
    checking: "Checking engine version…",
    current: "TinyASR is up to date.",
    available: "A newer speech engine or model is available.",
    download: "Download and install update",
    downloading: "Downloading updated files…",
    ready: "The update is ready. Reload Avak to use it.",
    reload: "Reload Avak",
    failed: "Could not check or download the update. Check your connection.",
    none: "No TinyASR model is cached on this device yet."
  };
  const t = () => fa() ? words : en;

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function getCached() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => { const out = req.result || []; db.close(); resolve(out); };
      req.onerror = () => { db.close(); reject(req.error); };
    });
  }
  async function saveRecord(record) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(record);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }
  async function latestCommit(path) {
    const url = "https://api.github.com/repos/dkaraush/tinyasr/commits?path=" + encodeURIComponent(path) + "&per_page=1";
    const response = await fetch(url, { cache: "no-store", headers: { Accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error("GitHub API " + response.status);
    const list = await response.json();
    if (!Array.isArray(list) || !list[0]) return null;
    return { sha: list[0].sha, time: Date.parse(list[0].commit?.committer?.date || list[0].commit?.author?.date || "") };
  }
  async function latestUpdates() {
    const records = await getCached();
    const cached = new Map(records.map(r => [r.id, r]));
    const updates = [];
    for (const [id, [path]] of Object.entries(FILES)) {
      const record = cached.get(id);
      if (!record?.data) continue;
      const latest = await latestCommit(path);
      if (latest?.time && record.savedAt && latest.time > record.savedAt + 60000) {
        updates.push({ id, path, sha: latest.sha, time: latest.time, record });
      }
    }
    return updates;
  }
  async function downloadUpdate(item, onProgress) {
    const [path, gzipped] = FILES[item.id];
    const response = await fetch(RAW + path + "?avak=" + item.sha, { cache: "no-store" });
    if (!response.ok) throw new Error("Asset HTTP " + response.status);
    let bytes = await response.arrayBuffer();
    if (gzipped) {
      if (typeof DecompressionStream === "undefined") throw new Error("Gzip decompression is unavailable");
      bytes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    }
    await saveRecord({ ...item.record, id: item.id, sizeBytes: bytes.byteLength, savedAt: Date.now(), data: bytes });
    onProgress?.(item.id);
  }

  let card, statusEl, action, pending = [], checking = false, downloading = false, ready = false, mode = "check";
  function mount() {
    if (card?.isConnected) return;
    const about = document.querySelector(".av-about-card");
    if (!about) return;
    card = document.createElement("section");
    card.className = "avak-engine-update";
    card.innerHTML = '<div class="avak-engine-update-head"><div><strong></strong><p></p></div><span class="avak-engine-version">TinyASR</span></div><div class="avak-engine-update-actions"><button type="button"></button><button type="button" hidden></button></div>';
    card.querySelector("strong").textContent = t().title;
    statusEl = card.querySelector("p");
    action = card.querySelector(".avak-engine-update-actions button");
    const reload = card.querySelectorAll("button")[1];
    action.textContent = t().checking;
    action.addEventListener("click", async () => {
      if (downloading || checking || ready) return;
      if (mode === "check") { await check(); return; }
      downloading = true;
      action.disabled = true;
      statusEl.textContent = t().downloading;
      try {
        for (const item of pending) await downloadUpdate(item);
        ready = true;
        statusEl.textContent = t().ready;
        action.hidden = true;
        reload.hidden = false;
        reload.textContent = t().reload;
      } catch (_) {
        statusEl.textContent = t().failed;
        action.disabled = false;
      } finally { downloading = false; }
    });
    reload.addEventListener("click", () => location.reload());
    const anchor = about.querySelector(".av-btn-row") || about.querySelector(".av-about-hero");
    if (anchor) anchor.insertAdjacentElement("afterend", card);
    else about.appendChild(card);
    check();
  }
  async function check() {
    if (checking) return;
    checking = true;
    try {
      const records = await getCached();
      if (!records.some(r => FILES[r.id] && r.data)) {
        statusEl.textContent = t().none;
        action.hidden = true;
        return;
      }
      pending = await latestUpdates();
      if (pending.length) {
        statusEl.textContent = t().available + " (" + pending.length + ")";
        action.textContent = t().download;
        action.hidden = false;
        action.disabled = false;
        mode = "download";
      } else {
        statusEl.textContent = t().current;
        action.textContent = fa() ? "بررسی دوباره" : "Check again";
        action.hidden = false;
        action.disabled = false;
        mode = "check";
      }
    } catch (_) {
      statusEl.textContent = t().failed;
      action.textContent = fa() ? "تلاش دوباره" : "Try again";
      action.hidden = false;
      action.disabled = false;
      mode = "check";
    } finally { checking = false; }
  }

  const observer = new MutationObserver(() => {
    if (!card?.isConnected) mount();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  mount();
  setInterval(() => { if (card?.isConnected && !downloading && !ready) check(); }, 6 * 60 * 60 * 1000);
  window.addEventListener("online", () => { if (card?.isConnected && !downloading && !ready) check(); });
})();