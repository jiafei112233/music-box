(() => {
  'use strict';

  const SOUNDS = Array.isArray(window.KUNKUAN_SOUNDS) ? window.KUNKUAN_SOUNDS : [];
  const player = document.getElementById('player');
  const mini = document.getElementById('mini-player');
  const miniTitle = document.getElementById('mini-title');
  const progress = document.getElementById('mini-progress-fill');
  const toast = document.getElementById('toast');
  const restartTop = document.getElementById('restart-top');
  const stopTop = document.getElementById('stop-top');
  const restartMini = document.getElementById('restart-mini');
  const stopMini = document.getElementById('stop-mini');
  const soundGrid = document.getElementById('sound-grid');
  const wideGrid = document.getElementById('sound-grid-wide');
  const musicGrid = document.getElementById('music-grid');

  if (!player || !mini || !SOUNDS.length || !soundGrid || !wideGrid || !musicGrid) return;

  const buttons = [];
  let current = -1;
  let toastTimer = 0;

  SOUNDS.forEach((item, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sound-btn';
    btn.textContent = item.label;
    btn.setAttribute('aria-label', item.label + '，点击播放');
    btn.addEventListener('click', () => play(i));
    buttons[i] = btn;

    if (item.group === 'music') {
      musicGrid.appendChild(btn);
    } else if (item.wide) {
      wideGrid.appendChild(btn);
    } else {
      soundGrid.appendChild(btn);
    }
  });

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2200);
  }

  function setActive(index) {
    for (let i = 0; i < buttons.length; i++) {
      if (buttons[i]) buttons[i].classList.toggle('active', i === index);
    }
  }

  function updateProgress() {
    const duration = player.duration;
    if (Number.isFinite(duration) && duration > 0) {
      progress.style.width = Math.min(100, (player.currentTime / duration) * 100) + '%';
    } else {
      progress.style.width = '0%';
    }
  }

  function updateActions() {
    const hasCurrent = current >= 0;
    restartTop.disabled = !hasCurrent;
    stopTop.disabled = !hasCurrent;
  }

  function showMini(index) {
    mini.hidden = false;
    miniTitle.textContent = SOUNDS[index].label;
  }

  function hideMini() {
    mini.hidden = true;
    progress.style.width = '0%';
  }

  function fail() {
    current = -1;
    setActive(-1);
    hideMini();
    updateActions();
    showToast('音频加载失败，请检查网络后重试');
  }

  function play(index) {
    const item = SOUNDS[index];
    if (!item) return;

    if (current !== index) {
      current = index;
      player.pause();
      player.src = 'assets/audio/' + item.file;
      progress.style.width = '0%';
    }
    try {
      player.currentTime = 0;
    } catch (e) {}

    setActive(index);
    showMini(index);
    updateActions();
    // 未缓存音频下载慢时，先给「加载中」反馈，避免用户以为没反应反复点
    player.setAttribute('data-loading', '1');
    miniTitle.textContent = SOUNDS[index].label + '（加载中…）';
    const clearLoading = () => {
      player.removeAttribute('data-loading');
      if (current >= 0) miniTitle.textContent = SOUNDS[current].label;
    };
    player.addEventListener('playing', clearLoading, { once: true });
    player.addEventListener('error', clearLoading, { once: true });

    const p = player.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && err.name === 'AbortError') return;
        if (current !== index) return;
        fail();
      });
    }
  }

  function restart() {
    if (current < 0) return;
    try {
      player.currentTime = 0;
    } catch (e) {}
    setActive(current);
    showMini(current);
    const p = player.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && err.name === 'AbortError') return;
        fail();
      });
    }
  }

  function stop() {
    player.pause();
    setActive(-1);
    hideMini();
    updateActions();
  }

  player.addEventListener('timeupdate', updateProgress);
  player.addEventListener('loadedmetadata', updateProgress);
  player.addEventListener('ended', () => {
    setActive(-1);
    hideMini();
    updateActions();
  });
  player.addEventListener('error', () => {
    if (!player.src) return;
    fail();
  });

  restartTop.addEventListener('click', restart);
  stopTop.addEventListener('click', stop);
  restartMini.addEventListener('click', restart);
  stopMini.addEventListener('click', stop);

  updateActions();
})();
