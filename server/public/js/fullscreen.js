// /public/js/fullscreen.js
(function () {
  const btn = document.getElementById('fullscreen-btn') || document.querySelector('.fs-btn');
  if (!btn) return;

  const root = document.documentElement;
  const isFs = () => document.fullscreenElement || document.webkitFullscreenElement;

  function toggle() {
    if (!isFs()) {
      (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    }
  }

  btn.addEventListener('click', toggle);
  document.addEventListener('fullscreenchange', () => {
    const active = !!isFs();
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
})();
