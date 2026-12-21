(() => {
  'use strict';

  const TOTAL = 5;
  const stage = document.getElementById('stage');
  const targetWrap = document.getElementById('target-wrap');
  const hitBadge = document.getElementById('hit-badge');
  const startOverlay = document.getElementById('start-overlay');
  const resultOverlay = document.getElementById('result-overlay');
  const startBtn = document.getElementById('start-btn');
  const restartBtn = document.getElementById('restart-btn');
  const roundText = document.getElementById('round-text');
  const footText = document.getElementById('foot-text');
  const stageMsg = document.getElementById('stage-msg');
  const statLast = document.getElementById('stat-last');
  const statAvg = document.getElementById('stat-avg');
  const statBest = document.getElementById('stat-best');
  const resultAvg = document.getElementById('result-avg');
  const resultRating = document.getElementById('result-rating');
  const resultBest = document.getElementById('result-best');
  const resultMiss = document.getElementById('result-miss');

  if (!stage || !targetWrap) return;

  let audioCtx = null;
  let state = 'idle';
  let hits = 0;
  let misses = 0;
  let times = [];
  let waitTimer = 0;
  let resolveTimer = 0;
  let targetShownAt = 0;

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') {
        const p = audioCtx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      return audioCtx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        const p = audioCtx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (e) {
      audioCtx = null;
    }
    return audioCtx;
  }

  function playShot() {
    const c = ensureAudio();
    if (!c) return;
    try {
      const t = c.currentTime;
      const len = Math.floor(c.sampleRate * 0.13);
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const p = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 2.6);
      }
      const noise = c.createBufferSource();
      noise.buffer = buffer;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1300;
      bp.Q.value = 0.9;
      const ng = c.createGain();
      ng.gain.value = 0.2;
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(c.destination);
      noise.start(t);

      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(105, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      const og = c.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.4, t + 0.005);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(og);
      og.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.18);

      if (navigator.vibrate) {
        try { navigator.vibrate(12); } catch (e) {}
      }
    } catch (e) {}
  }

  function playMiss() {
    const c = ensureAudio();
    if (!c) return;
    try {
      const t = c.currentTime;
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(170, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.08);
      const g = c.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    } catch (e) {}
  }

  function setFoot(text) {
    if (footText) footText.textContent = text;
  }

  function updateStats() {
    if (!statLast || !statAvg || !statBest) return;
    if (!times.length) {
      statLast.textContent = '—';
      statAvg.textContent = '—';
      statBest.textContent = '—';
      return;
    }
    const last = times[times.length - 1];
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const best = Math.min.apply(null, times);
    statLast.innerHTML = Math.round(last) + '<small>ms</small>';
    statAvg.innerHTML = Math.round(avg) + '<small>ms</small>';
    statBest.innerHTML = Math.round(best) + '<small>ms</small>';
  }

  function updateRound() {
    if (!roundText) return;
    if (state === 'idle') roundText.textContent = '准备开始';
    else if (hits >= TOTAL) roundText.textContent = '完成';
    else roundText.textContent = '第 ' + (hits + 1) + ' / ' + TOTAL + ' 枪';
  }

  function placeTarget() {
    const pad = 16;
    const w = targetWrap.offsetWidth || 130;
    const h = targetWrap.offsetHeight || 130;
    const maxX = Math.max(0, stage.clientWidth - w - pad * 2);
    const maxY = Math.max(0, stage.clientHeight - h - pad * 2 - 8);
    targetWrap.style.left = (pad + Math.random() * maxX) + 'px';
    targetWrap.style.top = (pad + Math.random() * maxY) + 'px';
  }

  function scheduleTarget(waitMs) {
    state = 'waiting';
    clearTimeout(waitTimer);
    targetWrap.hidden = true;
    targetWrap.classList.remove('hit');
    startOverlay.hidden = true;
    resultOverlay.hidden = true;
    stageMsg.hidden = false;
    stageMsg.textContent = '准备…';
    setFoot('等待靶子出现…');
    updateRound();
    const delay = typeof waitMs === 'number' ? waitMs : 900 + Math.random() * 1400;
    waitTimer = setTimeout(showTarget, delay);
  }

  function showTarget() {
    if (state !== 'waiting') return;
    targetWrap.hidden = false;
    targetWrap.classList.remove('hit');
    placeTarget();
    state = 'active';
    targetShownAt = performance.now();
    stageMsg.hidden = true;
    setFoot('靶子出现了，开枪！');
  }

  function markMiss(e, text, early) {
    const r = stage.getBoundingClientRect();
    const mark = document.createElement('span');
    mark.className = 'miss-mark' + (early ? ' early' : '');
    mark.textContent = text;
    mark.style.left = Math.max(20, Math.min(stage.clientWidth - 20, e.clientX - r.left)) + 'px';
    mark.style.top = Math.max(20, Math.min(stage.clientHeight - 20, e.clientY - r.top)) + 'px';
    stage.appendChild(mark);
    setTimeout(() => {
      if (mark.parentNode) mark.parentNode.removeChild(mark);
    }, 700);
  }

  function startSession() {
    clearTimeout(waitTimer);
    clearTimeout(resolveTimer);
    hits = 0;
    misses = 0;
    times = [];
    updateStats();
    updateRound();
    scheduleTarget();
  }

  function finish() {
    state = 'done';
    clearTimeout(waitTimer);
    clearTimeout(resolveTimer);
    targetWrap.hidden = true;
    targetWrap.classList.remove('hit');
    stageMsg.hidden = true;
    startOverlay.hidden = true;
    updateRound();
    setFoot('测试完成');
    const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
    const best = times.length ? Math.min.apply(null, times) : 0;
    if (resultAvg) resultAvg.innerHTML = Math.round(avg) + '<small>ms</small>';
    if (resultBest) resultBest.textContent = Math.round(best) + ' ms';
    if (resultMiss) resultMiss.textContent = misses + ' 次';
    if (resultRating) {
      resultRating.textContent = avg < 180 ? '闪电枪手'
        : avg < 220 ? '职业选手'
        : avg < 270 ? '手速不错'
        : avg < 350 ? '正常发挥'
        : '再来亿次';
    }
    resultOverlay.hidden = false;
  }

  function handleStagePointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.isPrimary === false) return;
    if (state !== 'waiting' && state !== 'active') return;
    e.preventDefault();

    if (state === 'waiting') {
      misses++;
      markMiss(e, '抢枪！', true);
      playMiss();
      setFoot('抢枪了，重新准备…');
      clearTimeout(waitTimer);
      waitTimer = setTimeout(showTarget, 950 + Math.random() * 1400);
      return;
    }

    const rect = targetWrap.getBoundingClientRect();
    const hit = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
    if (!hit) {
      misses++;
      markMiss(e, '空枪', false);
      playMiss();
      setFoot('空枪！靶子还在，快开枪！');
      return;
    }

    const ms = Math.max(0, performance.now() - targetShownAt);
    times.push(ms);
    hits++;
    state = 'resolved';
    targetWrap.classList.add('hit');
    if (hitBadge) hitBadge.innerHTML = Math.round(ms) + '<small>ms</small>';
    updateStats();
    updateRound();
    setFoot('命中 ' + Math.round(ms) + ' ms');
    playShot();

    clearTimeout(resolveTimer);
    resolveTimer = setTimeout(() => {
      targetWrap.hidden = true;
      targetWrap.classList.remove('hit');
      if (hits >= TOTAL) finish();
      else scheduleTarget();
    }, 380);
  }

  if (startBtn) {
    startBtn.addEventListener('click', () => {
      ensureAudio();
      startSession();
    });
  }
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      ensureAudio();
      startSession();
    });
  }
  stage.addEventListener('pointerdown', handleStagePointerDown);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  updateStats();
  updateRound();
  setFoot('点击开始，等靶子出现再开枪');
})();
