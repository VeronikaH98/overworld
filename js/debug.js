// TEMP: open the page with ?debug to send a log of touches to serve.py (debug_log.txt)
(function () {
  var on = /[?&]debug\b/.test(location.search), lines = [], t0 = performance.now(), sent = 0, box;
  window.DBG = function () {
    if (!on) return;
    var msg = Array.prototype.join.call(arguments, ' ');
    lines.push(Math.round(performance.now() - t0) + 'ms ' + msg);
  };
  if (!on) return;
  window.DBG('=== start', new Date().toISOString(), navigator.userAgent, 'screen', screen.width + 'x' + screen.height, 'dpr', devicePixelRatio);
  ['pointerdown', 'pointerup', 'pointercancel'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      window.DBG(type, e.pointerType, 'id' + e.pointerId, 'ts' + Math.round(e.timeStamp), Math.round(e.clientX) + ',' + Math.round(e.clientY),
                 'target', e.target.tagName + (e.target.className ? '.' + String(e.target.className).split(' ')[0] : ''));
    }, true);
  });
  var moves = 0;
  window.addEventListener('pointermove', function () { moves++; }, true);
  function flush() {
    if (moves) { window.DBG('(' + moves + ' pointermoves)'); moves = 0; }
    if (!lines.length) return;
    var body = lines.join('\n') + '\n'; sent += lines.length; lines = [];
    fetch('/debug-log', { method: 'POST', body: body }).catch(function () {});
    if (box) box.textContent = 'debug: ' + sent + ' lines sent';
  }
  setInterval(flush, 1000);
  document.addEventListener('visibilitychange', flush);
  addEventListener('DOMContentLoaded', function () {
    box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:99999;background:#c00;color:#fff;font:12px sans-serif;padding:3px 8px;border-radius:6px;pointer-events:none';
    box.textContent = 'debug on';
    document.body.appendChild(box);
  });
})();
