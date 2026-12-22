(() => {
  if (window.__avakLiveVideoCaptions) return;
  const s = document.createElement("script");
  s.src = "./avak-live-video.js?v=1.0.4";
  s.defer = true;
  document.head.appendChild(s);
})();
