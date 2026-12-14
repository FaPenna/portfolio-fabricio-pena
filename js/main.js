/* =====================================================================
   Portfólio Fabrício Carneiro Pena — interações
   Sem dependências. Scroll nativo (nada de sequestro de rolagem):
   tudo que se move é interpolado num único requestAnimationFrame.
   ===================================================================== */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine   = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var lerp   = function (a, b, t) { return a + (b - a) * t; };
  var clamp  = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ---------------------------------------------------------------
     Estado compartilhado
     --------------------------------------------------------------- */
  var S = {
    scrollY: window.scrollY || 0,
    vh: window.innerHeight,
    vw: window.innerWidth,
    heroH: window.innerHeight,
    mx: 0, my: 0,          // alvo do mouse, -1..1 a partir do centro
    smx: 0, smy: 0,        // valor suavizado
    cx: 0, cy: 0,          // cursor alvo (px)
    scx: 0, scy: 0,        // cursor suavizado
    fx: 64, fy: 28,        // luz sobre a silhueta (%)
    fxT: 64, fyT: 28,
    heroVisible: true
  };

  var navbar   = document.getElementById('navbar');
  var progress = document.getElementById('progress');
  var frame    = document.querySelector('.hero-image-frame');
  var content  = document.querySelector('.hero-content');
  var aurora   = document.querySelector('.hero-aurora');
  var hero     = document.getElementById('home');
  var dot      = document.getElementById('cursor');
  var ring     = document.getElementById('cursor-ring');

  function measure() {
    S.vh = window.innerHeight;
    S.vw = window.innerWidth;
    if (hero) S.heroH = hero.offsetHeight || S.vh;
  }
  measure();

  /* ---------------------------------------------------------------
     Eventos passivos — só gravam, nunca desenham
     --------------------------------------------------------------- */
  window.addEventListener('scroll', function () { S.scrollY = window.scrollY; }, { passive: true });
  window.addEventListener('resize', function () { measure(); sizeCanvas(); }, { passive: true });

  if (fine) {
    window.addEventListener('mousemove', function (e) {
      S.cx = e.clientX; S.cy = e.clientY;
      S.mx = (e.clientX / S.vw) * 2 - 1;
      S.my = (e.clientY / S.vh) * 2 - 1;
    }, { passive: true });
  }

  /* ---------------------------------------------------------------
     Cursor
     --------------------------------------------------------------- */
  if (fine && dot && ring && !reduce) {
    document.body.classList.add('cursor-on');
    var hot = 'a,button,.project-card,.hl-item,.sk-tag,.cta-btn,.social-link,.contact-link';
    document.addEventListener('mouseover', function (e) {
      if (e.target.closest(hot)) document.body.classList.add('cursor-hot');
    });
    document.addEventListener('mouseout', function (e) {
      if (e.target.closest(hot)) document.body.classList.remove('cursor-hot');
    });
    document.addEventListener('mouseleave', function () { document.body.classList.remove('cursor-on'); });
    document.addEventListener('mouseenter', function () { document.body.classList.add('cursor-on'); });
  }

  /* ---------------------------------------------------------------
     Loop único
     --------------------------------------------------------------- */
  var navOn = false;

  function tick() {
    var y = S.scrollY;

    /* barra de progresso */
    if (progress) {
      var max = document.documentElement.scrollHeight - S.vh;
      progress.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max, 0, 1) : 0) + ')';
    }

    /* navbar */
    var shouldNav = y > 40;
    if (shouldNav !== navOn) { navOn = shouldNav; navbar.classList.toggle('scrolled', navOn); }

    /* suavização do mouse */
    S.smx = lerp(S.smx, S.mx, 0.07);
    S.smy = lerp(S.smy, S.my, 0.07);

    /* hero: a foto acompanha a tela */
    if (frame && S.heroVisible) {
      var p  = clamp(y / S.heroH, 0, 1);          // progresso de saída do hero
      var tx = reduce ? 0 : S.smx * 16;
      var ty = (reduce ? 0 : S.smy * 10) - p * 70;
      var ry = reduce ? 0 : S.smx * 5.5;
      var rx = reduce ? 0 : -S.smy * 4;
      var sc = 1 - p * 0.07;
      frame.style.transform =
        'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0)' +
        ' rotateY(' + ry.toFixed(2) + 'deg) rotateX(' + rx.toFixed(2) + 'deg)' +
        ' scale(' + sc.toFixed(3) + ')';
      frame.style.opacity = (1 - p * 0.55).toFixed(3);

      if (content) {
        content.style.transform = 'translate3d(0,' + (p * 54).toFixed(2) + 'px,0)';
        content.style.opacity = (1 - p * 1.05).toFixed(3);
      }
      /* a luz corre pela silhueta junto com o cursor */
      if (fine && !reduce) {
        var fr = frame.getBoundingClientRect();
        if (fr.width > 0) {
          S.fxT = clamp((S.cx - fr.left) / fr.width * 100, -30, 130);
          S.fyT = clamp((S.cy - fr.top) / fr.height * 100, -30, 130);
        }
        S.fx = lerp(S.fx, S.fxT, 0.09);
        S.fy = lerp(S.fy, S.fyT, 0.09);
        frame.style.setProperty('--fx', S.fx.toFixed(1) + '%');
        frame.style.setProperty('--fy', S.fy.toFixed(1) + '%');
      }

      if (aurora && !reduce) {
        aurora.style.transform =
          'translate3d(' + (S.smx * -26).toFixed(2) + 'px,' + (S.smy * -18 - p * 40).toFixed(2) + 'px,0)';
      }
    }

    /* cursor */
    if (fine && dot && ring && !reduce) {
      S.scx = lerp(S.scx, S.cx, 0.22);
      S.scy = lerp(S.scy, S.cy, 0.22);
      dot.style.transform  = 'translate3d(' + S.cx + 'px,' + S.cy + 'px,0)';
      ring.style.transform = 'translate3d(' + S.scx.toFixed(1) + 'px,' + S.scy.toFixed(1) + 'px,0)';
    }

    drawCanvas();
    requestAnimationFrame(tick);
  }

  /* ---------------------------------------------------------------
     Constelação do hero
     --------------------------------------------------------------- */
  var canvas = document.getElementById('hero-canvas');
  var ctx = canvas ? canvas.getContext('2d', { alpha: true }) : null;
  var nodes = [], dpr = 1;

  function sizeCanvas() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width  = Math.floor(canvas.offsetWidth  * dpr);
    canvas.height = Math.floor(canvas.offsetHeight * dpr);
    var target = Math.min(Math.round(canvas.offsetWidth * canvas.offsetHeight / 26000), 54);
    nodes = [];
    for (var i = 0; i < target; i++) {
      nodes.push({
        x: Math.random() * canvas.offsetWidth,
        y: Math.random() * canvas.offsetHeight,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        r: Math.random() * 1.4 + 0.6
      });
    }
  }

  function drawCanvas() {
    if (!ctx || reduce || !S.heroVisible) return;
    var w = canvas.offsetWidth, h = canvas.offsetHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var i, j, n, m, dx, dy, d;
    var px = S.cx, py = S.cy, pull = fine ? 1 : 0;
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      n.x += n.vx; n.y += n.vy;
      if (pull) {                       // atração suave pelo ponteiro
        dx = px - n.x; dy = py - n.y;
        d = dx * dx + dy * dy;
        if (d < 48000 && d > 1) {
          var f = (1 - d / 48000) * 0.035;
          n.x += dx * f; n.y += dy * f;
        }
      }
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, 6.2832);
      ctx.fillStyle = 'rgba(23,224,182,.5)';
      ctx.fill();
    }
    ctx.lineWidth = 0.6;
    for (i = 0; i < nodes.length; i++) {
      for (j = i + 1; j < nodes.length; j++) {
        n = nodes[i]; m = nodes[j];
        dx = n.x - m.x; dy = n.y - m.y;
        d = dx * dx + dy * dy;
        if (d < 24000) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y);
          ctx.strokeStyle = 'rgba(62,123,255,' + ((1 - d / 24000) * 0.16).toFixed(3) + ')';
          ctx.stroke();
        }
      }
    }
  }

  if (canvas) {
    sizeCanvas();
    if (reduce) canvas.style.display = 'none';
    if ('IntersectionObserver' in window && hero) {
      new IntersectionObserver(function (e) { S.heroVisible = e[0].isIntersecting; },
        { threshold: 0 }).observe(hero);
    }
  }

  /* ---------------------------------------------------------------
     Revelações
     --------------------------------------------------------------- */
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e, i) {
        if (!e.isIntersecting) return;
        var el = e.target;
        setTimeout(function () { el.classList.add('in'); }, i * 80);
        io.unobserve(el);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------------------------------------------------------------
     Link ativo no menu
     --------------------------------------------------------------- */
  var sections = [].slice.call(document.querySelectorAll('section[id]'));
  var links = [].slice.call(document.querySelectorAll('.nav-links a'));
  if ('IntersectionObserver' in window && sections.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = '#' + e.target.id;
        links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ---------------------------------------------------------------
     Menu mobile
     --------------------------------------------------------------- */
  var burger = document.getElementById('hamburger');
  var mnav   = document.getElementById('mobile-nav');
  var mclose = document.getElementById('mobile-close');

  function openMenu()  { mnav.classList.add('open');    burger.classList.add('on');    document.body.classList.add('menu-open'); }
  window.closeMNav = function () { mnav.classList.remove('open'); burger.classList.remove('on'); document.body.classList.remove('menu-open'); };

  if (burger) burger.addEventListener('click', function () {
    mnav.classList.contains('open') ? window.closeMNav() : openMenu();
  });
  if (mclose) mclose.addEventListener('click', window.closeMNav);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') window.closeMNav(); });

  /* ---------------------------------------------------------------
     Máquina de escrever
     --------------------------------------------------------------- */
  var tw = document.getElementById('typewriter');
  if (tw) {
    var roles = ['Engenheiro de Dados Jr.', 'Desenvolvedor Full-Stack', 'Python & SQL',
                 'Power BI & DAX', 'Pipelines de ETL', 'BI & Analytics'];
    if (reduce) {
      tw.textContent = roles[0];
    } else {
      var ri = 0, ci = 0, del = false;
      (function type() {
        var cur = roles[ri];
        if (!del) {
          tw.textContent = cur.slice(0, ++ci);
          if (ci === cur.length) { del = true; return setTimeout(type, 2100); }
        } else {
          tw.textContent = cur.slice(0, --ci);
          if (ci === 0) { del = false; ri = (ri + 1) % roles.length; }
        }
        setTimeout(type, del ? 40 : 72);
      })();
    }
  }

  /* ---------------------------------------------------------------
     Botões magnéticos
     --------------------------------------------------------------- */
  if (fine && !reduce) {
    [].slice.call(document.querySelectorAll('.btn-primary,.btn-secondary,.social-link,.cta-btn'))
      .forEach(function (el) {
        el.addEventListener('mousemove', function (e) {
          var r = el.getBoundingClientRect();
          var x = (e.clientX - r.left - r.width / 2) * 0.22;
          var y = (e.clientY - r.top - r.height / 2) * 0.3;
          el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        });
        el.addEventListener('mouseleave', function () { el.style.transform = ''; });
      });
  }

  requestAnimationFrame(tick);
})();
