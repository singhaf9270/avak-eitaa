(() => {
  if (window.__avakVersionAbout) return;
  window.__avakVersionAbout = true;

  const VERSION = "1.1.10";
  const RELEASES = [
    { version:"1.1.10", date:"2027-01-01", titleFa:"فعال‌سازی ضبط صدای تب در Chrome", titleEn:"Enable Chrome Tab Audio Capture", changesFa:["اتصال گزینه ضبط صدای سیستم به ورودی واقعی ضبط","ضبط صدای تب انتخاب‌شده بدون نیاز به میکروفون","نمایش راهنمای فعال‌سازی Share tab audio در Chrome"], changesEn:["Connected the system audio setting to the actual recorder input","Record selected tab audio without requiring microphone access","Added guidance for enabling Share tab audio in Chrome"] },
    {
      version: "1.1.9",
      date: "2027-01-01",
      titleFa: "رفع خطای نصب به‌روزرسانی",
      titleEn: "Fixed Update Installation",
      changesFa: [
        "حذف دکمه شناور از صفحه اصلی و انتقال بررسی دستی به کنار عنوان سوابق انتشار",
        "رفع خطای تشخیص زودهنگام نصب سرویس‌ورکر و انتظار تا آماده‌شدن نسخه جدید"
      ],
      changesEn: [
        "Removed the floating button and moved manual update checks beside release history",
        "Fixed an early service-worker installation race and wait until the new worker is ready"
      ]
    },
    {
      version: "1.1.7",
      date: "2027-01-01",
      titleFa: "انتقال بررسی آپدیت به بخش درباره آواک",
      titleEn: "Moved Update Check into the About Section",
      changesFa: [
        "حذف دکمه شناور از روی صفحه اصلی",
        "انتقال بررسی نسخه به کنار عنوان سوابق انتشار در بخش درباره آواک",
        "حفظ دسترسی به بررسی دستی آپدیت بدون اشغال فضای صفحه"
      ],
      changesEn: [
        "Removed the floating update button from the main screen",
        "Moved the update check next to release history in the About section",
        "Kept manual update checks accessible without covering the app"
      ]
    },
    {
      version: "1.1.5",
      date: "2027-01-01",
      titleFa: "اعلان و بررسی دستی به‌روزرسانی",
      titleEn: "Update Notifications & Manual Checks",
      changesFa: [
        "نمایش اعلان ظریف داخل برنامه هنگام انتشار نسخه جدید",
        "افزودن دکمه همیشگی بررسی آپدیت، حتی وقتی نسخه تازه‌ای موجود نیست",
        "نمایش تغییرات نسخه و نصب به‌روزرسانی از همان پنجره با راه‌اندازی مجدد برنامه"
      ],
      changesEn: [
        "Added a subtle in-app notification when a new version is released",
        "Added an always-available manual update check, including when Avak is up to date",
        "Shows release notes and installs the update from the same dialog, then restarts the app"
      ]
    },
    {
      version: "1.1.4",
      date: "2027-01-01",
      titleFa: "ضبط صدای سیستم و به‌روزرسانی موتور گفتار",
      titleEn: "System Audio Capture & TinyASR Asset Updates",
      changesFa: [
        "افزودن ضبط صدای تب، پنجره یا کل سیستم در مرورگرهای پشتیبانی‌شده",
        "افزودن بررسی به‌روزرسانی فایل‌های موتور و مدل TinyASR",
        "نمایش وضعیت به‌روزرسانی و حفظ فایل قبلی تا پایان دانلود موفق"
      ],
      changesEn: [
        "Added tab, window, or system audio capture in supported browsers",
        "Added update checks for TinyASR engine and language assets",
        "Preserves previous cached assets until replacement downloads complete"
      ]
    },
    {
      version: "1.1.3",
      date: "2026-12-25",
      titleFa: "تفکیک مدل فارسی TinyASR و موتور شنوا",
      titleEn: "Separate TinyASR Persian, Bilingual, and Shenava Modes",
      changesFa: [
        "افزودن مدل مستقل فارسی TinyASR در کنار مدل فارسی و انگلیسی",
        "افزودن شنوا به‌عنوان حالت مستقل تشخیص فارسی",
        "نمایش انتخاب زبان فقط در حالت TinyASR و پنهان‌کردن آن در حالت شنوا",
        "هماهنگ‌سازی انتخاب مدل در تبدیل فایل، ضبط زنده و زیرنویس ویدئو"
      ],
      changesEn: [
        "Added the standalone TinyASR Persian model alongside Persian-English",
        "Added Shenava as an independent Persian recognition mode",
        "Show language selection for TinyASR and hide it in Shenava mode",
        "Aligned model selection across file transcription, live recording, and video captions"
      ]
    },
    {
      version: "1.1.2",
      date: "2026-12-25",
      titleFa: "انتخاب خودکار مدل بر اساس زبان تشخیص",
      titleEn: "Automatic Model Selection by Recognition Language",
      changesFa: [
        "حذف انتخابگر جداگانه مدل فارسی؛ انتخاب زبان تنها مرجع تعیین مدل است",
        "با انتخاب فارسی، مدل Shenava به‌صورت خودکار دانلود و استفاده می‌شود",
        "در حالت فارسی و انگلیسی، مدل دوزبانه TinyASR دانلود می‌شود",
        "هماهنگ‌سازی دانلود مدل در تبدیل فایل، ضبط زنده و زیرنویس ویدئو"
      ],
      changesEn: [
        "Removed the separate Persian model selector; recognition language now determines the model",
        "Persian mode automatically downloads and uses Shenava",
        "Persian + English mode downloads the bilingual TinyASR model",
        "Aligned model downloads across file transcription, live recording, and video captions"
      ]
    },
    {
      version: "1.1.1",
      date: "2026-12-25",
      titleFa: "هماهنگی انتخاب زبان تشخیص با مدل گفتار",
      titleEn: "Aligned Recognition Language with Speech Model",
      changesFa: [
        "حذف ابهام بین انتخاب زبان و انتخاب مدل؛ این دو تنظیم مستقل باقی می‌مانند",
        "با انتخاب فارسی، مدل TinyASR فقط در حالت فارسی اجرا می‌شود و دیگر برچسب دوزبانه ندارد",
        "مدل Shenava فقط به‌عنوان مدل فارسی نمایش داده می‌شود؛ حالت فارسی و انگلیسی همچنان از مدل TinyASR استفاده می‌کند"
      ],
      changesEn: [
        "Clarified that recognition language and model selection are separate settings",
        "Persian mode now uses the TinyASR model with Persian-only decoding and a clear label",
        "Shenava is identified as Persian-only; Persian-English mode continues to use TinyASR"
      ]
    },
    {
      version: "1.1.0",
      date: "2026-12-25",
      titleFa: "انتخاب مستقل مدل فارسی TinyASR یا Shenava",
      titleEn: "Selectable Persian TinyASR or Shenava Model",
      changesFa: [
        "بازگشت مدل اصلی TinyASR به‌عنوان گزینه مستقل و پیش‌فرض",
        "افزودن انتخاب Shenava Rizeh v1.6 در تنظیمات مدل تشخیص فارسی",
        "دانلود و ذخیره جداگانه مدل انتخابی و استفاده از همان انتخاب در زیرنویس ویدئو"
      ],
      changesEn: [
        "Restored the original TinyASR model as a separate default option",
        "Added Shenava Rizeh v1.6 to Persian recognition model settings",
        "Downloads and caches the selected model separately and reuses the choice for video captions"
      ]
    },
    {
      version: "1.0.9",
      date: "2026-12-25",
      titleFa: "افزودن موتور تخصصی فارسی Shenava Rizeh",
      titleEn: "Added Shenava Rizeh Persian ASR Engine",
      changesFa: [
        "افزوده‌شدن مدل آفلاین Shenava Rizeh v1.6 برای زبان فارسی",
        "دانلود مدل فقط هنگام نیاز و نگهداری آن برای استفاده‌های بعدی به‌صورت آفلاین",
        "حفظ مدل فعلی برای انگلیسی و حالت دوزبانه"
      ],
      changesEn: [
        "Added the offline Shenava Rizeh v1.6 model for Persian",
        "Downloads the model on demand and keeps it cached for future offline use",
        "Keeps the existing model for English and bilingual mode"
      ]
    },
    {
      version: "1.0.8",
      date: "2026-12-25",
      titleFa: "به‌روزرسانی خودکار همراه با نمایش تغییرات",
      titleEn: "In-App Updates with Release Notes",
      changesFa: ["اعلان خودکار هنگام انتشار نسخه جدید","نمایش فهرست تغییرات پیش از نصب","نصب نسخه تازه و راه‌اندازی مجدد برنامه","بررسی دوره‌ای نسخه جدید بدون مراجعه دستی به مخزن"],
      changesEn: ["Automatic notification when a new version is available","Release notes shown before installation","Install the new version and restart the app","Periodic update checks without manually visiting the repository"]
    },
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


  function addUpdateManager() {
    if (document.getElementById("avak-update-trigger")) return;
    const fa = document.documentElement.lang === "fa" || document.documentElement.dir === "rtl";
    const w = fa ? {
      update:"بررسی آپدیت", available:"نسخه جدید آماده نصب", checking:"در حال بررسی…", currentVersion:"آواک به‌روز است", checkFailed:"بررسی آپدیت انجام نشد؛ اتصال اینترنت را بررسی کنید.", title:"نسخه جدید آواک آماده است", current:"نسخه فعلی", latest:"نسخه جدید",
      changes:"تغییرات این نسخه", install:"به‌روزرسانی و راه‌اندازی مجدد", later:"بعداً",
      preparing:"در حال آماده‌سازی به‌روزرسانی…", installed:"نسخه جدید آماده شد؛ برنامه در حال راه‌اندازی مجدد است.",
      error:"به‌روزرسانی انجام نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید."
    } : {
      update:"Check for updates", available:"Update ready to install", checking:"Checking…", currentVersion:"Avak is up to date", checkFailed:"Could not check for updates. Check your connection.", title:"A new Avak version is ready", current:"Current version", latest:"New version",
      changes:"What's new", install:"Install update & restart", later:"Later",
      preparing:"Preparing update…", installed:"Update ready; restarting Avak…",
      error:"Update failed. Check your connection and try again."
    };
    const trigger=document.createElement("button");
    trigger.id="avak-update-trigger";trigger.type="button";trigger.className="avak-update-trigger";trigger.hidden=false;
    trigger.innerHTML='<span class="avak-update-dot"></span><span class="avak-update-label"></span>';
    trigger.querySelector(".avak-update-label").textContent=w.update;
    const aboutCard = document.querySelector(".av-about-card");
    (aboutCard || document.body).appendChild(trigger);
    trigger.classList.add("avak-update-inline");


    const overlay=document.createElement("div");overlay.className="avak-update-overlay";overlay.hidden=true;
    overlay.innerHTML=`<section class="avak-update-dialog" role="dialog" aria-modal="true" aria-labelledby="avak-update-title">
      <button type="button" class="avak-update-close" aria-label="Close">×</button>
      <div class="avak-update-icon">↻</div><div class="avak-update-eyebrow">AVAK • UPDATE</div>
      <h2 id="avak-update-title"></h2><div class="avak-update-versions"></div>
      <h3 class="avak-update-changes"></h3><ul class="avak-update-list"></ul>
      <p class="avak-update-status" aria-live="polite"></p>
      <div class="avak-update-actions"><button type="button" class="avak-update-later"></button><button type="button" class="avak-update-install"></button></div>
    </section>`;
    document.body.appendChild(overlay);
    const $=q=>overlay.querySelector(q);
    $("#avak-update-title").textContent=w.title;$(".avak-update-changes").textContent=w.changes;
    $(".avak-update-later").textContent=w.later;$(".avak-update-install").textContent=w.install;
    let registration=null, latest=null, checking=false, installing=false;
    const cmp=(a,b)=>{const x=String(a).split(".").map(Number),y=String(b).split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d;}return 0;};
    const status=(s,err=false)=>{$(".avak-update-status").textContent=s||"";$(".avak-update-status").classList.toggle("is-error",err);};
    const close=()=>{if(!installing)overlay.hidden=true;};
    function show(data){
      latest=data;trigger.hidden=false;trigger.querySelector(".avak-update-label").textContent=w.available;
      $(".avak-update-versions").textContent=`${w.current} v${VERSION}  →  ${w.latest} v${data.version}`;
      const ul=$(".avak-update-list");ul.replaceChildren();
      (Array.isArray(fa?data.changesFa:data.changesEn)?(fa?data.changesFa:data.changesEn):[]).forEach(item=>{const li=document.createElement("li");li.textContent=String(item);ul.appendChild(li);});
    }
    async function check(manual=false){
      if(checking||installing)return latest; if(!navigator.onLine){if(manual)status(w.checkFailed,true);return null;} checking=true;
      if(manual)trigger.querySelector(".avak-update-label").textContent=w.checking;
      try{
        const r=await fetch("./update-manifest.json?check="+Date.now(),{cache:"no-store"});
        if(!r.ok)throw Error("manifest");const d=await r.json();
        if(d.version&&cmp(d.version,VERSION)>0){show(d);if(registration)await registration.update().catch(()=>{});}
        else{latest=null;trigger.hidden=false;if(manual){trigger.querySelector(".avak-update-label").textContent=w.currentVersion;setTimeout(()=>{if(!latest&&!checking)trigger.querySelector(".avak-update-label").textContent=w.update;},1800);}}
        return latest;
      }catch(_){if(manual){trigger.querySelector(".avak-update-label").textContent=w.checkFailed;setTimeout(()=>{if(!latest&&!checking)trigger.querySelector(".avak-update-label").textContent=w.update;},2600);}return null;}finally{checking=false;}
    }
    async function install(){
      if(installing)return;
      installing=true;
      const btn=$(".avak-update-install");
      btn.disabled=true;
      status(w.preparing);
      let waitTimer=null,pollTimer=null,foundHandler=null;
      try{
        if(!("serviceWorker"in navigator))throw Error("unsupported");
        registration=registration||await navigator.serviceWorker.getRegistration();
        if(!registration)throw Error("no-registration");
        await Promise.race([
          registration.update(),
          new Promise((_,reject)=>setTimeout(()=>reject(Error("update-check-timeout")),20000))
        ]);
        if(!registration.waiting){
          await new Promise((resolve,reject)=>{
            let settled=false;
            const cleanup=()=>{
              clearTimeout(waitTimer);
              clearInterval(pollTimer);
              if(foundHandler)registration.removeEventListener("updatefound",foundHandler);
            };
            const finish=(err)=>{
              if(settled)return;
              settled=true;
              cleanup();
              err?reject(err):resolve();
            };
            const inspect=()=>{
              // Do not finish merely because installing.state is "installed":
              // registration.waiting can become available just after that event.
              if(registration.waiting){finish();return;}
              const worker=registration.installing;
              if(worker&&worker.state==="redundant")finish(Error("worker-install-failed"));
            };
            foundHandler=()=>{
              const worker=registration.installing;
              if(worker)worker.addEventListener("statechange",inspect);
              inspect();
            };
            waitTimer=setTimeout(()=>finish(Error("worker-install-timeout")),45000);
            pollTimer=setInterval(inspect,200);
            registration.addEventListener("updatefound",foundHandler);
            if(registration.installing)registration.installing.addEventListener("statechange",inspect);
            inspect();
          });
        }
        const waiting=registration.waiting;
        if(!waiting)throw Error("no-waiting-worker");
        const changed=new Promise(resolve=>navigator.serviceWorker.addEventListener("controllerchange",resolve,{once:true}));
        waiting.postMessage({type:"SKIP_WAITING"});
        status(w.installed);
        await Promise.race([changed,new Promise(resolve=>setTimeout(resolve,15000))]);
        location.reload();
      }catch(err){
        installing=false;
        btn.disabled=false;
        const code=err&&err.message?err.message:"unknown";
        status(w.error+" ("+code+")",true);
      }
    }
    trigger.addEventListener("click",async()=>{if(latest){overlay.hidden=false;return;}await check(true);if(latest)overlay.hidden=false;});
    $(".avak-update-close").addEventListener("click",close);$(".avak-update-later").addEventListener("click",close);
    $(".avak-update-install").addEventListener("click",install);
    overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!overlay.hidden)close();});
    if("serviceWorker"in navigator){
      navigator.serviceWorker.getRegistration().then(reg=>{
        registration=reg||null;
        if(registration)registration.addEventListener("updatefound",()=>{
          const worker=registration.installing;if(!worker)return;
          worker.addEventListener("statechange",()=>{if(worker.state==="installed"&&navigator.serviceWorker.controller)check();});
        });
      }).catch(()=>{});
    }
    check();setInterval(()=>check(false),5*60*1000);window.addEventListener("online",()=>check(false));
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")check();});
  }

  window.__AVAK_VERSION__ = VERSION;
  let verQueued = false;
  const observer = new MutationObserver(() => {
    if (verQueued) return;
    verQueued = true;
    setTimeout(() => {
      verQueued = false;
      addHistory();
      const trigger = document.getElementById("avak-update-trigger");
      const heading = document.querySelector(".av-release-heading");
      if (trigger && heading && trigger.parentElement !== heading) {
        let actions = heading.querySelector(".av-release-actions");
        if (!actions) {
          actions = document.createElement("div");
          actions.className = "av-release-actions";
          heading.appendChild(actions);
        }
        actions.appendChild(trigger);
      }
    }, 120);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  addHistory();
  addUpdateManager();
})();
