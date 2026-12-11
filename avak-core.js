(() => {
  const TARGET_SAMPLE_RATE = 16000;
  const DB_NAME = "avak-eitaa-assets";
  const DB_VERSION = 1;
  const STORE_NAME = "assets";
  const REPO_RAW = "https://raw.githubusercontent.com/dkaraush/tinyasr/main";

  const TINYASR_ASSETS = {
    wasm: {
      id: "tinyasr.wasm",
      label: "TinyASR WebAssembly Engine",
      url: `${REPO_RAW}/web/tinyasr.wasm`,
      gzipped: false,
      approxBytes: 1500000,
    },
    vad: {
      id: "silero_vad.onnx",
      label: "Silero VAD",
      url: `${REPO_RAW}/models/silero_vad.onnx.gz`,
      gzipped: true,
      approxBytes: 1800000,
    },
    "en-fa": {
      id: "en-fa.tzf",
      label: "Persian / English",
      url: `${REPO_RAW}/models/en-fa.tzf.gz`,
      gzipped: true,
      approxBytes: 30100000,
    },
  };

  const LANGUAGE_MODEL_MAP = {
    fa: "en-fa",
    en: "en-fa",
    "en-fa": "en-fa",
  };

  const WORKLET_CODE = `
    class PcmDownsampleProcessor extends AudioWorkletProcessor {
      constructor(options) {
        super();
        this.targetRate = (options.processorOptions && options.processorOptions.targetRate) || 16000;
        this.chunkSize = (options.processorOptions && options.processorOptions.chunkSize) || 512;
        this.ringSize = Math.max(8192, this.chunkSize * 8);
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
        const ch = inputs[0] && inputs[0][0];
        if (!ch || !ch.length) return true;
        const ratio = sampleRate / this.targetRate;
        if (Math.abs(ratio - 1) < 0.001) {
          for (let i = 0; i < ch.length; i++) this.pushSample(ch[i]);
        } else {
          let pos = this.phase;
          while (pos < ch.length) {
            const i0 = Math.floor(pos);
            const frac = pos - i0;
            const s0 = i0 < 0 ? this.prevSample : ch[i0];
            const s1 = i0 + 1 < ch.length ? ch[i0 + 1] : ch[ch.length - 1];
            this.pushSample(s0 + (s1 - s0) * frac);
            pos += ratio;
          }
          this.phase = pos - ch.length;
          this.prevSample = ch[ch.length - 1];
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
    let x = null, M = 0, S = 0, pcmPtr = 0, pcmCap = 0;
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
      const out = [];
      for (const e of ev) {
        if (e.type === "commit") out.push({ type: "commit", text: wordsToText(e.words) });
        else if (e.type === "replace") out.push({ type: "replace", text: wordsToText(e.words) });
        else if (e.type === "partial") {
          const text = [wordsToText(e.open), wordsToText(e.tail)].filter(Boolean).join(" ").trim();
          out.push({ type: "partial", text });
        }
      }
      return out;
    }

    self.onmessage = (msg) => {
      const m = msg.data;
      try {
        if (m.type === "load") {
          pcmPtr = 0; pcmCap = 0;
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
        } else if (m.type === "start") {
          if (!M) throw new Error("Model not loaded");
          if (S) { x.tinyasr_session_free(S); S = 0; }
          const l = putStr(m.lang);
          S = x.tinyasr_session_new(M, l[0], 0, x.tinyasr_clock(), BEAM, 0);
          free(l);
          if (!S) throw new Error("tinyasr_session_new failed");
          postMessage({ type: "started" });
        } else if (m.type === "push") {
          if (!S) return postMessage({ type: "pushed" });
          const pcm = m.pcm;
          const jsonStr = withPcm(pcm, (p) => str(x.tinyasr_session_push(S, p, pcm.length)));
          postMessage({ type: "pushed", events: parseEvents(jsonStr) });
        } else if (m.type === "stop") {
          let events = [];
          if (S) {
            events = parseEvents(str(x.tinyasr_session_finish(S)));
            x.tinyasr_session_free(S);
            S = 0;
          }
          postMessage({ type: "stopped", events });
        }
      } catch (err) {
        postMessage({ type: "error", message: err instanceof Error ? err.message : String(err) });
      }
    };
  `;

  class WebModelManager {
    openDb() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(STORE_NAME)) {
            req.result.createObjectStore(STORE_NAME, { keyPath: "id" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    async getRecord(id) {
      const db = await this.openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => { db.close(); resolve(req.result || null); };
        req.onerror = () => { db.close(); reject(req.error); };
      });
    }
    async saveRecord(record) {
      const db = await this.openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      });
    }
    async gunzip(bytes) {
      const stream = new Blob([new Uint8Array(bytes).buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
      return new Response(stream).arrayBuffer();
    }
    async ensureAsset(desc, onProgress) {
      const existing = await this.getRecord(desc.id);
      if (existing) return existing.data;

      const res = await fetch(desc.url);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${desc.label}`);
      const total = parseInt(res.headers.get("content-length") || "0", 10) || desc.approxBytes;
      let raw;
      if (res.body) {
        const reader = res.body.getReader();
        const chunks = [];
        let loaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.byteLength;
          onProgress?.({ label: desc.label, percent: Math.min(100, Math.round((loaded / total) * 100)) });
        }
        raw = new Uint8Array(loaded);
        let off = 0;
        for (const c of chunks) { raw.set(c, off); off += c.byteLength; }
      } else {
        raw = new Uint8Array(await res.arrayBuffer());
      }
      const data = desc.gzipped ? await this.gunzip(raw) : raw.buffer;
      await this.saveRecord({ id: desc.id, data });
      return data;
    }
    async loadAssetsForLang(lang, onProgress) {
      const packKey = LANGUAGE_MODEL_MAP[lang] || "en-fa";
      const [wasm, vad, model] = await Promise.all([
        this.ensureAsset(TINYASR_ASSETS.wasm, onProgress),
        this.ensureAsset(TINYASR_ASSETS.vad, onProgress),
        this.ensureAsset(TINYASR_ASSETS[packKey], onProgress),
      ]);
      return { wasm, vad, model, key: packKey };
    }
  }

  class WebMicCapture {
    constructor() {
      this.stream = null;
      this.ctx = null;
      this.workletUrl = null;
      this.active = false;
    }
    async start(onChunk) {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: "interactive" });
      if (this.ctx.state === "suspended") await this.ctx.resume();

      const blob = new Blob([WORKLET_CODE], { type: "application/javascript" });
      this.workletUrl = URL.createObjectURL(blob);
      await this.ctx.audioWorklet.addModule(this.workletUrl);

      const src = this.ctx.createMediaStreamSource(this.stream);
      const node = new AudioWorkletNode(this.ctx, "avak-pcm-processor", {
        processorOptions: { targetRate: TARGET_SAMPLE_RATE, chunkSize: 1024 },
      });
      node.port.onmessage = (ev) => {
        if (this.active && ev.data instanceof Float32Array) onChunk(ev.data);
      };
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(node);
      node.connect(gain);
      gain.connect(this.ctx.destination);
      this.active = true;
    }
    async stop() {
      this.active = false;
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

  class WebTinyAsr {
    constructor() {
      this.worker = null;
      this.workerUrl = null;
      this.onEvent = null;
      this.loadedKey = "";
    }
    async load({ wasm, model, vad, key }) {
      if (this.worker && this.loadedKey === key) return;
      this.dispose();
      const blob = new Blob([WORKER_SCRIPT], { type: "application/javascript" });
      this.workerUrl = URL.createObjectURL(blob);
      this.worker = new Worker(this.workerUrl);

      await new Promise((resolve, reject) => {
        this.worker.onmessage = (ev) => {
          const d = ev.data;
          if (d.type === "loaded") {
            this.worker.onmessage = (e2) => {
              if (e2.data.type === "error") this.onEvent?.({ type: "error", message: e2.data.message });
              else if (Array.isArray(e2.data.events)) e2.data.events.forEach((item) => this.onEvent?.(item));
            };
            resolve();
          } else if (d.type === "error") {
            reject(new Error(d.message));
          }
        };
        this.worker.postMessage({ type: "load", wasm, model, vad }, [wasm, model, vad]);
      });
      this.loadedKey = key;
    }
    start(lang) {
      this.worker?.postMessage({ type: "start", lang: lang === "en-fa" ? "fa,en" : lang });
    }
    push(pcm) {
      this.worker?.postMessage({ type: "push", pcm }, [pcm.buffer]);
    }
    stop() {
      this.worker?.postMessage({ type: "stop" });
    }
    dispose() {
      this.worker?.terminate();
      this.worker = null;
      if (this.workerUrl) {
        URL.revokeObjectURL(this.workerUrl);
        this.workerUrl = null;
      }
      this.loadedKey = "";
    }
  }

  window.AvakWebCore = { WebModelManager, WebMicCapture, WebTinyAsr };
})();