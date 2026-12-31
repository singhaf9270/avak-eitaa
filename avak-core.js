(() => {
  if (window.AvakWebCore && window.AvakWebCore.version === "1.1.4") return;

  const TARGET_SAMPLE_RATE = 16000;
  const DB_NAME = "avak-eitaa-offline-models";
  const LEGACY_DB_NAME = "avak-eitaa-assets";
  const DB_VERSION = 1;
  const STORE_NAME = "assets";
  const REPO_RAW = "https://raw.githubusercontent.com/dkaraush/tinyasr/main";

  const TINYASR_ASSETS = {
    wasm: {
      id: "tinyasr.wasm",
      label: "موتور WebAssembly",
      labelEn: "TinyASR WebAssembly Engine",
      url: `${REPO_RAW}/web/tinyasr.wasm`,
      gzipped: false,
      approxBytes: 1500000,
    },
    vad: {
      id: "silero_vad.onnx",
      label: "تشخیص فعالیت گفتار (VAD)",
      labelEn: "Silero VAD",
      url: `${REPO_RAW}/models/silero_vad.onnx.gz`,
      gzipped: true,
      approxBytes: 1800000,
    },
    "en-fa": {
      id: "en-fa.tzf",
      label: "مدل گفتار فارسی / انگلیسی",
      labelEn: "Persian / English Speech Model",
      url: `${REPO_RAW}/models/en-fa.tzf.gz`,
      gzipped: true,
      approxBytes: 30100000,
    },
    fa: {
      id: "fa.tzf",
      label: "مدل فارسی TinyASR",
      labelEn: "TinyASR Persian Model",
      url: `${REPO_RAW}/models/fa.tzf.gz`,
      gzipped: true,
      approxBytes: 35800000,
    },
    "shenava-fa": {
      id: "shenava-rizeh-v1.6.tzf",
      label: "مدل فارسی Shenava Rizeh v1.6",
      labelEn: "Shenava Rizeh v1.6 Persian Model",
      url: "https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6/resolve/main/shenava-rizeh-v1.6.tzf",
      gzipped: false,
      approxBytes: 34600000,
    },
  };

  const LANGUAGE_MODEL_MAP = {
    fa: "fa",
    "fa-ir": "fa",
    "shenava-fa": "shenava-fa",
    en: "en-fa",
    "en-us": "en-fa",
    "en-gb": "en-fa",
    "en-fa": "en-fa",
    "fa-en": "en-fa",
    "fa,en": "en-fa",
    auto: "en-fa",
  };

  function getModelKeyForLang(lang) {
    const raw = String(lang || "fa").trim().toLowerCase();
    if (raw === "fa" || raw === "fa-ir") return "fa";
    if (raw === "shenava-fa") return "shenava-fa";
    if (raw === "fa,en" || raw === "fa-en" || raw === "en-fa" || raw === "auto") return "en-fa";
    return LANGUAGE_MODEL_MAP[raw] || "en-fa";
  }

  function normalizeLang(lang) {
    const raw = String(lang || "fa").trim().toLowerCase();
    if (!raw || raw === "en-fa" || raw === "fa-en" || raw === "fa,en" || raw === "auto") {
      return "fa,en";
    }
    if (raw.startsWith("fa")) return "fa";
    if (raw.startsWith("en")) return "en";
    return raw;
  }

  function computeRms(f32) {
    if (!f32 || !f32.length) return 0;
    let sum = 0;
    const step = f32.length > 2048 ? 2 : 1;
    let count = 0;
    for (let i = 0; i < f32.length; i += step) {
      const v = f32[i];
      sum += v * v;
      count++;
    }
    return count ? Math.sqrt(sum / count) : 0;
  }

  function cloneBuffer(buf) {
    if (buf instanceof ArrayBuffer) return buf.slice(0);
    if (ArrayBuffer.isView(buf)) {
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    }
    return buf;
  }

  const WORKLET_CODE = `
    class PcmDownsampleProcessor extends AudioWorkletProcessor {
      constructor(options) {
        super();
        this.targetRate = (options.processorOptions && options.processorOptions.targetRate) || 16000;
        this.chunkSize = (options.processorOptions && options.processorOptions.chunkSize) || 2048;
        this.ringSize = Math.max(16384, this.chunkSize * 8);
        this.ring = new Float32Array(this.ringSize);
        this.writePos = 0;
        this.readPos = 0;
        this.buffered = 0;
        this.phase = 0;
        this.prevSample = 0;
      }
      pushSample(s) {
        this.ring[this.writePos] = s;
        this.writePos = (this.writePos + 1) % this.ringSize;
        if (this.buffered < this.ringSize) this.buffered++;
        else this.readPos = (this.readPos + 1) % this.ringSize;
      }
      process(inputs) {
        const input = inputs[0];
        if (!input || !input.length) return true;
        const ch0 = input[0];
        if (!ch0 || !ch0.length) return true;
        const ch1 = input.length > 1 && input[1] && input[1].length === ch0.length ? input[1] : null;
        const len = ch0.length;
        const ratio = sampleRate / this.targetRate;

        const getSample = (idx) => {
          if (idx < 0) return this.prevSample;
          const i = idx < len ? idx : len - 1;
          return ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i];
        };

        if (Math.abs(ratio - 1) < 0.001) {
          for (let i = 0; i < len; i++) this.pushSample(getSample(i));
        } else {
          let pos = this.phase;
          while (pos < len) {
            const i0 = Math.floor(pos);
            const frac = pos - i0;
            const s0 = getSample(i0);
            const s1 = getSample(i0 + 1);
            this.pushSample(s0 + (s1 - s0) * frac);
            pos += ratio;
          }
          this.phase = pos - len;
          this.prevSample = getSample(len - 1);
        }

        while (this.buffered >= this.chunkSize) {
          const out = new Float32Array(this.chunkSize);
          const first = Math.min(this.chunkSize, this.ringSize - this.readPos);
          out.set(this.ring.subarray(this.readPos, this.readPos + first), 0);
          if (first < this.chunkSize) {
            out.set(this.ring.subarray(0, this.chunkSize - first), first);
          }
          this.readPos = (this.readPos + this.chunkSize) % this.ringSize;
          this.buffered -= this.chunkSize;
          this.port.postMessage(out, [out.buffer]);
        }
        return true;
      }
    }
    registerProcessor("avak-pcm-processor", PcmDownsampleProcessor);
  `;

  const WORKER_SCRIPT = `
    let x = null, M = 0, S = 0, pcmPtr = 0, pcmCap = 0, currentGen = 0;
    const BEAM = 1;
    const decoder = new TextDecoder("utf-8");
    const encoder = new TextEncoder();

    function mem() { return new Uint8Array(x.memory.buffer); }
    function str(ptr) {
      if (!ptr) return "";
      const u8 = mem();
      let end = ptr;
      while (u8[end] !== 0) end++;
      return decoder.decode(u8.subarray(ptr, end));
    }
    function put(bytes) {
      const p = x.tinyasr_alloc(bytes.length);
      if (!p) throw new Error("tinyasr_alloc failed");
      mem().set(bytes, p);
      return [p, bytes.length];
    }
    function putStr(s) { return put(encoder.encode(s + "\\0")); }
    function free(pair) { if (pair && pair[0]) x.tinyasr_dealloc(pair[0], pair[1]); }
    function withPcm(f32, fn) {
      const byteLen = f32.length * 4;
      if (!pcmPtr || pcmCap < byteLen) {
        if (pcmPtr) x.tinyasr_dealloc(pcmPtr, pcmCap);
        pcmCap = Math.max(byteLen, 32768);
        pcmPtr = x.tinyasr_alloc(pcmCap);
        if (!pcmPtr) throw new Error("tinyasr_alloc failed for PCM");
      }
      new Float32Array(x.memory.buffer, pcmPtr, f32.length).set(f32);
      return fn(pcmPtr);
    }
    function wordsToText(arr) {
      if (!arr) return "";
      const raw = typeof arr === "string"
        ? arr.trim()
        : Array.isArray(arr)
          ? arr.map((w) => (typeof w === "string" ? w : (w && (w.text || w.word || w.w || w.t)) || "")).filter(Boolean).join(" ")
          : "";
      return raw.replace(/\\s+([.,!?;:،؛؟])/g, "$1").replace(/[.]+$/g, "").trim();
    }
    function parseEvents(rawJson) {
      if (!rawJson) return [];
      let ev = [];
      try { ev = JSON.parse(rawJson); } catch (_) { return []; }
      if (!Array.isArray(ev)) ev = [ev];
      const out = [];
      for (const e of ev) {
        if (!e || typeof e !== "object") continue;
        if (e.type === "commit") {
          out.push({ type: "commit", text: wordsToText(e.words != null ? e.words : e.text) });
        } else if (e.type === "replace") {
          out.push({ type: "replace", text: wordsToText(e.words != null ? e.words : e.text) });
        } else if (e.type === "partial") {
          const openText = wordsToText(e.open);
          const tailText = wordsToText(e.tail);
          const text = e.text != null
            ? wordsToText(e.text)
            : [openText, tailText].filter(Boolean).join(" ").trim();
          out.push({ type: "partial", text, stableText: openText || "" });
        }
      }
      return out;
    }

    function openFreshSession(lang, gen) {
      if (!M) throw new Error("Model not loaded");
      if (S) { x.tinyasr_session_free(S); S = 0; }
      currentGen = gen || 0;
      const l = putStr(lang || "fa");
      S = x.tinyasr_session_new(M, l[0], 0, x.tinyasr_clock(), BEAM, 0);
      free(l);
      if (!S) throw new Error("tinyasr_session_new failed");
    }

    self.onmessage = (msg) => {
      const m = msg.data;
      try {
        if (m.type === "load") {
          pcmPtr = 0; pcmCap = 0; currentGen = 0;
          const mod = new WebAssembly.Module(m.wasm);
          x = new WebAssembly.Instance(mod, { env: { now: () => performance.now() / 1000 } }).exports;
          const a = put(new Uint8Array(m.model));
          const v = put(new Uint8Array(m.vad));
          const err = x.tinyasr_alloc(256);
          M = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
          free(a); free(v);
          const errMsg = str(err);
          x.tinyasr_dealloc(err, 256);
          if (!M) throw new Error(errMsg || "tinyasr_load failed");
          postMessage({ type: "loaded" });
        } else if (m.type === "start" || m.type === "reset") {
          openFreshSession(m.lang, m.gen);
          postMessage({ type: "started", gen: currentGen });
        } else if (m.type === "push") {
          if (!S || (m.gen != null && m.gen !== currentGen)) {
            postMessage({ type: "pushed", events: [], gen: m.gen, timelineEndSec: m.timelineEndSec });
            return;
          }
          const pcm = m.pcm;
          const jsonStr = withPcm(pcm, (p) => str(x.tinyasr_session_push(S, p, pcm.length)));
          postMessage({ type: "pushed", events: parseEvents(jsonStr), gen: currentGen, timelineEndSec: m.timelineEndSec });
        } else if (m.type === "stop") {
          let events = [];
          const gen = m.gen != null ? m.gen : currentGen;
          if (S) {
            if (!m.abort && (m.gen == null || m.gen === currentGen)) {
              events = parseEvents(str(x.tinyasr_session_finish(S)));
            }
            x.tinyasr_session_free(S);
            S = 0;
          }
          postMessage({ type: "stopped", events, gen });
        }
      } catch (err) {
        postMessage({ type: "error", message: err instanceof Error ? err.message : String(err), gen: m.gen });
      }
    };
  `;

  function createFallbackDownsampler(inputRate, targetRate, chunkSize, onChunk) {
    const ratio = inputRate / targetRate;
    const ringSize = Math.max(16384, chunkSize * 8);
    const ring = new Float32Array(ringSize);
    let writePos = 0, readPos = 0, buffered = 0, phase = 0, prevSample = 0;

    function pushSample(s) {
      ring[writePos] = s;
      writePos = (writePos + 1) % ringSize;
      if (buffered < ringSize) buffered++;
      else readPos = (readPos + 1) % ringSize;
    }

    return (ch0, ch1) => {
      const len = ch0.length;
      const getS = (idx) => {
        if (idx < 0) return prevSample;
        const i = idx < len ? idx : len - 1;
        return ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i];
      };
      if (Math.abs(ratio - 1) < 0.001) {
        for (let i = 0; i < len; i++) pushSample(getS(i));
      } else {
        let pos = phase;
        while (pos < len) {
          const i0 = Math.floor(pos);
          const frac = pos - i0;
          const s0 = getS(i0);
          const s1 = getS(i0 + 1);
          pushSample(s0 + (s1 - s0) * frac);
          pos += ratio;
        }
        phase = pos - len;
        prevSample = getS(len - 1);
      }
      while (buffered >= chunkSize) {
        const out = new Float32Array(chunkSize);
        const first = Math.min(chunkSize, ringSize - readPos);
        out.set(ring.subarray(readPos, readPos + first), 0);
        if (first < chunkSize) {
          out.set(ring.subarray(0, chunkSize - first), first);
        }
        readPos = (readPos + chunkSize) % ringSize;
        buffered -= chunkSize;
        onChunk(out);
      }
    };
  }

  class WebModelManager {
    openDb(name = DB_NAME) {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(name, DB_VERSION);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(STORE_NAME)) {
            req.result.createObjectStore(STORE_NAME, { keyPath: "id" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    async getRecordFrom(name, id) {
      const db = await this.openDb(name);
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => { db.close(); resolve(req.result || null); };
        req.onerror = () => { db.close(); reject(req.error); };
      });
    }
    async getRecord(id) {
      const primary = await this.getRecordFrom(DB_NAME, id).catch(() => null);
      if (primary && primary.data) return primary;
      const legacy = await this.getRecordFrom(LEGACY_DB_NAME, id).catch(() => null);
      if (legacy && legacy.data) {
        await this.saveRecord({
          id,
          sizeBytes: legacy.data.byteLength || 0,
          savedAt: Date.now(),
          data: legacy.data,
        }).catch(() => {});
        return legacy;
      }
      return null;
    }
    async saveRecord(record) {
      const normalized = {
        id: record.id,
        sizeBytes: record.sizeBytes || (record.data ? record.data.byteLength : 0),
        savedAt: record.savedAt || Date.now(),
        sourceSha: record.sourceSha || null,
        data: record.data,
      };
      const db = await this.openDb(DB_NAME);
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(normalized);
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      });
    }
    async hasCachedAssets(lang = "fa") {
      try {
        const packKey = getModelKeyForLang(lang);
        const [a, b, c] = await Promise.all([
          this.getRecord(TINYASR_ASSETS.wasm.id),
          this.getRecord(TINYASR_ASSETS.vad.id),
          this.getRecord(TINYASR_ASSETS[packKey].id),
        ]);
        return !!(a && b && c);
      } catch {
        return false;
      }
    }
    async gunzip(bytes) {
      if (typeof DecompressionStream === "undefined") {
        throw new Error("مرورگر شما از DecompressionStream پشتیبانی نمی‌کند.");
      }
      const stream = new Blob([new Uint8Array(bytes).buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
      return new Response(stream).arrayBuffer();
    }
    async fetchWithRetry(url, retries = 2) {
      let lastErr;
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res;
        } catch (err) {
          lastErr = err;
          if (attempt < retries) {
            await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
          }
        }
      }
      throw lastErr;
    }
    async ensureAsset(desc, onBytes, force = false, sourceSha = null) {
      const existing = await this.getRecord(desc.id);
      if (!force && existing && existing.data) {
        onBytes?.(desc.approxBytes, desc.approxBytes, desc, true);
        return existing.data;
      }

      if (!sourceSha) {
        try {
          const tree = await this.getRemoteTree();
          sourceSha = tree.get(this.getAssetRepoPath(desc)) || null;
        } catch { /* Continue downloading even when GitHub's API is unavailable. */ }
      }
      const res = await this.fetchWithRetry(desc.url, 2);
      const total = parseInt(res.headers.get("content-length") || "0", 10) || desc.approxBytes;
      let raw;
      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        const chunks = [];
        let loaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.byteLength;
          onBytes?.(loaded, total, desc, false);
        }
        raw = new Uint8Array(loaded);
        let off = 0;
        for (const c of chunks) { raw.set(c, off); off += c.byteLength; }
      } else {
        raw = new Uint8Array(await res.arrayBuffer());
        onBytes?.(raw.byteLength, raw.byteLength, desc, false);
      }

      const data = desc.gzipped ? await this.gunzip(raw) : raw.buffer;
      await this.saveRecord({ id: desc.id, data, sourceSha });
      return data;
    }
    async getRemoteTree() {
      if (this.remoteTreeCache && Date.now() - this.remoteTreeCachedAt < 600000) return this.remoteTreeCache;
      if (this.remoteTreePromise) return this.remoteTreePromise;
      this.remoteTreePromise = (async () => {
        const response = await this.fetchWithRetry("https://api.github.com/repos/dkaraush/tinyasr/git/trees/main?recursive=1", 1);
        const payload = await response.json();
        const map = new Map((payload.tree || []).filter((item) => item.type === "blob").map((item) => [item.path, item.sha]));
        this.remoteTreeCache = map;
        this.remoteTreeCachedAt = Date.now();
        return map;
      })().finally(() => { this.remoteTreePromise = null; });
      return this.remoteTreePromise;
    }
    getAssetRepoPath(desc) {
      const url = new URL(desc.url);
      if (url.hostname !== "raw.githubusercontent.com") return "";
      const parts = url.pathname.split("/").filter(Boolean);
      return parts.slice(3).join("/");
    }
    async checkForUpdates(lang = "fa") {
      const tree = await this.getRemoteTree();
      const packKey = getModelKeyForLang(lang);
      const list = [TINYASR_ASSETS.wasm, TINYASR_ASSETS.vad, TINYASR_ASSETS[packKey]];
      const updates = [];
      for (const desc of list) {
        const assetPath = this.getAssetRepoPath(desc);
        if (!assetPath) continue;
        const remoteSha = tree.get(assetPath);
        if (!remoteSha) continue;
        const cached = await this.getRecord(desc.id);
        if (cached && cached.sourceSha !== remoteSha) updates.push({ id: desc.id, label: desc.label, remoteSha });
      }
      return { available: updates.length > 0, updates };
    }
    async updateAssetsForLang(lang = "fa", onProgress) {
      const tree = await this.getRemoteTree();
      const packKey = getModelKeyForLang(lang);
      const list = [TINYASR_ASSETS.wasm, TINYASR_ASSETS.vad, TINYASR_ASSETS[packKey]];
      let updated = 0;
      for (const desc of list) {
        const assetPath = this.getAssetRepoPath(desc);
        if (!assetPath) continue;
        const remoteSha = tree.get(assetPath);
        if (!remoteSha) continue;
        const cached = await this.getRecord(desc.id);
        if (!cached || cached.sourceSha !== remoteSha) {
          await this.ensureAsset(desc, onProgress, true, remoteSha);
          updated++;
        }
      }
      return { updated };
    }
    async loadAssetsForLang(lang, onProgress) {
      const packKey = getModelKeyForLang(lang);
      const list = [TINYASR_ASSETS.wasm, TINYASR_ASSETS.vad, TINYASR_ASSETS[packKey]];
      const isFa = document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";

      const state = new Map();
      for (const item of list) {
        state.set(item.id, { loaded: 0, total: item.approxBytes });
      }
      let lastPercent = 0;

      const report = (loaded, total, desc, cached) => {
        state.set(desc.id, { loaded, total: Math.max(total, loaded) });
        let sumLoaded = 0, sumTotal = 0;
        for (const v of state.values()) {
          sumLoaded += v.loaded;
          sumTotal += v.total;
        }
        const pct = Math.min(100, Math.max(lastPercent, Math.round((sumLoaded / Math.max(1, sumTotal)) * 100)));
        lastPercent = pct;
        if (!cached) {
          onProgress?.({
            label: isFa ? desc.label : desc.labelEn,
            percent: pct,
            loadedBytes: sumLoaded,
            totalBytes: sumTotal,
          });
        }
      };

      const [wasm, vad, model] = await Promise.all(
        list.map((desc) => this.ensureAsset(desc, report))
      );
      return { wasm, vad, model, key: packKey };
    }
  }

  class WebMicCapture {
    constructor() {
      this.stream = null;
      this.ctx = null;
      this.workletUrl = null;
      this.node = null;
      this.active = false;
    }
    async start(onChunk, onLevel, sourceStream = null) {
      this.stream = sourceStream || await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: "interactive" });
      if (this.ctx.state === "suspended") await this.ctx.resume();

      const src = this.ctx.createMediaStreamSource(this.stream);
      const silentGain = this.ctx.createGain();
      silentGain.gain.value = 0;

      const emit = (chunk) => {
        if (!this.active) return;
        if (onLevel) onLevel(computeRms(chunk));
        onChunk(chunk);
      };

      let usedWorklet = false;
      if (this.ctx.audioWorklet && typeof AudioWorkletNode !== "undefined") {
        try {
          const blob = new Blob([WORKLET_CODE], { type: "application/javascript" });
          this.workletUrl = URL.createObjectURL(blob);
          await this.ctx.audioWorklet.addModule(this.workletUrl);
          const node = new AudioWorkletNode(this.ctx, "avak-pcm-processor", {
            processorOptions: { targetRate: TARGET_SAMPLE_RATE, chunkSize: 1024 },
          });
          node.port.onmessage = (ev) => {
            if (this.active && ev.data instanceof Float32Array) emit(ev.data);
          };
          src.connect(node);
          node.connect(silentGain);
          silentGain.connect(this.ctx.destination);
          this.node = node;
          usedWorklet = true;
        } catch (_) {
          usedWorklet = false;
        }
      }

      if (!usedWorklet) {
        const proc = this.ctx.createScriptProcessor(4096, 1, 1);
        const down = createFallbackDownsampler(this.ctx.sampleRate, TARGET_SAMPLE_RATE, 1024, emit);
        proc.onaudioprocess = (e) => {
          if (!this.active) return;
          down(e.inputBuffer.getChannelData(0), null);
        };
        src.connect(proc);
        proc.connect(silentGain);
        silentGain.connect(this.ctx.destination);
        this.node = proc;
      }

      this.active = true;
    }
    async stop() {
      this.active = false;
      if (this.node) {
        try { this.node.disconnect(); } catch {}
        if (this.node.onaudioprocess) this.node.onaudioprocess = null;
        this.node = null;
      }
      if (this.stream) {
        this.stream.getTracks().forEach((t) => t.stop());
        this.stream = null;
      }
      if (this.ctx) {
        await this.ctx.close().catch(() => {});
        this.ctx = null;
      }
      if (this.workletUrl) {
        URL.revokeObjectURL(this.workletUrl);
        this.workletUrl = null;
      }
    }
  }

  /**
   * Zero-interference video audio feeder.
   * Decodes local video audio once to 16kHz mono PCM and feeds small 0.25s slices
   * synced to video.currentTime without touching the <video> audio graph.
   */
  class WebDecodedAudioFeeder {
    constructor(mediaEl, file) {
      this.mediaEl = mediaEl;
      this.file = file;
      this.mono = null;
      this.durationSec = 0;
      this.timer = null;
      this.active = false;
      this.pausedBySeek = false;
      this.fedSec = 0;
      this.lookaheadSec = 0.28;
      this.prebufferUntilSec = 0;
      this.onChunk = null;
      this.onLevel = null;
      this.onResync = null;
    }

    static canDecode(file, mediaEl) {
      if (!file) return false;
      const MAX_BYTES = 65 * 1024 * 1024;
      const MAX_DUR = 900;
      if (file.size && file.size > MAX_BYTES) return false;
      const dur = mediaEl && Number.isFinite(mediaEl.duration) ? mediaEl.duration : 0;
      if (dur > MAX_DUR) return false;
      return true;
    }

    async prepare() {
      if (this.mono) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error("Web Audio unavailable");

      let ab = await this.file.arrayBuffer();
      const ctx = new AudioCtx({ latencyHint: "playback" });
      try {
        const audioBuf = await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("decodeAudioData timeout")), 10000);
          const done = (res) => { clearTimeout(timeout); resolve(res); };
          const fail = (err) => { clearTimeout(timeout); reject(err); };
          const p = ctx.decodeAudioData(ab, done, fail);
          if (p && typeof p.then === "function") p.then(done, fail);
        });
        ab = null;

        const srcRate = audioBuf.sampleRate || TARGET_SAMPLE_RATE;
        const srcLen = audioBuf.length;
        const numCh = Math.max(1, audioBuf.numberOfChannels);
        this.durationSec = audioBuf.duration || (srcLen / srcRate);

        const ratio = srcRate / TARGET_SAMPLE_RATE;
        const outLen = Math.max(1, Math.floor(srcLen / ratio));
        const out = new Float32Array(outLen);
        const channels = [];
        for (let c = 0; c < numCh; c++) channels.push(audioBuf.getChannelData(c));
        const invCh = 1 / numCh;
        const yieldEvery = 120000;

        if (Math.abs(ratio - 1) < 0.001) {
          for (let i = 0; i < outLen; i++) {
            let s = 0;
            for (let c = 0; c < numCh; c++) s += channels[c][i];
            out[i] = s * invCh;
            if (i > 0 && i % yieldEvery === 0) await new Promise((r) => setTimeout(r, 0));
          }
        } else {
          for (let i = 0; i < outLen; i++) {
            const pos = i * ratio;
            const i0 = Math.floor(pos);
            const i1 = i0 + 1 < srcLen ? i0 + 1 : srcLen - 1;
            const frac = pos - i0;
            let s0 = 0, s1 = 0;
            for (let c = 0; c < numCh; c++) {
              s0 += channels[c][i0];
              s1 += channels[c][i1];
            }
            out[i] = (s0 + (s1 - s0) * frac) * invCh;
            if (i > 0 && i % yieldEvery === 0) await new Promise((r) => setTimeout(r, 0));
          }
        }
        this.mono = out;
      } finally {
        ab = null;
        await ctx.close().catch(() => {});
      }
    }

    syncTo(sec) {
      this.fedSec = Math.max(0, Math.min(this.durationSec || 0, Number(sec) || 0));
    }

    pauseFeeding() {
      this.pausedBySeek = true;
      this.onLevel?.(0);
    }

    resumeFeeding(sec) {
      if (sec != null) {
        this.prebufferUntilSec = Math.max(0, Number(sec) || 0);
        this.syncTo(sec);
      }
      this.pausedBySeek = false;
    }

    async start(onChunk, onLevel, onResync, startAtSec) {
      this.stop();
      await this.prepare();
      this.onChunk = onChunk;
      this.onLevel = onLevel;
      this.onResync = onResync;
      this.pausedBySeek = false;
      this.prebufferUntilSec = Math.max(0, Number(startAtSec) || 0);
      this.syncTo(startAtSec != null
        ? startAtSec
        : (this.mediaEl ? (this.mediaEl.currentTime || 0) : 0));
      this.active = true;

      const tick = () => {
        if (!this.active || this.pausedBySeek || !this.mono || !this.mediaEl) return;
        if (this.mediaEl.paused || this.mediaEl.ended || this.mediaEl.seeking) {
          this.onLevel?.(0);
          return;
        }
        const cur = this.mediaEl.currentTime || 0;
        // The initial range has already been recognized before playback. Do not
        // feed it again while the video catches up with the prebuffer cursor.
        if (cur < this.prebufferUntilSec) {
          this.onLevel?.(0);
          return;
        }
        const target = Math.min(this.durationSec, cur + this.lookaheadSec);

        // Large unexpected jump not handled by seek events
        if (cur < this.fedSec - 0.85 || cur > this.fedSec + 2.4) {
          this.fedSec = Math.max(0, cur);
          this.onResync?.(this.fedSec);
          return;
        }

        const delta = target - this.fedSec;
        if (delta < 0.14) return;

        // Keep slices compact (~0.28s max) so worker never blocks > 40ms
        const endSec = Math.min(target, this.fedSec + 0.28);
        const startIdx = Math.max(0, Math.floor(this.fedSec * TARGET_SAMPLE_RATE));
        const endIdx = Math.min(this.mono.length, Math.floor(endSec * TARGET_SAMPLE_RATE));
        this.fedSec = endSec;

        if (endIdx > startIdx) {
          const slice = this.mono.slice(startIdx, endIdx);
          const rms = computeRms(slice);
          this.onLevel?.(rms);
          this.onChunk?.(slice, rms, this.fedSec - (endIdx - startIdx) / TARGET_SAMPLE_RATE, this.fedSec);
        }
      };

      tick();
      this.timer = setInterval(tick, 150);
    }

    stop() {
      this.active = false;
      this.pausedBySeek = false;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      this.onLevel?.(0);
    }

    dispose() {
      this.stop();
      this.mono = null;
      this.durationSec = 0;
    }
  }

  /**
   * Fallback live audio tap for very large (>65MB / >15m) or undecodable containers.
   */
  class WebMediaAudioTap {
    constructor(mediaEl) {
      this.mediaEl = mediaEl;
      this.tapGain = null;
      this.node = null;
      this.silentGain = null;
      this.capCtx = null;
      this.capSrc = null;
      this.active = false;
      this.pausedBySeek = false;
    }

    static ensureGraph(mediaEl) {
      if (mediaEl.__avakAudioGraph && mediaEl.__avakAudioGraph.ctx && mediaEl.__avakAudioGraph.ctx.state !== "closed") {
        return mediaEl.__avakAudioGraph;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error("Web Audio API در این مرورگر پشتیبانی نمی‌شود.");
      const ctx = new AudioCtx({ latencyHint: "playback" });
      const source = ctx.createMediaElementSource(mediaEl);
      const playbackGain = ctx.createGain();
      playbackGain.gain.value = 1;
      source.connect(playbackGain);
      playbackGain.connect(ctx.destination);
      const graph = { ctx, source, playbackGain };
      mediaEl.__avakAudioGraph = graph;
      return graph;
    }

    static async destroyGraph(mediaEl) {
      const g = mediaEl && mediaEl.__avakAudioGraph;
      if (!g) return;
      mediaEl.__avakAudioGraph = null;
      try { g.source.disconnect(); } catch {}
      try { g.playbackGain.disconnect(); } catch {}
      if (g.ctx && g.ctx.state !== "closed") {
        await g.ctx.close().catch(() => {});
      }
    }

    pauseFeeding() { this.pausedBySeek = true; }
    resumeFeeding() { this.pausedBySeek = false; }

    async start(onChunk, onLevel) {
      this.stop();
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error("Web Audio API در این مرورگر پشتیبانی نمی‌شود.");

      const emit = (chunk) => {
        if (!this.active || this.pausedBySeek || !this.mediaEl || this.mediaEl.paused || this.mediaEl.ended || this.mediaEl.seeking) return;
        const rms = computeRms(chunk);
        if (onLevel) onLevel(rms);
        onChunk(chunk, rms);
      };

      if (typeof this.mediaEl.captureStream === "function") {
        try {
          const stream = this.mediaEl.captureStream();
          const audioTracks = stream.getAudioTracks();
          if (audioTracks && audioTracks.length > 0) {
            const audioOnly = new MediaStream(audioTracks);
            const ctx = new AudioCtx({ latencyHint: "playback" });
            if (ctx.state === "suspended") await ctx.resume();
            const src = ctx.createMediaStreamSource(audioOnly);
            const proc = ctx.createScriptProcessor(8192, 2, 1);
            const silentGain = ctx.createGain();
            silentGain.gain.value = 0;
            const down = createFallbackDownsampler(ctx.sampleRate, TARGET_SAMPLE_RATE, 2048, emit);
            proc.onaudioprocess = (e) => {
              if (!this.active || this.pausedBySeek || this.mediaEl.paused || this.mediaEl.ended || this.mediaEl.seeking) return;
              const ch0 = e.inputBuffer.getChannelData(0);
              const ch1 = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : null;
              down(ch0, ch1);
            };
            src.connect(proc);
            proc.connect(silentGain);
            silentGain.connect(ctx.destination);
            this.capCtx = ctx;
            this.capSrc = src;
            this.node = proc;
            this.silentGain = silentGain;
            this.pausedBySeek = false;
            this.active = true;
            return;
          }
        } catch (_) {}
      }

      const graph = WebMediaAudioTap.ensureGraph(this.mediaEl);
      const { ctx, source } = graph;
      if (ctx.state === "suspended") await ctx.resume();

      const tapGain = ctx.createGain();
      tapGain.gain.value = 1;
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      const proc = ctx.createScriptProcessor(8192, 2, 1);
      const down = createFallbackDownsampler(ctx.sampleRate, TARGET_SAMPLE_RATE, 2048, emit);
      proc.onaudioprocess = (e) => {
        if (!this.active || this.pausedBySeek || this.mediaEl.paused || this.mediaEl.ended || this.mediaEl.seeking) return;
        const ch0 = e.inputBuffer.getChannelData(0);
        const ch1 = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : null;
        down(ch0, ch1);
      };
      source.connect(tapGain);
      tapGain.connect(proc);
      proc.connect(silentGain);
      silentGain.connect(ctx.destination);

      this.tapGain = tapGain;
      this.node = proc;
      this.silentGain = silentGain;
      this.pausedBySeek = false;
      this.active = true;
    }

    stop() {
      this.active = false;
      this.pausedBySeek = false;
      const g = this.mediaEl && this.mediaEl.__avakAudioGraph;
      if (g && g.source && this.tapGain) {
        try { g.source.disconnect(this.tapGain); } catch {}
      }
      if (this.tapGain) {
        try { this.tapGain.disconnect(); } catch {}
        this.tapGain = null;
      }
      if (this.capSrc) {
        try { this.capSrc.disconnect(); } catch {}
        this.capSrc = null;
      }
      if (this.node) {
        try { this.node.disconnect(); } catch {}
        if (this.node.onaudioprocess) this.node.onaudioprocess = null;
        this.node = null;
      }
      if (this.silentGain) {
        try { this.silentGain.disconnect(); } catch {}
        this.silentGain = null;
      }
      if (this.capCtx) {
        this.capCtx.close().catch(() => {});
        this.capCtx = null;
      }
    }
  }

  /**
   * Hang-proof WebTinyAsr wrapper:
   * - Single-in-flight main-thread queue (worker NEVER builds up stale backlog!)
   * - Session generation tagging (stale results after seek are dropped cleanly)
   * - Instant reset (<1ms, skips slow session_finish on seek)
   * - 6.5s watchdog that auto-recovers if WASM ever stalls
   */
  class WebTinyAsr {
    constructor() {
      this.worker = null;
      this.workerUrl = null;
      this.onEvent = null;
      this.lastProcessedTimeSec = null;
      this.loadedKey = "";
      this._bundleBackup = null;
      this._lastLang = "fa";
      this.sessionGen = 0;
      this.isPushing = false;
      this.pendingQueue = [];
      this.pendingSamples = 0;
      this.maxPendingSamples = TARGET_SAMPLE_RATE * 1.1; // ~1.1s max queue
      this.watchdogTimer = null;
      this._recovering = false;
      this._stopResolvers = [];
      this._startResolvers = [];
    }

    clearPending() {
      this.pendingQueue.length = 0;
      this.pendingSamples = 0;
    }

    _armWatchdog() {
      this._clearWatchdog();
      this.watchdogTimer = setTimeout(() => {
        if (!this.worker || this._recovering) return;
        this._recoverWorker();
      }, 6500);
    }

    _clearWatchdog() {
      if (this.watchdogTimer) {
        clearTimeout(this.watchdogTimer);
        this.watchdogTimer = null;
      }
    }

    async _recoverWorker() {
      if (this._recovering || !this._bundleBackup) return;
      this._recovering = true;
      const savedBundle = this._bundleBackup;
      const savedLang = this._lastLang;
      const savedCb = this.onEvent;
      try {
        this.dispose();
        this.onEvent = savedCb;
        await this.load(savedBundle);
        await this.start(savedLang);
      } catch (err) {
        this.onEvent?.({ type: "error", message: err instanceof Error ? err.message : String(err) });
      } finally {
        this._recovering = false;
      }
    }

    async load({ wasm, model, vad, key }) {
      if (this.worker && this.loadedKey === key) return;
      this.dispose();
      // Keep an un-transferred copy so watchdog can cleanly recover if ever needed
      this._bundleBackup = {
        wasm: cloneBuffer(wasm),
        model: cloneBuffer(model),
        vad: cloneBuffer(vad),
        key,
      };
      const blob = new Blob([WORKER_SCRIPT], { type: "application/javascript" });
      this.workerUrl = URL.createObjectURL(blob);
      this.worker = new Worker(this.workerUrl);

      const wasmBuf = cloneBuffer(this._bundleBackup.wasm);
      const modelBuf = cloneBuffer(this._bundleBackup.model);
      const vadBuf = cloneBuffer(this._bundleBackup.vad);

      await new Promise((resolve, reject) => {
        const loadTimeout = setTimeout(() => reject(new Error("TinyASR load timed out")), 25000);
        this.worker.onmessage = (ev) => {
          const d = ev.data;
          if (d.type === "loaded") {
            clearTimeout(loadTimeout);
            this.worker.onmessage = (e2) => this._handleWorkerMessage(e2.data);
            resolve();
          } else if (d.type === "error") {
            clearTimeout(loadTimeout);
            reject(new Error(d.message));
          }
        };
        this.worker.onerror = (err) => {
          clearTimeout(loadTimeout);
          reject(new Error(err.message || "Worker error"));
        };
        this.worker.postMessage({ type: "load", wasm: wasmBuf, model: modelBuf, vad: vadBuf }, [wasmBuf, modelBuf, vadBuf]);
      });
      this.loadedKey = key;
    }

    _handleWorkerMessage(msg) {
      if (msg.type === "pushed") {
        this.isPushing = false;
        this._clearWatchdog();
        if (msg.gen === this.sessionGen && Array.isArray(msg.events)) {
          if (Number.isFinite(msg.timelineEndSec)) this.lastProcessedTimeSec = msg.timelineEndSec;
          msg.events.forEach((item) => this.onEvent?.(item));
        }
        this._flushQueue();
      } else if (msg.type === "started") {
        this.isPushing = false;
        this._clearWatchdog();
        const list = this._startResolvers.splice(0);
        list.forEach((fn) => fn());
        this._flushQueue();
      } else if (msg.type === "stopped") {
        this.isPushing = false;
        this._clearWatchdog();
        if (msg.gen === this.sessionGen && Array.isArray(msg.events)) {
          msg.events.forEach((item) => this.onEvent?.(item));
        }
        const list = this._stopResolvers.splice(0);
        list.forEach((fn) => fn());
      } else if (msg.type === "error") {
        this.isPushing = false;
        this._clearWatchdog();
        if (msg.gen == null || msg.gen === this.sessionGen) {
          this.onEvent?.({ type: "error", message: msg.message });
        }
        this._startResolvers.splice(0).forEach((fn) => fn());
        this._stopResolvers.splice(0).forEach((fn) => fn());
      }
    }

    start(lang) {
      if (!this.worker) return Promise.resolve();
      this.clearPending();
      this.isPushing = false;
      this.lastProcessedTimeSec = null;
      this._lastLang = lang || "fa";
      this.sessionGen++;
      const gen = this.sessionGen;
      const norm = normalizeLang(this._lastLang);
      return new Promise((resolve) => {
        const timer = setTimeout(resolve, 1200);
        this._startResolvers.push(() => { clearTimeout(timer); resolve(); });
        this.worker.postMessage({ type: "start", lang: norm, gen });
      });
    }

    resetInstant(lang) {
      if (!this.worker) return Promise.resolve();
      this.clearPending();
      this.lastProcessedTimeSec = null;
      this._lastLang = lang || this._lastLang || "fa";
      this.sessionGen++;
      const gen = this.sessionGen;
      const norm = normalizeLang(this._lastLang);
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          this.isPushing = false;
          resolve();
        }, 1200);
        this._startResolvers.push(() => { clearTimeout(timer); resolve(); });
        this.worker.postMessage({ type: "reset", lang: norm, gen });
      });
    }

    async pushAndWait(pcm, timelineEndSec) {
      if (!this.worker || this._recovering || !pcm || !pcm.length) return false;
      // Preserve every preroll sample instead of allowing the live queue to drop audio.
      while (this.worker && (this.isPushing || this.pendingQueue.length)) {
        await new Promise((resolve) => setTimeout(resolve, 8));
      }
      if (!this.worker || this._recovering) return false;
      const accepted = this.push(pcm, timelineEndSec);
      if (!accepted) return false;
      while (this.worker && (this.isPushing || this.pendingQueue.length)) {
        await new Promise((resolve) => setTimeout(resolve, 8));
      }
      return !!this.worker;
    }

    push(pcm, timelineEndSec) {
      if (!this.worker || this._recovering || !pcm || !pcm.length) return false;
      const copy = pcm instanceof Float32Array ? pcm : Float32Array.from(pcm);
      // Bound pending queue so stale audio NEVER builds up
      while (this.pendingQueue.length > 0 && this.pendingSamples + copy.length > this.maxPendingSamples) {
        const dropped = this.pendingQueue.shift();
        this.pendingSamples -= dropped.pcm.length;
      }
      this.pendingQueue.push({ pcm: copy, timelineEndSec: Number.isFinite(timelineEndSec) ? timelineEndSec : null });
      this.pendingSamples += copy.length;
      if (!this.isPushing) {
        this._flushQueue();
      }
      return true;
    }

    _flushQueue() {
      if (!this.worker || this._recovering || this.isPushing || this.pendingQueue.length === 0) return;
      let merged;
      let timelineEndSec = null;
      if (this.pendingQueue.length === 1) {
        const item = this.pendingQueue.shift();
        merged = item.pcm;
        timelineEndSec = item.timelineEndSec;
      } else {
        merged = new Float32Array(this.pendingSamples);
        let off = 0;
        for (const item of this.pendingQueue) {
          merged.set(item.pcm, off);
          off += item.pcm.length;
          if (Number.isFinite(item.timelineEndSec)) timelineEndSec = item.timelineEndSec;
        }
        this.pendingQueue.length = 0;
      }
      this.pendingSamples = 0;
      this.isPushing = true;
      this._armWatchdog();
      this.worker.postMessage({ type: "push", pcm: merged, gen: this.sessionGen, timelineEndSec }, [merged.buffer]);
    }

    stop(abort = false) {
      this.clearPending();
      if (!this.worker) return Promise.resolve();
      const gen = this.sessionGen;
      if (abort) this.sessionGen++;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          this.isPushing = false;
          resolve();
        }, abort ? 400 : 1400);
        this._stopResolvers.push(() => { clearTimeout(timer); resolve(); });
        this.worker.postMessage({ type: "stop", abort, gen });
      });
    }

    async reset(lang) {
      await this.resetInstant(lang);
    }

    dispose() {
      this._clearWatchdog();
      this.clearPending();
      this.isPushing = false;
      this.sessionGen++;
      this._stopResolvers.splice(0).forEach((fn) => fn());
      this._startResolvers.splice(0).forEach((fn) => fn());
      this.worker?.terminate();
      this.worker = null;
      if (this.workerUrl) {
        URL.revokeObjectURL(this.workerUrl);
        this.workerUrl = null;
      }
      this.loadedKey = "";
    }
  }

  window.AvakWebCore = {
    version: "1.1.4",
    WebModelManager,
    WebMicCapture,
    WebDecodedAudioFeeder,
    WebMediaAudioTap,
    WebTinyAsr,
    normalizeLang,
    computeRms,
  };
})();
