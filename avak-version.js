(() => {
  if (window.__avakVersionPanel) return;
  window.__avakVersionPanel = true;

  // برای انتشار نسخه بعدی، VERSION و RELEASES را به‌روزرسانی کنید.
  const VERSION = "1.0.2";
  const RELEASES = [
    {
      version: "1.0.2",
      date: "2026-12-22",
      title: "بهبود روند کار با فایل و ویدئو",
      changes: [
        "حذف پنجره پلیر جداگانه از روند انتخاب و تبدیل فایل ویدیویی",
        "حفظ تبدیل مستقیم فایل ویدیویی به متن در بخش تبدیل فایل",
        "آماده‌سازی مسیر توسعه زیرنویس خودکار در پلیر اصلی برنامه"
      ]
    },
    {
      version: "1.0.1",
      date: "2026-12-22",
      title: "نمایش نسخه و سوابق تغییرات",
      changes: [
        "افزوده‌شدن بخش «درباره آواک» و نمایش شماره نسخه برنامه",
        "نمایش فهرست تغییرات نسخه‌های منتشرشده",
        "افزوده‌شدن استودیوی پخش ویدئو با امکان بارگذاری و نمایش زیرنویس SRT"
      ]
    },
    {
      version: "1.0.0",
      date: "",
      title: "نسخه پایه",
      changes: ["نسخه اولیه برنامه آواک"]
    }
  ];

  const isFa = document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";
  const labels = isFa
    ? { button: "نسخه", about: "درباره آواک", current: "نسخه فعلی", history: "تاریخچه تغییرات", close: "بستن", date: "تاریخ انتشار", footer: "آواک · ابزار هوشمند تبدیل گفتار به متن" }
    : { button: "Version", about: "About Avak", current: "Current version", history: "What's new", close: "Close", date: "Release date", footer: "Avak · Smart speech-to-text tools" };

  const style = document.createElement("style");
  style.textContent = `
    .av-version-trigger{position:fixed;z-index:10000;bottom:calc(14px + env(safe-area-inset-bottom));inset-inline-end:14px;display:flex;align-items:center;gap:7px;padding:8px 12px;border:1px solid rgba(148,163,184,.24);border-radius:999px;background:rgba(15,23,42,.88);backdrop-filter:blur(12px);color:#dbeafe;font:600 11px/1.2 inherit;box-shadow:0 5px 22px #0003;cursor:pointer;transition:transform .18s,border-color .18s}
    .av-version-trigger:hover{transform:translateY(-2px);border-color:#60a5fa}
    .av-version-dot{width:7px;height:7px;border-radius:50%;background:#34d399;box-shadow:0 0 0 3px #34d39922}
    .av-version-overlay{position:fixed;inset:0;z-index:10001;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,.76);backdrop-filter:blur(10px);font-family:inherit;color:#e5edf9}
    .av-version-dialog{width:min(520px,100%);max-height:min(82dvh,720px);overflow:auto;border:1px solid #ffffff18;border-radius:22px;background:linear-gradient(145deg,#172238,#0c1424);box-shadow:0 28px 90px #0009;padding:22px}
    .av-version-header{display:flex;justify-content:space-between;align-items:flex-start;gap:14px}
    .av-version-eyebrow{font-size:10px;letter-spacing:2px;color:#8da9d6;font-weight:800}
    .av-version-title{margin:5px 0 0;font-size:22px;font-weight:800;color:#f8fbff}
    .av-version-close{width:36px;height:36px;border:1px solid #ffffff20;border-radius:11px;background:#ffffff0a;color:#fff;font-size:22px;cursor:pointer}
    .av-version-current{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:20px 0;padding:16px;border:1px solid #60a5fa35;border-radius:16px;background:linear-gradient(110deg,#2563eb20,#6366f115)}
    .av-version-current small{display:block;color:#9eb0ca;font-size:11px;margin-bottom:5px}
    .av-version-number{font-size:27px;font-weight:850;letter-spacing:.3px;color:#fff}
    .av-version-pill{padding:6px 10px;border-radius:999px;background:#10b98120;color:#6ee7b7;font-size:10px;font-weight:800}
    .av-version-section{margin:18px 0 10px;color:#b8c7dc;font-size:12px;font-weight:800}
    .av-version-release{padding:14px 0;border-top:1px solid #ffffff12}
    .av-version-release-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .av-version-release strong{font-size:13px;color:#f1f5fb}
    .av-version-release time{font-size:10px;color:#8192ad}
    .av-version-release ul{margin:10px 0 0;padding-inline-start:19px;color:#b8c6da;font-size:12px;line-height:1.9}
    .av-version-footer{padding-top:12px;border-top:1px solid #ffffff12;color:#71829d;font-size:10px;text-align:center}
    @media(max-width:600px){.av-version-dialog{padding:17px;border-radius:20px}.av-version-title{font-size:19px}.av-version-trigger{bottom:calc(10px + env(safe-area-inset-bottom));inset-inline-end:10px}}
  `;
  document.head.appendChild(style);

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "av-version-trigger";
  trigger.setAttribute("aria-label", labels.about);
  trigger.innerHTML = '<span class="av-version-dot"></span><span>' + labels.button + ' ' + VERSION + '</span>';
  document.body.appendChild(trigger);

  function close() {
    document.querySelector(".av-version-overlay")?.remove();
  }

  function open() {
    close();
    const overlay = document.createElement("div");
    overlay.className = "av-version-overlay";
    overlay.innerHTML = `
      <section class="av-version-dialog" role="dialog" aria-modal="true" aria-labelledby="av-version-title">
        <div class="av-version-header">
          <div><div class="av-version-eyebrow">AVAK · ABOUT</div><h2 class="av-version-title" id="av-version-title">${labels.about}</h2></div>
          <button type="button" class="av-version-close" aria-label="${labels.close}">×</button>
        </div>
        <div class="av-version-current">
          <div><small>${labels.current}</small><div class="av-version-number">v${VERSION}</div></div>
          <span class="av-version-pill">LATEST</span>
        </div>
        <div class="av-version-section">${labels.history}</div>
        ${RELEASES.map(release => `
          <article class="av-version-release">
            <div class="av-version-release-head"><strong>v${release.version} · ${release.title}</strong><time>${release.date ? release.date : ""}</time></div>
            <ul>${release.changes.map(change => "<li>" + change + "</li>").join("")}</ul>
          </article>`).join("")}
        <div class="av-version-footer">${labels.footer}</div>
      </section>`;
    document.body.appendChild(overlay);
    overlay.querySelector(".av-version-close").addEventListener("click", close);
    overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
    const onKey = event => { if (event.key === "Escape") { close(); document.removeEventListener("keydown", onKey); } };
    document.addEventListener("keydown", onKey);
  }

  trigger.addEventListener("click", open);
})();
