/* طبقة أنيميشن مستقلة: لا تعدّل الـ DOM ولا الأصناف ولا الأنماط الأصلية */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

  var EASE = 'cubic-bezier(.22, 1, .36, 1)';
  var REVEAL = 'main h1, main h2, main h3, article, .wp-block-post, .wp-block-column, ' +
    '.wp-block-image, .wp-block-group > p, .elementor-widget, .widget, .entry-content > *';
  var CARDS = 'article, .wp-block-post, .elementor-post';
  var BUTTONS = '.wp-block-button__link, .elementor-button, button[type="submit"], input[type="submit"]';
  /* مناطق لا نلمسها: القوائم المثبّتة والسلايدرات والنوافذ */
  var SKIP = 'header, nav, #wpadminbar, .swiper, .slick-slider, .carousel, .owl-carousel, ' +
    'rs-module, .elementor-location-popup, .elementor-sticky';

  function list(selector) {
    return Array.prototype.filter.call(document.querySelectorAll(selector), function (el) {
      return !el.closest(SKIP);
    });
  }

  /* 1) الظهور الهادئ عند التمرير */
  function reveal() {
    var vh = window.innerHeight;
    var found = list(REVEAL).filter(function (el) {
      var r = el.getBoundingClientRect();
      /* العناصر الظاهرة أصلاً تبقى كما هي لتجنّب الوميض */
      return r.width > 0 && r.height > 0 && r.height < vh * 0.9 && r.top > vh;
    });
    var targets = found.filter(function (el) {
      return !found.some(function (other) { return other !== el && other.contains(el); });
    });
    var pending = new Map();

    var observer = new IntersectionObserver(function (entries) {
      var order = 0;
      entries.forEach(function (entry) {
        var passed = entry.boundingClientRect.top < 0;
        if (!entry.isIntersecting && !passed) return;
        show(entry.target, passed ? 0 : Math.min(order++, 4) * 90);
      });
    }, { threshold: 0.08 });

    function show(el, delay) {
      var anim = pending.get(el);
      if (!anim) return;
      pending.delete(el);
      observer.unobserve(el);
      anim.effect.updateTiming({ delay: delay });
      anim.onfinish = function () { anim.cancel(); }; /* يعود العنصر لحالته الأصلية */
      anim.play();
    }

    targets.forEach(function (el) {
      var anim = el.animate([{ opacity: 0, translate: '0 48px', scale: '0.95', offset: 0 }],
        { duration: 850, easing: EASE, fill: 'both' });
      anim.pause();
      pending.set(el, anim);
      observer.observe(el);
    });

    function showAll() { pending.forEach(function (anim) { anim.cancel(); }); pending.clear(); }
    window.addEventListener('beforeprint', showAll);
    document.addEventListener('focusin', function (e) {
      pending.forEach(function (anim, el) { if (el.contains(e.target)) show(el, 0); });
    });
  }

  /* 2) دخول خفيف للعنوان الأول */
  function entrance() {
    list('main h1, .entry-title').slice(0, 1).forEach(function (el) {
      el.animate([{ translate: '0 14px', offset: 0 }], { duration: 900, easing: EASE });
    });
  }

  /* 3) حركة عند مرور المؤشر، مع الحفاظ على انتقالات القالب */
  function hover(el, target, frame, duration) {
    var anim;
    el.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') return;
      if (!anim) anim = target.animate([frame], { duration: duration, easing: EASE, fill: 'forwards' });
      else { anim.playbackRate = 1; anim.play(); }
    });
    el.addEventListener('pointerleave', function () {
      if (anim) { anim.playbackRate = -1; anim.play(); }
    });
  }

  function interactions() {
    list(CARDS).forEach(function (card) {
      if (card.getBoundingClientRect().height > window.innerHeight * 0.9) return;
      hover(card, card, { translate: '0 -6px' }, 350);
      var img = card.querySelector('img');
      /* تكبير الصورة فقط إذا كان إطارها يقصّ الزائد */
      if (img && getComputedStyle(img.parentElement).overflow === 'hidden') {
        hover(card, img, { scale: '1.05' }, 600);
      }
    });

    /* 4) الأزرار: ارتفاع بسيط وضغطة ناعمة */
    list(BUTTONS).forEach(function (btn) {
      hover(btn, btn, { translate: '0 -2px' }, 250);
      btn.addEventListener('pointerdown', function () {
        btn.animate([{ scale: '0.97', offset: 0.5 }], { duration: 220, easing: 'ease-out' });
      });
    });
  }

  /* 5) انكشاف تدريجي للصور عند الوصول إليها */
  function unveil() {
    var pending = new Map();
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var anim = pending.get(entry.target);
        if (!anim || (!entry.isIntersecting && entry.boundingClientRect.top >= 0)) return;
        pending.delete(entry.target);
        observer.unobserve(entry.target);
        anim.onfinish = function () { anim.cancel(); };
        anim.play();
      });
    }, { threshold: 0.15 });

    list('main img, article img, .elementor-widget-image img').forEach(function (img) {
      var r = img.getBoundingClientRect();
      if (r.width < 120 || r.height < 80 || r.top <= window.innerHeight) return;
      var anim = img.animate([{ clipPath: 'inset(0 0 45% 0)', opacity: 0.2 }, { clipPath: 'inset(0 0 0 0)' }],
        { duration: 1200, easing: EASE, fill: 'both' });
      anim.pause();
      pending.set(img, anim);
      observer.observe(img);
    });

    window.addEventListener('beforeprint', function () {
      pending.forEach(function (anim) { anim.cancel(); });
      pending.clear();
    });
  }

  /* 6) العناوين تنكشف تدريجياً باتجاه القراءة */
  function headings() {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        observer.unobserve(el);
        var rtl = getComputedStyle(el).direction === 'rtl';
        el.animate([
          { clipPath: rtl ? 'inset(-25% -5% -25% 100%)' : 'inset(-25% 100% -25% -5%)' },
          { clipPath: 'inset(-25% -5% -25% -5%)' }
        ], { duration: 1100, delay: 150, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'backwards' });
      });
    }, { threshold: 0.6 });
    list('main h1, main h2, main h3, .elementor-heading-title').forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) observer.observe(el);
    });
  }

  /* 7) طفو هادئ للعناصر الرسومية (PNG / SVG) خارج البطاقات */
  function floating() {
    list('main img, .elementor-widget-image img').filter(function (img) {
      var w = img.getBoundingClientRect().width;
      return !img.closest('article') && w > 60 && w < 600 &&
        /\.(png|svg)(\?|$)|^data:image\/svg/i.test(img.currentSrc || img.src);
    }).slice(0, 4).forEach(function (img, i) {
      img.animate([{ translate: '0 0' }, { translate: '0 -10px' }],
        { duration: 2800, delay: i * 400, easing: 'ease-in-out', direction: 'alternate', iterations: Infinity });
    });
  }

  function start() { entrance(); reveal(); unveil(); headings(); floating(); interactions(); }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
