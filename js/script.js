/* ============================================================
   INFINITE LIFESTYLE & CULTURE — script.js
   Light default theme + full toggle + all menu functionality
   ============================================================ */
(function () {
  'use strict';

  const DROPDOWN_MAX = 8;
  const DEBOUNCE_MS  = 140;
  const THEME_KEY    = 'il-theme';

  const root       = document.documentElement;
  const themeToggle      = document.getElementById('themeToggle');
  const searchInput      = document.getElementById('searchInput');
  const searchBox        = document.getElementById('searchBox');
  const searchClear      = document.getElementById('searchClear');
  const searchCount      = document.getElementById('searchCount');
  const searchDropdown   = document.getElementById('searchDropdown');
  const sdHeader         = document.getElementById('sdHeader');
  const sdList           = document.getElementById('sdList');
  const sdFooter         = document.getElementById('sdFooter');
  const sdViewAll        = document.getElementById('sdViewAll');
  const filterChips      = document.querySelectorAll('.chip');
  const navBtns          = document.querySelectorAll('.nav-btn');
  const searchResultsSection = document.getElementById('searchResults');
  const searchResultsSub     = document.getElementById('searchResultsSub');
  const searchList           = document.getElementById('searchList');
  const backToTop        = document.getElementById('backToTop');
  const toast            = document.getElementById('toast');
  const toastText        = document.getElementById('toastText');

  let allItems      = [];
  let currentFilter = 'all';
  let activeSection = 'home';
  let focusedIndex  = -1;
  let debounceTimer = null;
  let toastTimer    = null;

  /* ── ICON MAP ── */
  const ICON_RULES = [
    [/biryani/i,'🍚'],[/sundae|ice cream/i,'🍨'],[/dosa|idly|uttapam|vada/i,'🫓'],
    [/pizza/i,'🍕'],[/pasta|spaghetti|stroganoff/i,'🍝'],[/noodle|chowmein|hakka/i,'🍜'],
    [/fried rice|rice/i,'🍚'],[/kebab|tikka|seekh|burra/i,'🍢'],[/chicken/i,'🍗'],
    [/mutton|lamb/i,'🥩'],[/fish|bhetki|katla|elish/i,'🐟'],[/prawn|shrimp|chingri/i,'🦐'],
    [/paneer/i,'🧀'],[/naan|kulcha|roti|bread|luchi|paratha/i,'🫓'],
    [/cake|tiramisu|custard|gateau/i,'🍰'],[/coffee/i,'☕'],[/lassi|shake|mastani/i,'🥤'],
    [/sharbat|coke|sprite|thums|water/i,'🥤'],[/dimsum|bao/i,'🥟'],[/soup|dal|curry/i,'🍲'],
    [/salad|raita/i,'🥗'],[/samosa|cutlet|finger|wedges|ball/i,'🍟'],[/sweet|jamun|rosogolla|doi|malpua/i,'🍮'],
    [/manchurian|schezwan|chilli/i,'🥡'],[/sandwich/i,'🥪'],
  ];
  function getIcon(name) {
    for (const [re, emoji] of ICON_RULES) if (re.test(name)) return emoji;
    return '🍽️';
  }

  /* ══════════════════════════════════
     THEME — Light is DEFAULT
  ══════════════════════════════════ */
  function getSavedTheme() {
    const s = localStorage.getItem(THEME_KEY);
    return (s === 'dark' || s === 'light') ? s : 'light'; // default = light
  }

  function applyTheme(theme, { persist = true, announce = false } = {}) {
    root.setAttribute('data-theme', theme);
    if (persist) localStorage.setItem(THEME_KEY, theme);
    if (announce) showToast(theme === 'dark' ? '🌙 Dark mode on' : '☀️ Light mode on');
  }

  function toggleTheme() {
    const current = root.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next, { persist: true, announce: true });
    if (themeToggle) {
      themeToggle.animate(
        [{ transform:'scale(1)' },{ transform:'scale(.82)' },{ transform:'scale(1)' }],
        { duration: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' }
      );
    }
  }

  // Apply saved theme immediately (no flash)
  applyTheme(getSavedTheme(), { persist: false });
  if (themeToggle) themeToggle.addEventListener('click', toggleTheme);

  // Respect OS preference only if user hasn't manually chosen
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      if (!localStorage.getItem(THEME_KEY)) {
        applyTheme(e.matches ? 'dark' : 'light', { persist: false });
      }
    });
  }

  /* ── TOAST ── */
  function showToast(msg, duration = 1800) {
    if (!toast || !toastText) return;
    toastText.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
  }

  /* ── BUILD SEARCH INDEX ── */
  function buildIndex() {
    document.querySelectorAll('.section').forEach(sec => {
      const id = sec.id;
      if (id === 'home' || id === 'searchResults') return;
      const titleEl = sec.querySelector('.section-title');
      const sectionTitle = titleEl ? titleEl.textContent.trim() : id;

      sec.querySelectorAll('.item').forEach(el => {
        const nameEl  = el.querySelector('.item-name');
        const descEl  = el.querySelector('.item-desc');
        const priceEl = el.querySelector('.item-price');
        if (!nameEl) return;

        const dotVeg    = el.querySelector('.dot-veg');
        const dotNonveg = el.querySelector('.dot-nonveg');
        const dotType   = dotVeg ? 'veg' : dotNonveg ? 'nonveg' : 'na';
        const isSig     = el.classList.contains('sig-card');
        const name      = nameEl.textContent.trim();
        const icon      = getIcon(name);

        if (!el.querySelector('.item-icon')) {
          const iconEl = document.createElement('div');
          iconEl.className = 'item-icon';
          iconEl.textContent = icon;
          iconEl.setAttribute('aria-hidden', 'true');
          el.insertBefore(iconEl, el.firstChild);
        }

        allItems.push({
          name,
          desc:         descEl  ? descEl.textContent.trim()  : '',
          price:        priceEl ? priceEl.textContent.trim() : '',
          sectionId:    id, sectionTitle, dotType, isSig, icon, el,
        });
      });
    });
  }

  /* ── SCROLL REVEAL ── */
  let revealObserver = null;
  function initRevealObserver() {
    if (revealObserver) revealObserver.disconnect();
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in-view'); revealObserver.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.section.active .item, .section.active .outlets, .section.active .home-intro')
      .forEach(el => { el.classList.add('reveal'); revealObserver.observe(el); });
  }

  /* ── SECTION NAV ── */
  function showSection(id) {
    document.querySelectorAll('.section').forEach(s => { s.hidden = true; s.classList.remove('active'); });
    const target = document.getElementById(id);
    if (target) { target.hidden = false; target.classList.add('active'); }
    navBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.section === id));
    activeSection = id;
    closeDropdown();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    requestAnimationFrame(initRevealObserver);
  }

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      clearSearch();
      showSection(btn.dataset.section);
      btn.scrollIntoView({ inline: 'nearest', behavior: 'smooth' });
    });
  });

  document.querySelectorAll('.quick-card').forEach(card => {
    card.addEventListener('click', () => { if (card.dataset.goto) showSection(card.dataset.goto); });
  });

  filterChips.forEach(chip => {
    chip.addEventListener('click', () => {
      filterChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentFilter = chip.dataset.filter;
      const q = searchInput.value.trim();
      if (q) runSearch(q);
    });
  });

  /* ── SEARCH INPUT ── */
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = searchInput.value.trim();
    searchClear.hidden = q.length === 0;
    searchCount.hidden = true;
    searchBox.classList.toggle('idle-pulse', q.length === 0);
    if (!q) {
      closeDropdown();
      showSection(activeSection === 'searchResults' ? 'home' : activeSection);
      return;
    }
    debounceTimer = setTimeout(() => runSearch(q), DEBOUNCE_MS);
  });

  searchInput.addEventListener('focus', () => {
    searchBox.classList.remove('idle-pulse');
    const q = searchInput.value.trim();
    if (q) runSearch(q);
  });

  searchClear.addEventListener('click', () => { clearSearch(); searchInput.focus(); });

  searchInput.addEventListener('keydown', e => {
    const items = sdList.querySelectorAll('.sd-item');
    if (!items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); focusedIndex = Math.min(focusedIndex + 1, items.length - 1); updateFocus(items); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusedIndex = Math.max(focusedIndex - 1, 0); updateFocus(items); }
    else if (e.key === 'Enter') { if (focusedIndex >= 0 && items[focusedIndex]) items[focusedIndex].click(); else openFullResults(); }
    else if (e.key === 'Escape') { closeDropdown(); searchInput.blur(); }
  });

  function updateFocus(items) {
    items.forEach((it, i) => it.classList.toggle('focused', i === focusedIndex));
    if (items[focusedIndex]) items[focusedIndex].scrollIntoView({ block: 'nearest' });
  }

  document.addEventListener('pointerdown', e => {
    const shell = document.querySelector('.search-shell');
    if (shell && !shell.contains(e.target)) closeDropdown();
  });

  sdViewAll.addEventListener('click', openFullResults);

  /* ── CORE SEARCH ── */
  function runSearch(rawQuery) {
    const q = rawQuery.toLowerCase();
    let pool = allItems;
    if (currentFilter === 'veg')    pool = allItems.filter(it => it.dotType === 'veg');
    if (currentFilter === 'nonveg') pool = allItems.filter(it => it.dotType === 'nonveg');
    const matches = pool.filter(it => it.name.toLowerCase().includes(q) || it.desc.toLowerCase().includes(q));
    renderDropdown(rawQuery, matches);
  }

  function renderDropdown(rawQuery, matches) {
    focusedIndex = -1;
    const q = rawQuery.toLowerCase();
    const sliced = matches.slice(0, DROPDOWN_MAX);

    sdHeader.textContent = matches.length
      ? `${matches.length} result${matches.length !== 1 ? 's' : ''} for "${rawQuery}"`
      : '';

    if (matches.length === 0) {
      sdList.innerHTML = `<div class="sd-no-results"><span class="sd-no-icon">🔍</span>No dishes found for <strong>"${escHtml(rawQuery)}"</strong></div>`;
    } else {
      sdList.innerHTML = sliced.map((m, idx) => `
        <div class="sd-item" role="option" data-idx="${idx}" data-section="${m.sectionId}">
          <div class="sd-emoji" aria-hidden="true">${m.icon}</div>
          <div class="sd-text">
            <div class="sd-name">${highlight(m.name, q)}</div>
            <div class="sd-section">${escHtml(m.sectionTitle)}</div>
          </div>
          <div class="sd-price">${escHtml(m.price)}</div>
        </div>`).join('');

      sdList.querySelectorAll('.sd-item').forEach(row => {
        row.addEventListener('click', () => {
          clearSearch();
          showSection(row.dataset.section);
          const target = allItems.find(it =>
            it.sectionId === row.dataset.section &&
            it.name === (row.querySelector('.sd-name')?.textContent || '')
          );
          if (target?.el) {
            setTimeout(() => {
              target.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              target.el.animate(
                [{ boxShadow:'0 0 0 0 rgba(46,125,50,.5)' },{ boxShadow:'0 0 0 10px rgba(46,125,50,0)' }],
                { duration: 700, easing: 'ease-out' }
              );
            }, 120);
          }
        });
      });
    }

    if (matches.length > DROPDOWN_MAX) { sdFooter.hidden = false; sdViewAll.textContent = `View all ${matches.length} results ↓`; }
    else sdFooter.hidden = true;

    if (matches.length > 0) { searchCount.textContent = `${matches.length}`; searchCount.hidden = false; }
    else searchCount.hidden = true;

    openDropdown();
  }

  /* ── FULL RESULTS ── */
  function openFullResults() {
    const rawQuery = searchInput.value.trim();
    const q = rawQuery.toLowerCase();
    if (!rawQuery) return;

    let pool = allItems;
    if (currentFilter === 'veg')    pool = allItems.filter(it => it.dotType === 'veg');
    if (currentFilter === 'nonveg') pool = allItems.filter(it => it.dotType === 'nonveg');
    const matches = pool.filter(it => it.name.toLowerCase().includes(q) || it.desc.toLowerCase().includes(q));

    searchResultsSub.textContent = `${matches.length} result${matches.length !== 1 ? 's' : ''} for "${rawQuery}"`;

    const grouped = {};
    matches.forEach(m => { if (!grouped[m.sectionTitle]) grouped[m.sectionTitle] = []; grouped[m.sectionTitle].push(m); });

    let html = '';
    if (matches.length === 0) {
      html = `<div style="text-align:center;padding:3rem 1rem;color:var(--text-muted);"><div style="font-size:2.2rem;margin-bottom:.5rem">🔍</div>No dishes match <strong>"${escHtml(rawQuery)}"</strong></div>`;
    } else {
      Object.entries(grouped).forEach(([section, items]) => {
        html += `<div class="cat-label">${escHtml(section)}</div>`;
        items.forEach(m => {
          const dotHtml  = m.dotType !== 'na' ? `<div class="item-dot ${dotClass(m.dotType)}"></div>` : '';
          const descHtml = m.desc ? `<div class="item-desc">${highlight(m.desc, q)}</div>` : '';
          const sigClass = m.isSig ? ' sig-card' : '';
          html += `<div class="item${sigClass}"><div class="item-icon" aria-hidden="true">${m.icon}</div>${dotHtml}<div class="item-body"><div class="item-name">${highlight(m.name, q)}</div>${descHtml}</div><div class="item-price">${escHtml(m.price)}</div></div>`;
        });
      });
    }

    searchList.innerHTML = html;
    closeDropdown();
    document.querySelectorAll('.section').forEach(s => { s.hidden = true; s.classList.remove('active'); });
    searchResultsSection.hidden = false;
    searchResultsSection.classList.add('active');
    navBtns.forEach(btn => btn.classList.remove('active'));
    activeSection = 'searchResults';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    requestAnimationFrame(initRevealObserver);
  }

  function openDropdown()  { searchDropdown.hidden = false; searchInput.setAttribute('aria-expanded','true'); }
  function closeDropdown() { searchDropdown.hidden = true;  searchInput.setAttribute('aria-expanded','false'); focusedIndex = -1; }

  function clearSearch() {
    searchInput.value = '';
    searchClear.hidden = true;
    searchCount.hidden = true;
    searchBox.classList.add('idle-pulse');
    closeDropdown();
  }

  function escHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function highlight(text, query) {
    if (!query) return escHtml(text);
    const esc = escHtml(text);
    const q   = query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    return esc.replace(new RegExp(`(${q})`,'gi'),'<mark>$1</mark>');
  }
  function dotClass(type) { return type==='veg'?'dot-veg':type==='nonveg'?'dot-nonveg':'dot-na'; }

  /* ── BACK TO TOP ── */
  function initBackToTop() {
    if (!backToTop) return;
    window.addEventListener('scroll', () => { backToTop.classList.toggle('show', window.scrollY > 480); }, { passive: true });
    backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* ── INIT ── */
  function init() {
    buildIndex();
    showSection('home');
    initBackToTop();
    searchBox.classList.add('idle-pulse');
    window.addEventListener('popstate', () => showSection(location.hash.replace('#','') || 'home'));

    if (!sessionStorage.getItem('il-welcomed')) {
      setTimeout(() => showToast('🌿 Tap a category or search a dish'), 900);
      sessionStorage.setItem('il-welcomed', '1');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
