/* ===== Grunge Profile · script ===== */
(() => {
  'use strict';

  const USER_ID = '1360925264669966338';
  const API = `https://api.identities-dev.com/v1/users/${USER_ID}`;
  const POLL_MS = 30000;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);

  const STATUS_LABEL = { online: 'Online', idle: 'Idle', dnd: 'Do not disturb', offline: 'Offline' };

  /* ---------- helpers ---------- */
  function el(tag, props = {}, children = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v);
    }
    children.forEach((c) => n.append(c));
    return n;
  }
  const fmtTime = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const avatarUrl = (u) => {
    if (!u || !u.avatar) return null;
    const ext = u.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${ext}?size=256`;
  };
  const artEl = (src, cls = 'p-art') => {
    if (!src) return el('div', { class: cls });
    const img = el('img', { class: cls, src, alt: '', referrerpolicy: 'no-referrer' });
    img.onerror = () => img.replaceWith(el('div', { class: cls }));
    return img;
  };

  /* ---------- presence rendering ---------- */
  let spotifyTimer = null;

  function setStatus(status) {
    const s = STATUS_LABEL[status] ? status : 'offline';
    $('statusDot').dataset.status = s;
    $('statusDot').title = STATUS_LABEL[s];
    $('statusPill').dataset.status = s;
    $('statusPill').textContent = STATUS_LABEL[s];
  }

  function renderIdentity(user) {
    if (!user) return;
    const name = user.global_name || user.username;
    const h = $('displayName');
    h.textContent = name;
    h.dataset.text = name;
    $('handle').textContent = '@' + user.username;
    document.title = `${name} · Profile`;

    const url = avatarUrl(user);
    if (url) {
      const img = el('img', { src: url, alt: `${name}'s Discord avatar`, referrerpolicy: 'no-referrer' });
      img.onerror = () => { $('avatar').textContent = name.slice(0, 2).toUpperCase(); };
      $('avatar').textContent = '';
      $('avatar').append(img);
    } else {
      $('avatar').textContent = name.slice(0, 2).toUpperCase();
    }
  }

  function renderSpotify(sp) {
    clearInterval(spotifyTimer);
    const art = artEl(sp.album_art_url);
    const bar = el('i');
    const time = el('div', { class: 'p-sub' });
    const card = el('div', { class: 'p-card' }, [
      art,
      el('div', { class: 'p-body' }, [
        el('div', { class: 'p-tag', text: 'Listening to Spotify' }),
        el('div', { class: 'p-title', text: sp.song || 'Unknown track' }),
        el('div', { class: 'p-sub', text: [sp.artist, sp.album].filter(Boolean).join(' · ') }),
        el('div', { class: 'p-bar' }, [bar]),
        time,
      ]),
    ]);
    const start = sp.timestamps && sp.timestamps.start;
    const end = sp.timestamps && sp.timestamps.end;
    if (start && end) {
      const tick = () => {
        const now = Date.now();
        const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
        bar.style.width = pct + '%';
        time.textContent = `${fmtTime(now - start)} / ${fmtTime(end - start)}`;
      };
      tick();
      spotifyTimer = setInterval(tick, 1000);
    }
    return card;
  }

  function renderActivity(a) {
    const assets = a.assets || {};
    let imgSrc = null;
    if (assets.large_image) {
      if (assets.large_image.startsWith('mp:external/')) {
        imgSrc = 'https://' + assets.large_image.replace(/^mp:external\/[^/]+\//, '');
      } else if (a.application_id) {
        imgSrc = `https://cdn.discordapp.com/app-assets/${a.application_id}/${assets.large_image}.png`;
      }
    }
    const tag = a.type === 0 ? 'Playing' : a.type === 1 ? 'Streaming' : a.type === 2 ? 'Listening' : a.type === 3 ? 'Watching' : 'Activity';
    const body = el('div', { class: 'p-body' }, [
      el('div', { class: 'p-tag', text: tag }),
      el('div', { class: 'p-title', text: a.name || 'Unknown' }),
    ]);
    if (a.details) body.append(el('div', { class: 'p-sub', text: a.details }));
    if (a.state) body.append(el('div', { class: 'p-sub', text: a.state }));
    const kids = [];
    if (imgSrc) kids.push(artEl(imgSrc));
    kids.push(body);
    return el('div', { class: 'p-card' }, kids);
  }

  function renderPresence(d) {
    const box = $('presence');
    box.textContent = '';
    clearInterval(spotifyTimer);

    const activities = Array.isArray(d.activities) ? d.activities : [];
    const custom = activities.find((a) => a.type === 4 || a.id === 'custom');

    if (custom && (custom.state || (custom.emoji && custom.emoji.name))) {
      const emoji = custom.emoji && custom.emoji.name ? custom.emoji.name + ' ' : '';
      $('customStatus').textContent = emoji + (custom.state || '');
    }

    const plats = [];
    if (d.active_on_discord_desktop) plats.push('Desktop');
    if (d.active_on_discord_web) plats.push('Web');
    if (d.active_on_discord_mobile) plats.push('Mobile');
    $('platforms').textContent = plats.length
      ? `Active on Discord · ${plats.join(' · ')}`
      : 'Creator · Explorer · Always building something new.';

    if (d.listening_to_spotify && d.spotify) box.append(renderSpotify(d.spotify));

    activities
      .filter((a) => a.type !== 4 && a.id !== 'custom' && !(d.listening_to_spotify && a.name === 'Spotify'))
      .forEach((a) => box.append(renderActivity(a)));

    const chips = el('div', { class: 'p-meta' }, [
      el('span', { class: 'chip' + (d.active_on_discord_desktop ? ' on' : ''), text: 'Desktop' }),
      el('span', { class: 'chip' + (d.active_on_discord_web ? ' on' : ''), text: 'Web' }),
      el('span', { class: 'chip' + (d.active_on_discord_mobile ? ' on' : ''), text: 'Mobile' }),
    ]);

    if (!box.children.length) {
      box.append(el('div', { class: 'p-empty', text: custom && custom.state
        ? `No active game or music. Status: “${custom.state}”`
        : 'No active game or music right now.' }));
    }
    box.append(chips);
  }

  /* ---------- fetch loop ---------- */
  async function loadPresence() {
    try {
      const res = await fetch(API, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      if (!json.success || !json.data) throw new Error('Bad payload');
      const d = json.data;
      renderIdentity(d.discord_user);
      setStatus(d.discord_status);
      renderPresence(d);
      $('lastSync').textContent = 'Synced ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (err) {
      console.warn('Presence unavailable:', err);
      setStatus('offline');
      $('presence').textContent = '';
      $('presence').append(el('div', { class: 'p-empty', text: 'Presence signal lost. Retrying…' }));
    }
  }

  /* ---------- page effects ---------- */

  // Animated film grain
  function initGrain() {
    const c = $('grain');
    const ctx = c.getContext('2d');
    const size = 160;
    c.width = c.height = size;
    c.style.imageRendering = 'pixelated';
    const frame = () => {
      const img = ctx.createImageData(size, size);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 90;
      }
      ctx.putImageData(img, 0, 0);
    };
    frame();
    if (reduceMotion) return;
    let last = 0;
    const loop = (t) => {
      if (t - last > 90) { frame(); last = t; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // Cursor red glow
  function initGlow() {
    const g = $('glow');
    if (reduceMotion || !window.matchMedia('(pointer:fine)').matches) { g.style.display = 'none'; return; }
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
    addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    const loop = () => {
      x += (tx - x) * 0.12; y += (ty - y) * 0.12;
      g.style.left = x + 'px'; g.style.top = y + 'px';
      requestAnimationFrame(loop);
    };
    loop();
  }

  // Glitch the name(s) + screen flicker at random intervals
  function initGlitch() {
    if (reduceMotion) return;
    const names = Array.from(document.querySelectorAll('.glitch'));
    const hit = (h) => {
      if (!h) return;
      h.classList.add('hit');
      setTimeout(() => h.classList.remove('hit'), 360);
    };
    names.forEach((h) => h.addEventListener('mouseenter', () => hit(h)));
    const schedule = () => {
      setTimeout(() => {
        hit(names[Math.floor(Math.random() * names.length)]);
        if (Math.random() > 0.55) {
          document.body.classList.add('flicker');
          setTimeout(() => document.body.classList.remove('flicker'), 200);
        }
        schedule();
      }, 3500 + Math.random() * 6500);
    };
    schedule();
  }

  // Page-wide glitch bursts
  let glitchTimer = null;
  function triggerGlitch(duration = 520) {
    document.body.classList.remove('page-glitch');
    void document.body.offsetWidth;
    document.body.classList.add('page-glitch');
    clearTimeout(glitchTimer);
    glitchTimer = setTimeout(() => document.body.classList.remove('page-glitch'), duration);
  }

  function initPageGlitch() {
    if (reduceMotion) return;
    const schedule = () => {
      setTimeout(() => {
        triggerGlitch(520);
        schedule();
      }, 7000 + Math.random() * 9000);
    };
    schedule();
  }

  // Scroll reveal
  function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) {
      items.forEach((i) => i.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    items.forEach((i) => io.observe(i));
  }

  // Slow star + cover drift on scroll
  function initParallax() {
    if (reduceMotion) return;
    const stars = document.querySelectorAll('.star');
    const coverArt = document.querySelector('.cover-art');
    addEventListener('scroll', () => {
      const y = scrollY;
      stars.forEach((s, i) => { s.style.translate = `0 ${(y * (0.04 + i * 0.02)).toFixed(1)}px`; });
      if (coverArt && y < 600) coverArt.style.transform = `scale(1.08) translateY(${(y * 0.05).toFixed(1)}px)`;
    }, { passive: true });
  }

  // Drifting red embers
  function initEmbers() {
    if (reduceMotion) return;
    const box = $('embers');
    const count = window.innerWidth < 650 ? 8 : 16;
    for (let i = 0; i < count; i++) {
      const e = document.createElement('i');
      e.className = 'ember';
      const size = 2 + Math.random() * 3;
      e.style.left = Math.random() * 100 + '%';
      e.style.width = e.style.height = size + 'px';
      e.style.setProperty('--drift', (Math.random() * 120 - 60).toFixed(0) + 'px');
      e.style.animationDuration = (9 + Math.random() * 12).toFixed(1) + 's';
      e.style.animationDelay = (-Math.random() * 20).toFixed(1) + 's';
      e.style.opacity = (0.3 + Math.random() * 0.5).toFixed(2);
      box.append(e);
    }
  }

  // Top scroll progress bar
  function initProgress() {
    const bar = $('progressBar');
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, (scrollY / max) * 100)) : 0;
      bar.style.width = pct + '%';
    };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  }

  // Gallery lightbox overlay
  function initLightbox() {
    const lb = $('lightbox');
    const img = $('lbImg');
    const cap = $('lbCap');
    const closeBtn = $('lbClose');
    if (!lb) return;
    let lastFocus = null;
    let hideTimer = null;

    const open = (shot) => {
      lastFocus = document.activeElement;
      clearTimeout(hideTimer);
      img.src = shot.dataset.full;
      img.alt = shot.querySelector('img') ? shot.querySelector('img').alt : '';
      cap.textContent = shot.dataset.caption || '';
      lb.hidden = false;
      document.body.classList.add('lb-lock');
      requestAnimationFrame(() => lb.classList.add('open'));
      closeBtn.focus();
    };
    const close = () => {
      lb.classList.remove('open');
      document.body.classList.remove('lb-lock');
      const done = () => { lb.hidden = true; img.removeAttribute('src'); };
      if (reduceMotion) done();
      else hideTimer = setTimeout(done, 280);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };

    document.querySelectorAll('.shot:not(.shot-sds)').forEach((shot) => {
      shot.addEventListener('click', () => open(shot));
      shot.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(shot); }
      });
    });
    closeBtn.addEventListener('click', close);
    lb.querySelector('[data-close]').addEventListener('click', close);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lb.hidden) close(); });
  }

  // SDS Founder profile transform
  function initSDS() {
    const sds = $('sdsView');
    const shot = $('sdsShot');
    const wrap = document.querySelector('.wrap');
    const back = $('sdsBack');
    const back2 = $('sdsBack2');
    if (!sds || !shot || !wrap) return;
    let open = false;
    let lastFocus = null;
    const delay = reduceMotion ? 0 : 300;

    const showSDS = () => {
      if (open) return;
      open = true;
      lastFocus = document.activeElement;
      triggerGlitch(760);
      wrap.classList.add('sds-out');
      setTimeout(() => {
        wrap.hidden = true;
        wrap.classList.remove('sds-out');
        sds.hidden = false;
        sds.setAttribute('aria-hidden', 'false');
        document.body.classList.add('sds-active');
        window.scrollTo(0, 0);
        sds.classList.add('sds-in');
        setTimeout(() => sds.classList.remove('sds-in'), 700);
        document.title = 'SDS Founder · Profile';
        if (back) back.focus();
      }, delay);
    };

    const hideSDS = () => {
      if (!open) return;
      open = false;
      triggerGlitch(760);
      sds.classList.add('sds-out');
      setTimeout(() => {
        sds.hidden = true;
        sds.setAttribute('aria-hidden', 'true');
        sds.classList.remove('sds-out');
        document.body.classList.remove('sds-active');
        wrap.hidden = false;
        window.scrollTo(0, 0);
        document.title = 'Chrima Tree · Profile';
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      }, delay);
    };

    shot.addEventListener('click', showSDS);
    shot.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showSDS(); }
    });
    if (back) back.addEventListener('click', hideSDS);
    if (back2) back2.addEventListener('click', hideSDS);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) hideSDS(); });
  }

  /* ---------- boot ---------- */
  initGrain();
  initGlow();
  initGlitch();
  initPageGlitch();
  initReveal();
  initParallax();
  initEmbers();
  initProgress();
  initLightbox();
  initSDS();
  loadPresence();
  setInterval(loadPresence, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadPresence(); });
})();
