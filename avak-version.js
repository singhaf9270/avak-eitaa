(() => {
  if (window.__avakVersionAbout) return;
  window.__avakVersionAbout = true;

  const VERSION = "1.0.6";
  const RELEASES = [
    {
      version: "1.0.6",
      date: "2026-12-25",
      titleFa: "زیرنویس جمله‌ای با هایلایت کلمه و نمایش تمام‌صفحه",
      titleEn: "Final Sentence Captions with Word Highlight & Fullscreen Support",
      changesFa: [
        "نمایش فقط جمله‌های نهایی و جلوگیری از اضافه‌شدن تدریجی متن ناقص",
        "هایلایت کلمه جاری با حرکت پخش ویدئو",
        "حفظ لایه زیرنویس سفارشی در حالت تمام‌صفحه"
      ],
      changesEn: [
        "Shows finalized sentences only without incremental partial text",
        "Highlights the current word in sync with video playback",
        "Keeps the custom subtitle overlay visible in fullscreen"
      ]
    },
    {
      version: "1.0.5",
      date: "2026-12-25",
      titleFa: "زیرنویس پیش‌نگر با بافر اولیه ۲۵ ثانیه‌ای",
      titleEn: "Predictive Subtitles with a 25-Second Initial Buffer",
      changesFa: [
        "افزوده‌شدن آماده‌سازی زیرنویس پیش از شروع پخش ویدئو",
        "پردازش اولیه ۲۵ ثانیه از ویدئو در موتور آفلاین و API",
        "مخفی‌شدن فرضیه‌های موقت و نمایش جمله‌های نهایی و زمان‌بندی‌شده",
        "ادامه پردازش از انتهای بافر برای جلوگیری از تشخیص دوباره صدا",
        "افزوده‌شدن انتظار کنترل‌شده برای موتور آفلاین تا هیچ بخشی از صدای بافر حذف نشود"
      ],
      changesEn: [
        "Added subtitle pre-processing before video playback starts",
        "Pre-processes the first 25 seconds with both offline and API engines",
        "Hides interim hypotheses and keeps finalized timestamped captions",
        "Resumes recognition at the end of the initial buffer to avoid duplicate audio",
        "Adds backpressure for offline recognition so preroll audio is not dropped"
      ]
    },
    {
      version: "1.0.4",
      date: "2026-12-22",
      titleFa: "بازطراحی زیرنویس زنده همزمان و ارتقای کامل رابط کاربری",
      titleEn: "Rebuilt Real-Time Live Subtitles & Major UI Upgrade",
      changesFa: [
        "رفع کامل خطای تبدیل زنده و نمایش همزمان زیرنویس روی ویدئو بدون تأخیر و پرش",
        "پشتیبانی همزمان از هر دو موتور آفلاین (TinyASR) و API با امکان سوییچ سریع داخل پلیر",
        "افزودن متن تعاملی زمان‌بندی‌شده (کلیک روی هر جمله برای پرش به همان لحظه ویدئو)",
        "افزودن خروجی مستقیم زیرنویس با فرمت‌های SRT و VTT و کپی سریع",
        "پشتیبانی از زیرنویس در حالت تمام‌صفحه (Fullscreen)، کنترل اندازه فونت و پس‌زمینه زیرنویس",
        "بهبود پایداری ضبط زنده و جلوگیری از حذف کلمات پایانی هنگام توقف",
        "ارتقای ظاهری بخش‌های مختلف برنامه، کارت‌ها، دکمه‌ها، انیمیشن‌ها و تایپوگرافی فارسی"
      ],
      changesEn: [
        "Fixed live speech-to-text conversion and simultaneous real-time video subtitles",
        "Unified dual-engine support (Offline TinyASR + API mode) with quick switcher inside the player",
        "Added interactive clickable timestamped live transcript panel",
        "Added one-click SRT / VTT subtitle export and clipboard copy",
        "Added fullscreen subtitle support, font size scaling, and caption backdrop styles",
        "Improved live recording reliability and clean flush of final words on stop",
        "Upgraded overall UI design, cards, buttons, animations, and typography"
      ]
    },
    {
      version: "1.0.3",
      date: "2026-12-22",
      titleFa: "پلیر ویدئو با زیرنویس هوشمند زنده",
      titleEn: "Video player with live captions",
      changesFa: [
        "افزوده‌شدن پلیر ویدئو در بخش تبدیل فایل",
        "تولید زیرنویس زمان‌بندی‌شده از صدای ویدئوی در حال پخش",
        "نمایش زیرنویس روی تصویر ویدئو و هماهنگی با زمان پخش و توقف"
      ],
      changesEn: [
        "Added video player in file conversion section",
        "Generated timestamped captions from playing video audio",
        "Displayed captions overlaid on video synced with playback"
      ]
    },
    {
      version: "1.0.2",
      date: "2026-12-22",
      titleFa: "بهبود روند کار با فایل و ویدئو",
      titleEn: "Improved file & video workflow",
      changesFa: [
        "حذف پنجره پلیر جداگانه از روند انتخاب و تبدیل فایل ویدیویی",
        "حفظ امکان تبدیل مستقیم فایل ویدیویی به متن"
      ],
      changesEn: [
        "Removed separate player modal from video conversion workflow",
        "Preserved direct video-to-text transcription"
      ]
    },
    {
      version: "1.0.1",
      date: "2026-12-22",
      titleFa: "بهبودهای اولیه رابط کاربری",
      titleEn: "Initial UI improvements",
      changesFa: ["افزوده‌شدن بخش سوابق انتشار در صفحه درباره آواک"],
      changesEn: ["Added release history section on the About page"]
    },
    {
      version: "1.0.0",
      date: "",
      titleFa: "نسخه پایه",
      titleEn: "Base release",
      changesFa: ["نسخه اولیه برنامه آواک"],
      changesEn: ["Initial release of Avak"]
    }
  ];

  function syncVersionTexts(rootEl) {
    if (!rootEl) return;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement && node.parentElement.closest(".av-release-history")) continue;
      if (/\b1\.0\.[0-3]\b/.test(node.nodeValue || "")) {
        node.nodeValue = node.nodeValue.replace(/\b1\.0\.[0-3]\b/g, VERSION);
      }
    }
  }

  function addHistory() {
    const card = document.querySelector(".av-about-card");
    if (!card) return;
    syncVersionTexts(card);
    if (card.querySelector(".av-release-history")) return;

    const fa = document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";
    const history = document.createElement("section");
    history.className = "av-release-history";
    history.innerHTML = `
      <div class="av-release-heading">
        <h3>${fa ? "سوابق انتشار و تغییرات" : "Release history"}</h3>
        <span class="av-release-current">${fa ? "نسخه فعلی " : "Current "}v${VERSION}</span>
      </div>
      <div class="av-release-timeline">
        ${RELEASES.map((item, idx) => `
          <article class="av-release-item ${idx === 0 ? "is-latest" : ""}">
            <div class="av-release-item-head">
              <div class="av-release-title-row">
                <span class="av-release-badge">v${item.version}</span>
                <strong>${fa ? item.titleFa : item.titleEn}</strong>
              </div>
              ${item.date ? `<time>${item.date}</time>` : ""}
            </div>
            <ul>${(fa ? item.changesFa : item.changesEn).map((c) => `<li>${c}</li>`).join("")}</ul>
          </article>
        `).join("")}
      </div>
    `;
    const anchor = card.querySelector(".av-btn-row") || card.querySelector(".av-about-hero");
    if (anchor) anchor.insertAdjacentElement("afterend", history);
    else card.appendChild(history);
  }

  window.__AVAK_VERSION__ = VERSION;
  let verQueued = false;
  const observer = new MutationObserver(() => {
    if (verQueued) return;
    verQueued = true;
    setTimeout(() => {
      verQueued = false;
      addHistory();
    }, 120);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  addHistory();
})();
