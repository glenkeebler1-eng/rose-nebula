(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const stage = byId('stage');
  const video = byId('camera');
  const audio = byId('score');
  const guide = byId('guide');
  const status = byId('status');
  const body = document.body;
  const root = document.documentElement;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const make = (width, height) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  };
  const assets = {};
  const view = { scatter: 0, spin: 0, zoom: 1, density: 1 };
  const target = { ...view };
  let show, elapsed = 0, paused = false, music = false, hidden = document.hidden;
  let previous = 0, raf = 0, rebuildTimer, idleTimer, statusTimer, keyboard = false;
  let reduced = false, checkedAt = 0, frames = 0, slowWindows = 0;
  let cameraSession = null, loadingHands = null;

  function state(id, active, label) {
    const button = byId(id);
    button.classList.toggle('active', active);
    button.setAttribute('aria-label', label);
    if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', String(active));
  }

  function wake() {
    body.classList.remove('quiet');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!guide.hidden || (keyboard && document.activeElement?.tagName === 'BUTTON')) return;
      body.classList.add('quiet');
    }, 2550);
  }

  function help(open) {
    guide.hidden = !open;
    byId('help').setAttribute('aria-expanded', String(open));
    if (open) status.hidden = true;
    wake();
  }

  function announce(message, ms = 3300) {
    if (!guide.hidden) help(false);
    clearTimeout(statusTimer);
    status.textContent = message;
    status.hidden = !message;
    if (ms) statusTimer = setTimeout(() => { status.hidden = true; }, ms);
  }

  function scatter(open) {
    target.scatter = Number(open);
    state('scatter', open, open ? '聚合' : '散开');
    schedule();
  }

  function schedule() {
    if (!hidden && show && !raf) raf = requestAnimationFrame(draw);
  }

  function sizeScene() {
    if (hidden) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!(w && h)) return;
    const mobile = Math.min(w, h) <= 570 ||
      (matchMedia('(pointer: coarse)').matches && Math.min(w, h) < 910);
    const budget = (mobile ? 560000 : 900000) * (reduced ? .66 : 1);
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget / (w*h)));
    const width = Math.max(1, Math.floor(w * scale));
    const height = Math.max(1, Math.floor(h * scale));
    if (show && show.canvas.width === width && show.canvas.height === height) return;
    show = window.createShow(make, assets, window.treeSpec, width, height, .52);
    show.paint(elapsed, view);
    stage.replaceChildren(show.canvas);
    stage.setAttribute('aria-busy', 'false');
    resetStats();
    schedule();
  }

  function resetStats() {
    checkedAt = performance.now() + 550;
    frames = slowWindows = 0;
    previous = 0;
  }

  function adapt(now) {
    if (paused || now < checkedAt) return;
    frames++;
    if (now - checkedAt < 1750) return;
    const fps = frames * 1000 / (now - checkedAt);
    checkedAt = now;
    frames = 0;
    slowWindows = fps < 19 ? slowWindows + 1 : 0;
    if (fps < 25) target.density = Math.max(.35, target.density * (fps < 16 ? .70 : .85));
    else if (fps > 40) target.density = Math.min(1, target.density + .07);
    // Drop the pixel budget at most once, after two consistently slow windows.
    if (!reduced && slowWindows >= 2 && show.canvas.width * show.canvas.height > 290000) {
      reduced = true;
      requestResize();
    }
  }

  function draw(now) {
    raf = 0;
    if (hidden) return;
    const delta = previous ? Math.max(0, (now - previous) / 1000) : .016;
    previous = now;
    if (!paused) {
      const synced = music && !audio.paused && audio.readyState >= 3;
      elapsed = (synced ? audio.currentTime : elapsed + delta) % 16;
    }
    let moving = false;
    for (const [key, speed] of [['spin', 15], ['zoom', 12], ['scatter', 4.9], ['density', 1.8]]) {
      const diff = target[key] - view[key];
      if (Math.abs(diff) < .001) view[key] = target[key];
      else {
        view[key] += diff * (1 - Math.exp(-speed * Math.min(.12, delta)));
        moving = true;
      }
    }
    show.paint(elapsed, view);
    adapt(now);
    if (!paused || moving) schedule();
  }

  let audioRequest = 0;
  function playSound() {
    const request = ++audioRequest;
    if (!music || hidden || paused) {
      audio.pause();
      return;
    }
    if (audio.readyState >= 1) audio.currentTime = elapsed;
    audio.play().catch(() => {
      if (request !== audioRequest) return;
      music = false;
      state('music', false, '开启音乐');
      announce('音乐未能播放，请检查音频文件或再次轻点音乐按钮。');
    });
  }

  audio.addEventListener('loadedmetadata', () => {
    if (music) audio.currentTime = elapsed;
  });

  function pause(on) {
    paused = on;
    state('pause', on, on ? '继续播放' : '暂停');
    playSound();
    resetStats();
    schedule();
  }

  function toggleMusic() {
    music = !music;
    state('music', music, music ? '关闭音乐' : '开启音乐');
    if (music && paused) pause(false);
    else playSound();
  }

  function fullscreenState() {
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    state('fullscreen', on, on ? '退出全屏' : '进入全屏');
    return on;
  }
  async function toggleFullscreen() {
    try {
      if (fullscreenState()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } catch {
      announce('当前窗口不允许全屏，请在独立浏览器窗口打开。');
    }
  }
  if (!(root.requestFullscreen || root.webkitRequestFullscreen)) byId('fullscreen').hidden = true;
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(type, fullscreenState);
  }

  // A single, lazy, file://-compatible script contains the model and WASM.
  function handLibrary() {
    if (window.createHandTracker) return Promise.resolve();
    if (!loadingHands) {
      loadingHands = new Promise((resolve, reject) => {
        const tag = document.createElement('script');
        tag.src = 'lib/hands.js';
        tag.onload = () => window.createHandTracker ? resolve() : reject();
        tag.onerror = reject;
        document.head.appendChild(tag);
      }).catch(error => {
        loadingHands = null;
        throw error;
      });
    }
    return loadingHands;
  }

  function stopHands(message = '') {
    const session = cameraSession;
    cameraSession = null;
    session?.tracker?.stop();
    state('hands', false, '开启摄像头手势');
    byId('hands').removeAttribute('aria-busy');
    announce(message, 4500);
  }

  function gestureReader() {
    let pose, since, last = -Infinity, anchor, fired;
    return (p, now) => {
      if (!p || p.length !== 21 || pointers.size) {
        if (pointers.size || now - last > 230) last = -Infinity;
        return;
      }
      const ratio = video.videoWidth / video.videoHeight || 4 / 3;
      const distance = (a,b) => Math.hypot((p[a].x - p[b].x) * ratio, p[a].y - p[b].y);
      const tips = [8,12,16,20];
      const open = tips.filter(i => distance(i,0) > 1.14*distance(i-2,0) &&
        distance(i,i-3) > 1.05*distance(i-1,i-3)).length;
      const fist = tips.every(i => distance(i,0) < 1.11*distance(i-2,0));
      const next = open === 4 ? 'open' : fist ? 'fist' : '';
      // Webcam coordinates arrive unmirrored. Follow the palm, not the fingers.
      const x = 1 - (p[0].x + p[5].x + p[9].x + p[13].x + p[17].x) / 5;
      if (now - last > 230 || Math.abs(x - anchor) > .25) {
        anchor = x;
        pose = null;
      }
      last = now;
      if (pose !== next) {
        pose = next;
        fired = false;
        since = now;
      }
      if (pose && !fired && now - since >= 155) {
        scatter(pose === 'open');
        fired = true;
      }
      if (Math.abs(x - anchor) > .009) {
        target.spin += (x - anchor) * 5.2;
        anchor = x;
        schedule();
      }
    };
  }

  async function toggleHands() {
    if (cameraSession) return stopHands('摄像头已关闭');
    if (hidden) return;
    const session = cameraSession = {};
    state('hands', true, '关闭摄像头手势');
    byId('hands').setAttribute('aria-busy', 'true');
    announce('正在准备手势识别，画面仅在本机处理。', 0);
    try {
      await handLibrary();
      if (session !== cameraSession || hidden) return;
      const read = gestureReader();
      session.tracker = window.createHandTracker(video, (points, now) => {
        if (session === cameraSession) read(points, now);
      }, (kind, message) => {
        if (session !== cameraSession) return;
        if (kind === 'ready') {
          byId('hands').removeAttribute('aria-busy');
          announce('张手散开 · 握拳聚合 · 左右移动旋转', 4000);
        } else if (kind === 'loading') announce(message, 0);
        else stopHands(message);
      });
      const started = await session.tracker.start();
      if (started === false && session === cameraSession) stopHands('摄像头未开启');
    } catch {
      if (session === cameraSession) stopHands('手势识别未能启动，仍可使用鼠标或触屏。');
    }
  }

  const pointers = new Map();
  let dragged = false;
  function gap() {
    const [a,b] = pointers.values();
    return Math.max(12, Math.hypot(b.x - a.x,b.y - a.y));
  }
  function zoomBy(scale) {
    target.zoom = clamp(target.zoom * scale, .6, 1.6);
    schedule();
  }
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    if (!guide.hidden) {
      help(false);
      return;
    }
    const x = e.clientX, y = e.clientY;
    dragged = pointers.size > 0;
    pointers.set(e.pointerId, { x, y, x0:x, y0:y, start:e.timeStamp });
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const x = e.clientX, y = e.clientY;
    if (pointers.size === 2) {
      const was = gap();
      p.x = x;
      p.y = y;
      zoomBy(gap()/was);
    } else {
      if (!dragged && Math.hypot(x - p.x0,y - p.y0) < 6) return;
      dragged = true;
      target.spin += (x - p.x) * Math.PI * 2 / Math.max(320,stage.clientWidth);
      p.x = x;
      p.y = y;
      schedule();
    }
  });
  function dropPointer(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (e.type === 'pointerup' && !dragged && e.timeStamp - p.start < 550 &&
        Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 6) scatter(!target.scatter);
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    stage.addEventListener(type, dropPointer);
  }
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    wake();
    const dy = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1);
    zoomBy(Math.exp(clamp(-dy * (e.ctrlKey ? .009 : .0012), -.35, .35)));
  }, {passive:false});
  stage.addEventListener('contextmenu', e => e.preventDefault());

  const actions = {
    music: toggleMusic,
    pause: () => pause(!paused),
    scatter: () => scatter(!target.scatter),
    hands: toggleHands,
    fullscreen: toggleFullscreen,
    help: () => help(guide.hidden)
  };
  for (const [id, action] of Object.entries(actions)) {
    byId(id).addEventListener('click', e => {
      if (e.detail > 0) e.currentTarget.blur();
      if (id !== 'help' && !guide.hidden) help(false);
      action();
      wake();
    });
  }
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    keyboard = true;
    wake();
    if (e.code === 'Space') {
      if (e.target?.tagName === 'BUTTON') return;
      e.preventDefault();
      if (!e.repeat) pause(!paused);
    } else if (e.key === 'Escape') {
      if (!guide.hidden) help(false);
      else if (cameraSession && !fullscreenState()) stopHands('摄像头已关闭');
    } else if (['ArrowLeft','ArrowRight'].includes(e.key)) {
      target.spin += e.key === 'ArrowLeft' ? -.13 : .13;
      schedule();
    } else if (e.key === '+' || e.key === '-') {
      zoomBy(e.key === '+' ? 1.09 : 1/1.09);
    }
  });
  document.addEventListener('focusin', wake);
  for (const type of ['pointermove', 'pointerdown', 'pointerup']) {
    window.addEventListener(type, () => {
      keyboard = false;
      wake();
    }, {passive:true});
  }

  let ready = false;
  function requestResize() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      if (ready) sizeScene();
    }, 190);
  }
  window.addEventListener('resize', requestResize);

  function suspend(off) {
    if (hidden === off) return;
    hidden = off;
    if (off) {
      cancelAnimationFrame(raf);
      raf = 0;
      pointers.clear();
      if (cameraSession) stopHands();
    } else {
      resetStats();
      if (ready) sizeScene();
      schedule();
      wake();
    }
    playSound();
  }
  window.addEventListener('pagehide', () => suspend(true));
  window.addEventListener('pageshow', () => suspend(document.hidden));
  document.addEventListener('visibilitychange', () => suspend(document.hidden));

  async function start() {
    const names = ['sign', window.treeSpec.ice ? 'lake' : 'greeting'];
    await Promise.all(names.map(name => new Promise((resolve,reject) => {
      const image = new Image();
      assets[name] = image;
      image.onload = resolve;
      image.onerror = reject;
      image.src = 'media/' + name + '.png';
    })));
    sizeScene();
    ready = true;
    wake();
  }
  start().catch(error => {
    console.error(error);
    stage.setAttribute('aria-busy','false');
    announce('画面未能加载，请确认网页和素材文件夹完整。', 0);
  });
})();
