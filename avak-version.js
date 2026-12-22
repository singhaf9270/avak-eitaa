(() => {
  if (window.__avakVersionAbout) return;
  window.__avakVersionAbout = true;

  const VERSION = "1.0.3";
  const RELEASES = [
    {
      version: "1.0.3",
      date: "2026-12-22",
      title: "پلیر ویدئو با زیرنویس هوشمند زنده",
      changes: [
        "افزوده‌شدن پلیر ویدئو در بخش تبدیل فایل",
        "تولید زیرنویس زمان‌بندی‌شده از صدای ویدئوی در حال پخش با موتور API انتخاب‌شده",
        "نمایش زیرنویس روی تصویر ویدئو و هماهنگی با زمان پخش و توقف"
      ]
    },
    {
      version: "1.0.2",
      date: "2026-12-22",
      title: "بهبود روند کار با فایل و ویدئو",
      changes: [
        "حذف پنجره پلیر جداگانه از روند انتخاب و تبدیل فایل ویدیویی",
        "حفظ امکان تبدیل مستقیم فایل ویدیویی به متن"
      ]
    },
    {
      version: "1.0.1",
      date: "2026-12-22",
      title: "بهبودهای اولیه رابط کاربری",
      changes: ["افزوده‌شدن بخش سوابق انتشار در صفحه درباره آواک"]
    },
    {
      version: "1.0.0",
      date: "",
      title: "نسخه پایه",
      changes: ["نسخه اولیه برنامه آواک"]
    }
  ];

  const style = document.createElement("style");
  style.textContent = `
    .av-release-history{margin-top:22px;padding-top:18px;border-top:1px solid var(--av-border,rgba(148,163,184,.2))}
    .av-release-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
    .av-release-heading h3{margin:0;font-size:15px;font-weight:800;color:var(--av-text,inherit)}
    .av-release-current{font-size:11px;padding:5px 9px;border-radius:999px;background:var(--av-soft-bg,rgba(100,116,139,.12));color:var(--av-muted,inherit)}
    .av-release-item{padding:12px 0;border-top:1px solid var(--av-border,rgba(148,163,184,.14))}
    .av-release-item:first-of-type{border-top:0}
    .av-release-item-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
    .av-release-item strong{font-size:13px}
    .av-release-item time{font-size:10px;color:var(--av-muted,#94a3b8);white-space:nowrap}
    .av-release-item ul{margin:8px 0 0;padding-inline-start:20px;font-size:12px;line-height:1.9;color:var(--av-muted,inherit)}
  `;
  document.head.appendChild(style);

  function addHistory() {
    const card = document.querySelector(".av-about-card");
    if (!card || card.querySelector(".av-release-history")) return;
    const history = document.createElement("section");
    history.className = "av-release-history";
    const fa = document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";
    history.innerHTML = `
      <div class="av-release-heading">
        <h3>${fa ? "سوابق انتشار و تغییرات" : "Release history"}</h3>
        <span class="av-release-current">${fa ? "نسخه " : "Version "}${VERSION}</span>
      </div>
      ${RELEASES.map(item => `
        <article class="av-release-item">
          <div class="av-release-item-head">
            <strong>v${item.version} · ${item.title}</strong>
            <time>${item.date}</time>
          </div>
          <ul>${item.changes.map(change => "<li>" + change + "</li>").join("")}</ul>
        </article>`).join("")}
    `;
    const anchor = card.querySelector(".av-btn-row") || card.querySelector(".av-about-hero");
    if (anchor) anchor.insertAdjacentElement("afterend", history);
    else card.appendChild(history);
  }

  const observer = new MutationObserver(addHistory);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  addHistory();
})();
