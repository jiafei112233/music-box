(() => {
  const a = document.createElement('a');
  a.href = '../../games.html';
  a.setAttribute('aria-label', '返回游戏列表');
  a.textContent = '←';
  const side = document.currentScript && document.currentScript.dataset.position === 'left' ? 'left' : 'right';
  a.style.cssText = [
    'position:fixed',
    'top:calc(10px + env(safe-area-inset-top))',
    side === 'left' ? 'left:12px' : 'right:12px',
    'z-index:2147483647',
    'width:40px',
    'height:40px',
    'border-radius:50%',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'background:rgba(255,255,255,.88)',
    'color:#1b1c1e',
    'font:700 20px/1 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif',
    'text-decoration:none',
    'box-shadow:0 4px 14px rgba(0,0,0,.22)',
    'backdrop-filter:blur(8px)',
    '-webkit-backdrop-filter:blur(8px)',
  ].join(';');
  a.addEventListener('pointerdown', (e) => e.stopPropagation());
  a.addEventListener('click', (e) => e.stopPropagation());
  document.body.appendChild(a);
})();
