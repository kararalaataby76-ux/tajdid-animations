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
      var anim = el.animate([{ opacity: 0, translate: '0 28px', offset: 0 }],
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

  function start() { entrance(); reveal(); interactions(); }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
