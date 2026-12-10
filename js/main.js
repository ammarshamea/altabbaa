(() => {
  'use strict';

  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
  const arabicNumber = (n) => n.toLocaleString('ar-EG');
  const countLabel = (n) => (n === 1 ? 'صنف واحد' : n === 2 ? 'صنفان' : n <= 10 ? `${arabicNumber(n)} أصناف` : `${arabicNumber(n)} صنفاً`);
  const bowlSrc = (id) => `assets/products/bowl-${id}.webp`;
  const cardSrc = (id) => `assets/products/card-${id}.webp`;
  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  /* ======================================================================
     المقدمة: يتفتّح الشعار، ثم يطير إلى مكانه وسط الأوعية
     ====================================================================== */
  (function intro() {
    const el = $('#intro');
    if (!el) return;
    if (!root.classList.contains('intro-on')) { el.remove(); return; }

    const logo = $('.intro__logo', el);
    const words = $('.intro__words', el);
    const bg = $('.intro__bg', el);
    const dot = $('.intro__dot', el);
    const wordmark = $('.intro__naskh', el);
    let left = false;

    const leave = (fast) => {
      if (left) return;
      left = true;
      clearTimeout(fallback);
      el.classList.add('is-leaving');
      root.classList.add('intro-out');

      const target = $('#stageMark').getBoundingClientRect();
      const targetVisible = target.width > 0 && target.bottom > 0 && target.top < innerHeight;
      const duration = fast ? 600 : 1000;
      const easing = 'cubic-bezier(.65, 0, .2, 1)';
      const running = [];

      if (targetVisible) {
        const box = logo.getBoundingClientRect();
        const from = dot.getBoundingClientRect();
        const fromX = from.left + from.width / 2;
        const fromY = from.top + from.height / 2;
        const toX = target.left + target.width / 2;
        const toY = target.top + target.height / 2;
        // الشعار في المقدمة مرسوم على 640 وحدة، وعلامة الواجهة على 216 وحدة
        const scale = target.width / (216 * (box.width / 640));
        logo.style.transformOrigin = `${fromX - box.left}px ${fromY - box.top}px`;
        running.push(logo.animate(
          [{ transform: 'none' }, { transform: `translate(${toX - fromX}px, ${toY - fromY}px) scale(${scale})` }],
          { duration, easing, fill: 'forwards' },
        ));
        running.push(words.animate([{ opacity: 1 }, { opacity: 0 }], { duration: duration * 0.4, easing: 'ease-out', fill: 'forwards' }));
      } else {
        running.push(logo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: duration * 0.6, fill: 'forwards' }));
      }
      running.push(bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'ease-in-out', fill: 'forwards' }));

      Promise.all(running.map((a) => a.finished)).catch(() => {}).then(() => {
        root.classList.add('intro-done');
        root.classList.remove('intro-lock');
        el.remove();
        setTimeout(() => root.classList.add('intro-settled'), 2400);
      });
    };

    // آخر حركة في التسلسل هي تعبئة كلمة «الطبّاع»
    wordmark.addEventListener('animationend', (e) => {
      if (e.animationName === 'intro-fill') setTimeout(() => leave(false), 550);
    });
    const fallback = setTimeout(() => leave(false), 6500);

    el.addEventListener('click', () => leave(true));
    addEventListener('keydown', function onKey(e) {
      if (left) { removeEventListener('keydown', onKey); return; }
      if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); leave(true); }
    });
  })();

  /* ======================================================================
     الترويسة
     ====================================================================== */
  const header = $('#header');
  const onScroll = () => header.classList.toggle('is-stuck', scrollY > 12);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // قائمة الجوال
  const menuBtn = $('#menuBtn');
  const setMenu = (open) => {
    header.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'إغلاق القائمة' : 'القائمة');
  };
  menuBtn.addEventListener('click', () => setMenu(!header.classList.contains('is-open')));
  $('#nav').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.bar')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  // المعيّن الذهبي يتبع القسم الذي يقف عنده الزائر
  const navLinks = $$('#nav a');
  const spied = navLinks.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const inView = new Set();
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? inView.add(en.target.id) : inView.delete(en.target.id)));
      const current = spied.filter((s) => inView.has(s.id)).pop();
      navLinks.forEach((a) => {
        if (current && a.getAttribute('href') === `#${current.id}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    spied.forEach((s) => spy.observe(s));
  }

  /* ======================================================================
     الطلب (يُحفظ في المتصفّح)
     ====================================================================== */
  const STORE_KEY = 'tabbaa-order';
  let order = new Map();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    order = new Map(saved.filter(([id, w]) => byId.has(id) && WEIGHTS.includes(w)));
  } catch { /* تخزين غير متاح: نكمل بطلب فارغ */ }

  const persist = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify([...order])); } catch { /* لا شيء */ }
  };

  /* ======================================================================
     شبكة المنتجات والتصفية
     ====================================================================== */
  const grid = $('#grid');
  const filters = $('#filters');
  const inCat = (key) => PRODUCTS.filter((p) => p.cat === key);

  const tileHTML = (p) => `
    <li class="tile" data-id="${p.id}" data-cat="${p.cat}" style="view-transition-name: tile-${p.id}">
      <button type="button" class="tile__open" data-open="${p.id}" aria-label="${p.name}، عرض التفاصيل">
        <span class="tile__cat">${CATS[p.cat]}</span>
        <img class="tile__img" src="${bowlSrc(p.id)}" alt="" width="800" height="654" loading="lazy" decoding="async">
        <span class="tile__name">${p.name}</span>
        <span class="ornament ornament--sm" aria-hidden="true"></span>
      </button>
      <button type="button" class="tile__add" data-add="${p.id}" aria-pressed="false"></button>
    </li>`;

  // المنتجات مرتّبة حسب الصنف في شبكة واحدة متصلة
  grid.innerHTML = Object.keys(CATS).flatMap(inCat).map(tileHTML).join('');

  filters.innerHTML = [['all', 'الكل', PRODUCTS.length], ...Object.entries(CATS).map(([k, l]) => [k, l, inCat(k).length])]
    .map(([key, label, n], i) => `<button type="button" class="chip" data-filter="${key}" aria-pressed="${i === 0}">${label}<span class="chip__n">${arabicNumber(n)}</span></button>`)
    .join('');

  function applyFilter(cat, animate = true) {
    const run = () => {
      $$('.chip', filters).forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === cat)));
      $$('[data-cat]', grid).forEach((el) => { el.hidden = cat !== 'all' && el.dataset.cat !== cat; });
    };
    if (animate && document.startViewTransition && !reduceMotion && !document.hidden) {
      // إن أُلغي الانتقال (تبويب في الخلفية مثلاً) يبقى التحديث نفسه نافذاً
      const transition = document.startViewTransition(run);
      transition.ready.catch(() => {});
      transition.finished.catch(() => {});
    } else run();
  }

  filters.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter]');
    if (chip && chip.getAttribute('aria-pressed') !== 'true') applyFilter(chip.dataset.filter);
  });

  /* ======================================================================
     الواجهة: شريط الأقسام، اسم الوعاء تحت المشكاة، وانزياح يتبع المؤشّر
     ====================================================================== */
  $('#cats').innerHTML = Object.entries(CATS).map(([key, label]) => {
    const count = PRODUCTS.filter((p) => p.cat === key).length;
    return `<button type="button" class="cats__item" data-cat-jump="${key}">
      <span class="cats__name">${label}</span>
      <span class="cats__count">${countLabel(count)}</span>
    </button>`;
  }).join('');

  $('#footerCats').innerHTML = Object.entries(CATS)
    .map(([key, label]) => `<li><button type="button" data-cat-jump="${key}">${label}</button></li>`)
    .join('');

  const stage = $('#stage');
  const caption = $('#stageCaption');
  const idleCaption = caption.textContent;
  caption.classList.add('is-idle');

  const setCaption = (text, idle) => {
    if (caption.textContent === text) return;
    caption.textContent = text;
    caption.classList.toggle('is-idle', idle);
    if (!reduceMotion) {
      caption.animate(
        [{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }],
        { duration: 280, easing: 'cubic-bezier(.2, .8, .2, 1)' },
      );
    }
  };

  $$('.stage__bowl', stage).forEach((bowl) => {
    const name = byId.get(bowl.dataset.open).name;
    const show = () => setCaption(name, false);
    const hide = () => setCaption(idleCaption, true);
    bowl.addEventListener('pointerenter', show);
    bowl.addEventListener('focus', show);
    bowl.addEventListener('pointerleave', hide);
    bowl.addEventListener('blur', hide);
  });

  if (!reduceMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const hero = $('.hero');
    let frame = 0;
    const introBusy = () => root.classList.contains('intro-on') && !root.classList.contains('intro-settled');
    const setShift = (x, y) => {
      stage.style.setProperty('--mx', x.toFixed(3));
      stage.style.setProperty('--my', y.toFixed(3));
    };
    hero.addEventListener('pointermove', (e) => {
      if (frame || introBusy()) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = stage.getBoundingClientRect();
        setShift((e.clientX - (r.left + r.width / 2)) / innerWidth, (e.clientY - (r.top + r.height / 2)) / innerHeight);
      });
    });
    hero.addEventListener('pointerleave', () => setShift(0, 0));
  }

  /* ======================================================================
     نافذة المنتج
     ====================================================================== */
  const productDialog = $('#productDialog');
  const pImg = $('#pImg');
  const pAdd = $('#pAdd');
  const pWeights = $('#pWeights');
  const pShowOrder = $('#pShowOrder');
  let currentId = null;
  let chosenWeight = DEFAULT_WEIGHT;

  pWeights.insertAdjacentHTML('beforeend', WEIGHTS.map((w) =>
    `<label><input type="radio" name="pWeight" value="${w}"><span>${w}</span></label>`).join(''));

  function openProduct(id) {
    const p = byId.get(id);
    if (!p) return;
    currentId = id;
    chosenWeight = order.get(id) || DEFAULT_WEIGHT;
    pImg.removeAttribute('src');
    pImg.src = cardSrc(id);
    pImg.alt = `بطاقة ${p.name} من بزورية الطبّاع`;
    $('#pName').textContent = p.name;
    $('#pCat').textContent = CATS[p.cat];
    $('#pNote').textContent = p.note;
    syncProduct();
    if (!productDialog.open) productDialog.showModal();
  }

  function syncProduct() {
    if (!currentId) return;
    const inOrder = order.has(currentId);
    $$('input', pWeights).forEach((r) => { r.checked = r.value === (order.get(currentId) || chosenWeight); });
    pAdd.innerHTML = inOrder ? `${icon('trash')}أزل من الطلب` : `${icon('plus')}أضف إلى الطلب`;
    pAdd.classList.toggle('btn--primary', !inOrder);
    pAdd.classList.toggle('btn--ghost', inOrder);
    pShowOrder.hidden = !inOrder;
  }

  pWeights.addEventListener('change', (e) => {
    chosenWeight = e.target.value;
    if (order.has(currentId)) { order.set(currentId, chosenWeight); persist(); renderOrder(); }
  });

  pAdd.addEventListener('click', () => {
    if (order.has(currentId)) removeFromOrder(currentId);
    else addToOrder(currentId, chosenWeight);
  });

  /* ======================================================================
     لوحة الطلب
     ====================================================================== */
  const orderDialog = $('#orderDialog');
  const orderList = $('#orderList');
  const orderCount = $('#orderCount');
  const orderNote = $('#orderNote');
  const orderCopy = $('#orderCopy');
  const orderCopyLabel = $('span', orderCopy);
  const whatsapp = (document.body.dataset.whatsapp || '').replace(/\D/g, '');

  $('#waLink').href = `https://wa.me/${whatsapp}`;

  function addToOrder(id, weight = DEFAULT_WEIGHT) {
    order.set(id, weight);
    afterOrderChange(true);
  }
  function removeFromOrder(id) {
    order.delete(id);
    afterOrderChange(false);
  }
  function afterOrderChange(bump) {
    persist();
    syncTiles();
    renderOrder();
    syncProduct();
    if (bump && !reduceMotion) {
      orderCount.classList.remove('is-bumped');
      void orderCount.offsetWidth;
      orderCount.classList.add('is-bumped');
    }
  }

  function syncTiles() {
    $$('.tile', grid).forEach((tile) => {
      const added = order.has(tile.dataset.id);
      const btn = $('.tile__add', tile);
      tile.classList.toggle('is-added', added);
      btn.setAttribute('aria-pressed', String(added));
      btn.innerHTML = added ? `${icon('check')}<span>في الطلب</span>` : `${icon('plus')}<span>أضف إلى الطلب</span>`;
    });
    orderCount.textContent = arabicNumber(order.size);
    orderCount.toggleAttribute('data-empty', order.size === 0);
  }

  function renderOrder() {
    const hasItems = order.size > 0;
    $('#orderEmpty').hidden = hasItems;
    $('#orderFoot').hidden = !hasItems;
    orderList.hidden = !hasItems;
    orderList.innerHTML = [...order].map(([id, weight]) => {
      const p = byId.get(id);
      return `
      <li class="line">
        <img src="${bowlSrc(id)}" alt="" width="800" height="654">
        <div>
          <span class="line__name">${p.name}</span>
          <label><span class="sr-only">كمية ${p.name}</span>
            <select data-weight="${id}">${WEIGHTS.map((w) => `<option${w === weight ? ' selected' : ''}>${w}</option>`).join('')}</select>
          </label>
        </div>
        <button type="button" class="line__remove" data-remove="${id}" aria-label="إزالة ${p.name} من الطلب">${icon('trash')}</button>
      </li>`;
    }).join('');
  }

  orderList.addEventListener('change', (e) => {
    const select = e.target.closest('[data-weight]');
    if (!select) return;
    order.set(select.dataset.weight, select.value);
    persist();
    syncProduct();
  });

  function orderText() {
    const lines = [...order].map(([id, w]) => `• ${byId.get(id).name}، ${w}`);
    const note = orderNote.value.trim();
    return ['مرحباً، أودّ طلب التالي من بزورية الطبّاع:', ...lines, note ? `ملاحظة: ${note}` : '']
      .filter(Boolean).join('\n');
  }

  $('#orderSend').addEventListener('click', () => {
    window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(orderText())}`, '_blank', 'noopener');
  });

  orderCopy.addEventListener('click', async () => {
    const original = 'انسخ الطلب';
    try {
      await navigator.clipboard.writeText(orderText());
      orderCopyLabel.textContent = 'نُسخ الطلب';
    } catch {
      orderCopyLabel.textContent = 'تعذّر النسخ، حدّد النص يدوياً';
    }
    setTimeout(() => { orderCopyLabel.textContent = original; }, 2200);
  });

  /* ======================================================================
     النقرات العامة
     ====================================================================== */
  document.addEventListener('click', (e) => {
    const t = e.target;

    const open = t.closest('[data-open]');
    if (open) { openProduct(open.dataset.open); return; }

    // شريط الأقسام: يطبّق التصفية ثم ينزل إلى المنتجات
    const jump = t.closest('[data-cat-jump]');
    if (jump) {
      applyFilter(jump.dataset.catJump, false);
      $('#products').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }

    const add = t.closest('[data-add]');
    if (add) {
      const id = add.dataset.add;
      if (order.has(id)) removeFromOrder(id); else addToOrder(id);
      return;
    }

    const remove = t.closest('[data-remove]');
    if (remove) { removeFromOrder(remove.dataset.remove); return; }

    if (t.closest('[data-order-open]')) {
      if (productDialog.open) productDialog.close();
      if (!orderDialog.open) orderDialog.showModal();
      return;
    }

    const close = t.closest('[data-close]');
    if (close) {
      close.closest('dialog').close();
      const goto = close.dataset.goto && $(close.dataset.goto);
      if (goto) goto.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }

    // النقر على الخلفية خارج النافذة يغلقها
    if (t instanceof HTMLDialogElement) {
      const r = t.getBoundingClientRect();
      const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (outside) t.close();
    }
  });

  syncTiles();
  renderOrder();
})();
