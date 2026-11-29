/* ============================================================================
   Nova — main entry: navbar, market category meta, market cards
   ============================================================================ */
(function () {
  // ----- Navbar scroll state + mobile menu -----
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');

  const onScroll = () => {
    if (!navbar) return;
    if (window.scrollY > 12) navbar.classList.add('scrolled');
    else navbar.classList.remove('scrolled');
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    navLinks.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => {
        navLinks.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      })
    );
  }

  const heroBalance = {
    label: document.getElementById('heroBalanceLabel'),
    value: document.getElementById('heroBalanceValue'),
    delta: document.getElementById('heroBalanceDelta'),
    footNote: document.getElementById('heroFootNote'),
    footCta: document.getElementById('heroFootCta'),
    rows: Array.from(document.querySelectorAll('#heroWatchlist .watch-row')),
  };

  const signedOutBalance = () => {
    if (!heroBalance.label || !heroBalance.value || !heroBalance.delta) return;
    heroBalance.label.textContent = 'Account balance';
    heroBalance.value.textContent = '—';
    heroBalance.delta.textContent = 'Sign in to view your balance';
    heroBalance.delta.className = 'delta muted';
    if (heroBalance.footNote) heroBalance.footNote.textContent = 'Live market data';
    if (heroBalance.footCta) {
      heroBalance.footCta.textContent = 'View markets →';
      heroBalance.footCta.setAttribute('href', '#markets');
    }
  };

  const renderHeroWatchlist = (tickers = []) => {
    const bySymbol = new Map(tickers.map((t) => [t.symbol, t]));
    heroBalance.rows.forEach((row) => {
      const ticker = bySymbol.get(row.dataset.symbol);
      if (!ticker) return;
      const precision = ticker.assetClass === 'forex' || ticker.price < 1 ? 4 : 2;
      const priceEl = row.querySelector('.watch-px');
      const changeEl = row.querySelector('.watch-chg');
      if (priceEl) priceEl.textContent = NovaFormat.price(ticker.price, precision);
      if (changeEl) {
        changeEl.textContent = NovaFormat.pct(ticker.changePct);
        changeEl.className = 'watch-chg ' + (ticker.changePct >= 0 ? 'up' : 'down');
      }
    });
  };

  const refreshHeroBalance = async () => {
    if (!heroBalance.value) return;
    if (!NovaAPI.getToken()) {
      signedOutBalance();
      return;
    }
    try {
      const { data: { summary = {} } } = await NovaAPI.portfolio();
      const equity = Number(summary.equity);
      const pnl = Number(summary.pnl) || 0;
      const pnlPct = Number(summary.pnl_pct) || 0;
      if (!Number.isFinite(equity)) return;
      const pnlText = `${pnl < 0 ? '-' : '+'}${NovaFormat.price(Math.abs(pnl))}`;
      heroBalance.label.textContent = 'Portfolio equity';
      heroBalance.value.textContent = NovaFormat.price(equity);
      heroBalance.delta.textContent = `Open P&L ${NovaFormat.pct(pnlPct)} · ${pnlText}`;
      heroBalance.delta.className = 'delta' + (pnl >= 0 ? '' : ' down');
      if (heroBalance.footNote) heroBalance.footNote.textContent = 'Portfolio updates live';
      if (heroBalance.footCta) {
        heroBalance.footCta.textContent = 'Open portfolio →';
        heroBalance.footCta.setAttribute('href', '/portfolio');
      }
    } catch (e) {
      if (e.status === 401) {
        NovaAPI.setToken(null);
        signedOutBalance();
      }
    }
  };

  const refreshHeroOverview = async () => {
    try {
      const { data: { tickers = [] } } = await NovaAPI.tickers();
      renderHeroWatchlist(tickers);
    } catch (e) {
      console.warn('hero watchlist failed', e);
    }
    await refreshHeroBalance();
  };
  refreshHeroOverview();
  setInterval(refreshHeroOverview, 8000);

  // ----- Market category cards: live meta + click handler -----
  const labels = {
    crypto:    { name: 'Crypto',   sample: 'BTC',  unit: 'tokens' },
    stock:     { name: 'Stocks',   sample: 'AAPL', unit: 'equities' },
    future:    { name: 'Futures',  sample: 'ES',   unit: 'contracts' },
    forex:     { name: 'Forex',    sample: 'EURUSD', unit: 'pairs' },
    commodity: { name: 'Commodities', sample: 'XAU', unit: 'assets' },
  };

  const refreshMarketMeta = async () => {
    const cards = document.querySelectorAll('.market-card');
    if (!cards.length) return;
    try {
      const { data: { tickers } } = await NovaAPI.tickers();
      const groups = {};
      for (const t of tickers) {
        if (!groups[t.assetClass]) groups[t.assetClass] = [];
        groups[t.assetClass].push(t);
      }
      cards.forEach((card) => {
        const cls = card.dataset.class;
        const group = groups[cls] || [];
        const meta = card.querySelector('[data-cat-meta]');
        if (!group.length || !meta) {
          if (meta) meta.textContent = '—';
          return;
        }
        const gainers = group.filter((t) => t.changePct > 0).length;
        const sample = group.find((t) => t.changePct > 0) || group[0];
        const sign = sample.changePct >= 0 ? '+' : '';
        meta.innerHTML = `<span style="color:var(--text-1)">${group.length} ${labels[cls]?.unit || ''}</span> · <span style="color:${sample.changePct >= 0 ? 'var(--profit)' : 'var(--loss)'}">${sign}${sample.changePct.toFixed(2)}%</span>`;
      });
    } catch (e) {
      console.warn('market meta failed', e);
    }
  };

  // Click on a category card: open the markets page
  document.querySelectorAll('.market-card').forEach((card) => {
    card.addEventListener('click', () => {
      location.href = '/markets';
    });
  });

  refreshMarketMeta();
  setInterval(refreshMarketMeta, 15000);

  // ----- Auth-aware navbar -----
  const updateNavAuth = async () => {
    if (!NovaAPI.getToken()) return;
    try {
      const { data: { user } } = await NovaAPI.me();
      const actions = document.querySelector('.nav-actions');
      if (!actions) return;
      actions.innerHTML = `
        <a href="/dashboard" class="btn btn-ghost">${user.full_name ? user.full_name.split(' ')[0] : 'Dashboard'}</a>
        <button id="navLogout" class="btn btn-secondary btn-sm">Logout</button>
      `;
      document.getElementById('navLogout')?.addEventListener('click', async () => {
        try { await NovaAPI.logout(); } catch (_) {}
        NovaAPI.setToken(null);
        location.reload();
      });
    } catch (e) {
      if (e.status === 401) NovaAPI.setToken(null);
    }
  };
  updateNavAuth();

  // ----- Dynamic site settings (hero, categories, pricing) -----
  const applySettings = async () => {
    let settings;
    try {
      const { data } = await NovaAPI.publicSettings();
      settings = data || null;
    } catch (_) { return; }
    if (!settings) return;

    // Hero copy
    if (settings.hero_headline) {
      const el = document.getElementById('heroHeadline');
      if (el) el.innerHTML = settings.hero_headline;
    }
    if (settings.hero_subtext) {
      const el = document.getElementById('heroSubtext');
      if (el) el.textContent = settings.hero_subtext;
    }

    // Market categories — hide cards not in the list
    const enabled = Array.isArray(settings.market_categories) ? settings.market_categories : null;
    if (enabled) {
      document.querySelectorAll('.market-card').forEach((card) => {
        card.style.display = enabled.includes(card.dataset.class) ? '' : 'none';
      });
    }

  };
  applySettings();

  /* ============================================================
     Investment Plans — landing page
     ============================================================ */
  const planContainer = document.getElementById('landingPlanCards');
  const loadLandingPlans = async () => {
    if (!planContainer) return;
    try {
      const { data: { plans = [] } } = await NovaAPI.investmentPlans();
      if (!Array.isArray(plans)) return;
      if (!plans.length) {
        planContainer.innerHTML = '<div class="text-dim center" style="padding:24px;">No investment plans available.</div>';
        return;
      }
      planContainer.innerHTML = plans.map((p) => {
        const features = Array.isArray(p.features) ? p.features : [];
        const roi = Number(p.daily_roi);
        const days = Number(p.duration_days);
        const min = Number(p.min_amount);
        const hasMax = p.max_amount !== null && p.max_amount !== undefined && p.max_amount !== '';
        const max = hasMax ? Number(p.max_amount) : null;
        const range = `$${Number.isFinite(min) ? min.toLocaleString() : '—'}${hasMax && Number.isFinite(max) ? ' – $' + max.toLocaleString() : '+'}`;
        return `<article class="plan-card">
          <h4 class="plan-name">${escapeHtml(p.name)}</h4>
          <div class="plan-range">${escapeHtml(range)}</div>
          <div class="plan-roi"><span class="roi-pct">${Number.isFinite(roi) ? roi : '—'}%</span><span class="roi-lbl">Daily ROI · ${Number.isFinite(days) ? days : '—'} days</span></div>
          <ul class="plan-features">
            ${features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
          <a href="/register" class="btn btn-secondary btn-block">Get started</a>
        </article>`;
      }).join('');
    } catch (e) {
      console.warn('[landing] failed to load plans:', e.message);
    }
  };
  loadLandingPlans();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') loadLandingPlans();
  });

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
})();
