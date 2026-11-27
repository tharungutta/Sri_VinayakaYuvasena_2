/* ==========================================================================
   SVYS Premium UI Interactions & Motion Engine
   Adapts patterns from: Aceternity UI, React Bits, Magic UI, Motion Primitives, 21st.dev
   ========================================================================== */
(function () {
  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     1. ACETERNITY UI: Cursor-Tracking Spotlight
     ------------------------------------------------------------------------ */
  function initSpotlights() {
    document.addEventListener(
      'pointermove',
      function (e) {
        const target = e.target.closest('[data-spotlight]');
        if (!target) return;
        const rect = target.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        target.style.setProperty('--mx', x + 'px');
        target.style.setProperty('--my', y + 'px');
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     2. REACT BITS: SplitText & BlurText Reveal
     ------------------------------------------------------------------------ */
  function initSplitText() {
    const nodes = document.querySelectorAll('[data-split-text]');
    nodes.forEach(function (el) {
      if (el.dataset.splitDone) return;
      el.dataset.splitDone = '1';
      const raw = el.textContent.trim();
      if (!raw) return;
      const words = raw.split(/\s+/);
      const baseDelay = Number(el.dataset.splitDelay || 0);
      const step = Number(el.dataset.splitStep || 70);
      el.textContent = '';
      words.forEach(function (word, idx) {
        const span = document.createElement('span');
        span.className = 'rb-split-word';
        span.textContent = word;
        span.style.animationDelay = baseDelay + idx * step + 'ms';
        el.appendChild(span);
        if (idx < words.length - 1) {
          el.appendChild(document.createTextNode(' '));
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. REACT BITS: Hero Floating Golden Particles
     ------------------------------------------------------------------------ */
  function initHeroParticles() {
    const canvas = document.getElementById('heroParticlesCanvas');
    if (!canvas || prefersReduced || window.innerWidth <= 768) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const particles = [];
    const COUNT = 34;

    function resize() {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = canvas.width = parent.clientWidth;
      height = canvas.height = parent.clientHeight;
    }

    function createParticle(randomY) {
      return {
        x: Math.random() * (width || 800),
        y: randomY ? Math.random() * (height || 400) : (height || 400) + 10,
        r: 0.9 + Math.random() * 2.1,
        vy: 0.18 + Math.random() * 0.42,
        vx: (Math.random() - 0.5) * 0.25,
        alpha: 0.18 + Math.random() * 0.48
      };
    }

    resize();
    for (let i = 0; i < COUNT; i++) {
      particles.push(createParticle(true));
    }
    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    function tick() {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y -= p.vy;
        p.x += p.vx;
        if (p.y < -12) {
          particles[i] = createParticle(false);
          continue;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(244, 207, 122, ' + p.alpha + ')';
        ctx.fill();
      }
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. MAGIC UI: NumberTicker for Live Dashboard Stats
     ------------------------------------------------------------------------ */
  function animateNumber(el, targetText) {
    if (prefersReduced) return;
    const match = String(targetText).match(/^([^\d\-+]*)([\-+]?[\d,]+(?:\.\d+)?)(.*)$/);
    if (!match) return;
    const prefix = match[1] || '';
    const numStr = match[2].replace(/,/g, '');
    const suffix = match[3] || '';
    const targetVal = parseFloat(numStr);
    if (!isFinite(targetVal)) return;

    const prevVal = parseFloat(el.dataset.lastNum || '0');
    if (prevVal === targetVal && el.dataset.tickedOnce === '1') return;
    el.dataset.lastNum = String(targetVal);
    el.dataset.tickedOnce = '1';

    const hasDecimals = numStr.indexOf('.') !== -1;
    const startVal = isFinite(prevVal) ? prevVal : 0;
    const duration = 680;
    const startTime = performance.now();

    el.dataset.animating = '1';
    function frame(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + (targetVal - startVal) * eased;
      const formatted = hasDecimals
        ? current.toFixed(1)
        : Math.round(current).toLocaleString('en-IN');
      el.textContent = prefix + formatted + suffix;
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        el.textContent = targetText;
        delete el.dataset.animating;
      }
    }
    requestAnimationFrame(frame);
  }

  function initNumberTickers() {
    const ids = ['totalMembers', 'totalCollected', 'yearTarget', 'extra', 'collectionPct'];
    ids.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      const obs = new MutationObserver(function () {
        if (el.dataset.animating === '1') return;
        const txt = el.textContent.trim();
        if (txt) animateNumber(el, txt);
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  /* ------------------------------------------------------------------------
     5. MOTION PRIMITIVES: Non-Bouncing Countdown Digit Update
     ------------------------------------------------------------------------ */
  function initSlidingCountdown() {
    const ids = ['cdDays', 'cdHours', 'cdMins', 'cdSecs'];
    ids.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      el.dataset.prevVal = el.textContent.trim();
      const obs = new MutationObserver(function () {
        const nextVal = el.textContent.trim();
        if (nextVal === el.dataset.prevVal) return;
        el.dataset.prevVal = nextVal;
        el.classList.remove('mp-slide-tick');
        void el.offsetWidth;
        el.classList.add('mp-slide-tick');
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  /* ------------------------------------------------------------------------
     6. MOTION PRIMITIVES: Scroll-Triggered In-View Stagger Reveal
     ------------------------------------------------------------------------ */
  function initScrollReveal() {
    const targets = document.querySelectorAll('.mp-reveal');
    if (!targets.length) return;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      targets.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    const io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            const delay = entry.target.dataset.revealDelay || '0ms';
            entry.target.style.transitionDelay = delay;
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px -16px 0px' }
    );

    targets.forEach(function (el) {
      io.observe(el);
    });

    // Safety fallback so no section stays hidden behind auth gate or fast scroll
    setTimeout(function () {
      targets.forEach(function (el) {
        if (!el.classList.contains('is-visible')) {
          el.classList.add('is-visible');
        }
      });
    }, 1400);
  }

  /* ------------------------------------------------------------------------
     7. 21ST.DEV: Populate Footer Tag with Links Right Below Every Section
     ------------------------------------------------------------------------ */
  function initSectionFooters() {
    const template = document.getElementById('svysFooterTemplate');
    if (!template) return;
    const hosts = document.querySelectorAll('footer[data-svys-footer]');
    hosts.forEach(function (host) {
      if (host.dataset.hydrated) return;
      host.dataset.hydrated = '1';
      host.appendChild(template.content.cloneNode(true));
    });
  }

  /* ------------------------------------------------------------------------
     8. REACT BITS / ACETERNITY: 3D Perspective Tilt ([data-tilt])
     ------------------------------------------------------------------------ */
  function init3DTilt() {
    if (prefersReduced || (window.matchMedia && window.matchMedia('(hover: none)').matches)) return;
    document.querySelectorAll('[data-tilt]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        const rx = (-py * 8).toFixed(2);
        const ry = (px * 8).toFixed(2);
        el.style.transform =
          'perspective(900px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateY(-4px)';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------------
     9. REACT BITS: Magnetic Pull Buttons ([data-magnet])
     ------------------------------------------------------------------------ */
  function initMagnetButtons() {
    if (prefersReduced || (window.matchMedia && window.matchMedia('(hover: none)').matches)) return;
    document.querySelectorAll('[data-magnet]').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.16;
        btn.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)';
      });
      btn.addEventListener('pointerleave', function () {
        btn.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------------
     10. REACT BITS: Golden ClickSpark Burst
     ------------------------------------------------------------------------ */
  function initClickSpark() {
    if (prefersReduced || window.innerWidth <= 768) return;
    document.addEventListener('click', function (e) {
      const trigger = e.target.closest('.svys-shimmer-btn, .btn-logo-action, .svys-audit-pill');
      if (!trigger) return;
      const count = 8;
      for (let i = 0; i < count; i++) {
        const spark = document.createElement('span');
        spark.className = 'svys-click-spark';
        spark.style.left = e.clientX + 'px';
        spark.style.top = e.clientY + 'px';
        document.body.appendChild(spark);
        const angle = (Math.PI * 2 * i) / count;
        const dist = 24 + Math.random() * 18;
        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * dist;
        spark.animate(
          [
            { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
            { transform: 'translate(calc(-50% + ' + tx + 'px), calc(-50% + ' + ty + 'px)) scale(0)', opacity: 0 }
          ],
          { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        ).onfinish = function () {
          spark.remove();
        };
      }
    });
  }

  /* ------------------------------------------------------------------------
     11. MOTION PRIMITIVES: Top Scroll Progress Bar
     ------------------------------------------------------------------------ */
  function initScrollProgress() {
    const bar = document.getElementById('svysScrollProgress');
    if (!bar) return;
    function update() {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      bar.style.width = pct.toFixed(1) + '%';
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------------
     12. ACETERNITY: Auto-attach Spotlight to Dynamic Month & Member Cards
     ------------------------------------------------------------------------ */
  function initDynamicCardSpotlights() {
    ['months', 'memberGrid', 'expenseCategoryGrid'].forEach(function (id) {
      const host = document.getElementById(id);
      if (!host) return;
      const tagChildren = function () {
        Array.from(host.children).forEach(function (child) {
          if (!child.hasAttribute('data-spotlight')) {
            child.setAttribute('data-spotlight', '');
          }
        });
      };
      tagChildren();
      new MutationObserver(tagChildren).observe(host, { childList: true });
    });
  }

  /* ------------------------------------------------------------------------
     13. VIEWPORT AUTO-HEIGHT (Removes extra blank space below active slide footer)
     ------------------------------------------------------------------------ */
  function initViewportAutoHeight() {
    const viewport = document.querySelector('.viewport');
    const slides = document.querySelectorAll('#slides > .slide');
    if (!viewport || !slides.length) return;
    let activeIdx = 0;

    function syncHeight() {
      const activeSlide = slides[activeIdx];
      if (!activeSlide) return;
      viewport.style.height = activeSlide.offsetHeight + 'px';
    }

    window.goHomeMobile = function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      document.querySelectorAll('#mobileBottomNav .mbn-item').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.home === '1');
      });
    };

    const origGoSlide = window.goSlide;
    if (typeof origGoSlide === 'function') {
      window.goSlide = function (i) {
        activeIdx = Number(i) || 0;
        origGoSlide(activeIdx);
        document.querySelectorAll('#mobileBottomNav .mbn-item').forEach(function (btn) {
          btn.classList.toggle('active', btn.dataset.slide !== undefined && Number(btn.dataset.slide) === activeIdx);
        });
        requestAnimationFrame(syncHeight);
        setTimeout(syncHeight, 120);
      };
    }

    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(syncHeight);
      slides.forEach(function (s) {
        ro.observe(s);
      });
    }
    window.addEventListener('resize', syncHeight, { passive: true });
    setTimeout(syncHeight, 80);
  }

  /* ------------------------------------------------------------------------
     14. BOUNCING DOTS DATA / SLOW-NETWORK LOADER
     ------------------------------------------------------------------------ */
  let slowTimer = null;
  window.showSvysLoader = function () {
    const el = document.getElementById('svysBouncingLoader');
    const txt = document.getElementById('svysLoaderText');
    if (!el) return;
    if (txt) txt.textContent = 'Syncing live Google Sheet…';
    el.classList.add('is-active');
    el.setAttribute('aria-hidden', 'false');
    clearTimeout(slowTimer);
    slowTimer = setTimeout(function () {
      if (txt && el.classList.contains('is-active')) {
        txt.textContent = 'Slow network • Still loading live data…';
      }
    }, 3500);
  };

  window.hideSvysLoader = function () {
    clearTimeout(slowTimer);
    const el = document.getElementById('svysBouncingLoader');
    if (!el) return;
    el.classList.remove('is-active');
    el.setAttribute('aria-hidden', 'true');
  };

  /* ------------------------------------------------------------------------
     15. ACCESSIBILITY: Modal Dialog Roles, Focus Trap & Icon Button Labels
     ------------------------------------------------------------------------ */
  function initModalAccessibility() {
    document.querySelectorAll('.modal').forEach(function (modal) {
      if (!modal.hasAttribute('role')) modal.setAttribute('role', 'dialog');
      if (!modal.hasAttribute('aria-modal')) modal.setAttribute('aria-modal', 'true');
    });
    document.querySelectorAll('.modal .close').forEach(function (btn) {
      if (!btn.hasAttribute('aria-label')) btn.setAttribute('aria-label', 'Close dialog');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      const openModal = document.querySelector('.modal.open');
      if (!openModal) return;
      const focusable = Array.from(
        openModal.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter(function (el) {
        return el.offsetParent !== null;
      });
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     16. SYNC AGE ("Live • 2m ago") + MOBILE PULL-TO-REFRESH
     ------------------------------------------------------------------------ */
  function initSyncAgeAndPullToRefresh() {
    let lastLiveAt = Date.now();
    const syncBadge = document.getElementById('syncBadge');
    const syncText = document.getElementById('syncText');

    function refreshAgeLabel() {
      if (!syncBadge || !syncText) return;
      if (syncBadge.classList.contains('syncing') || syncBadge.classList.contains('offline')) return;
      const mins = Math.floor((Date.now() - lastLiveAt) / 60000);
      const isTe = window.currentLang === 'te';
      if (mins <= 0) {
        syncText.textContent = isTe ? 'లైవ్ • ఇప్పుడే' : 'Live • Just now';
      } else {
        syncText.textContent = (isTe ? 'లైవ్ • ' : 'Live • ') + mins + (isTe ? 'ని క్రితం' : 'm ago');
      }
    }

    const origUpdateSync = window.updateSyncStatus;
    if (typeof origUpdateSync === 'function') {
      window.updateSyncStatus = function (status) {
        origUpdateSync(status);
        if (status === 'live') {
          lastLiveAt = Date.now();
          refreshAgeLabel();
        }
      };
    }
    setInterval(refreshAgeLabel, 30000);

    // Mobile Pull-to-Refresh gesture when at top of page
    const indicator = document.createElement('div');
    indicator.className = 'svys-pull-refresh';
    indicator.textContent = '↓ Pull to refresh';
    document.body.appendChild(indicator);

    let startY = 0;
    let pulling = false;
    let readyToRefresh = false;

    window.addEventListener(
      'touchstart',
      function (e) {
        if (window.scrollY <= 2 && e.touches && e.touches.length === 1 && !document.querySelector('.modal.open')) {
          startY = e.touches[0].clientY;
          pulling = true;
          readyToRefresh = false;
        }
      },
      { passive: true }
    );

    window.addEventListener(
      'touchmove',
      function (e) {
        if (!pulling || !e.touches || !e.touches.length) return;
        const dy = e.touches[0].clientY - startY;
        if (dy > 18 && window.scrollY <= 2) {
          const offset = Math.min(20, Math.round((dy - 18) * 0.3));
          indicator.classList.add('is-visible');
          indicator.style.transform = 'translate(-50%, ' + offset + 'px)';
          if (dy >= 78) {
            readyToRefresh = true;
            indicator.textContent = '↻ Release to refresh';
          } else {
            readyToRefresh = false;
            indicator.textContent = '↓ Pull to refresh';
          }
        }
      },
      { passive: true }
    );

    window.addEventListener(
      'touchend',
      function () {
        if (!pulling) return;
        pulling = false;
        indicator.classList.remove('is-visible');
        indicator.style.transform = 'translate(-50%, -110%)';
        if (readyToRefresh && typeof window.triggerManualSync === 'function') {
          readyToRefresh = false;
          window.triggerManualSync();
        }
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     17. CIRCULAR TRANSPARENT FAVICON (Crops black corners from logo.png)
     ------------------------------------------------------------------------ */
  function initCircularFavicon() {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      try {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        const pad = -10;
        ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
        const dataUrl = canvas.toDataURL('image/png');
        let link = document.querySelector('link[rel="icon"]');
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.type = 'image/png';
        link.href = dataUrl;
      } catch (e) {}
    };
    img.src = 'assets/logo.png';
  }

  function boot() {
    initCircularFavicon();
    initSectionFooters();
    initSpotlights();
    initSplitText();
    initHeroParticles();
    initNumberTickers();
    initSlidingCountdown();
    initScrollReveal();
    init3DTilt();
    initMagnetButtons();
    initClickSpark();
    initScrollProgress();
    initDynamicCardSpotlights();
    initViewportAutoHeight();
    initModalAccessibility();
    initSyncAgeAndPullToRefresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
