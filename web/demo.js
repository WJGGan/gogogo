(function () {
  const scenarios = Array.isArray(window.GOGOGO_DEMO_SCENARIOS) ? window.GOGOGO_DEMO_SCENARIOS : [];
  if (!scenarios.length) return;

  const scenarioTabs = document.querySelector('#scenario-tabs');
  const locationBox = document.querySelector('#demo-location');
  const requestBox = document.querySelector('#demo-request');
  const requestBadge = document.querySelector('#demo-request-badge');
  const replayBtn = document.querySelector('#replay-stream-btn');

  const inspectorToggle = document.querySelector('#inspector-toggle');
  const inspectorToggleText = document.querySelector('#inspector-toggle-text');
  const traceDrawerBtn = document.querySelector('#trace-drawer-btn');
  const traceDrawerLabel = document.querySelector('#trace-drawer-label');
  const traceHeadline = document.querySelector('#demo-trace-headline');
  const traceDot = document.querySelector('#demo-trace-dot');
  const keywordsWrap = document.querySelector('#demo-keywords');
  const inspectorPanel = document.querySelector('#inspector-panel');
  const inspectorHideBtn = document.querySelector('#inspector-hide-btn');

  const plannerReasonEl = document.querySelector('#inspector-planner-reason');
  const anglesWrap = document.querySelector('#inspector-angles');
  const groundingSummaryEl = document.querySelector('#inspector-grounding-summary');
  const acceptedCountEl = document.querySelector('#accepted-count');
  const rejectedCountEl = document.querySelector('#rejected-count');
  const acceptedListEl = document.querySelector('#inspector-accepted-list');
  const rejectedListEl = document.querySelector('#inspector-rejected-list');

  const ideasGrid = document.querySelector('#demo-ideas-grid');
  const revisionBanner = document.querySelector('#demo-revision-banner');
  const revisionTitle = document.querySelector('#demo-revision-title');
  const revisionMessage = document.querySelector('#demo-revision-message');
  const supplementalWrap = document.querySelector('#demo-supplemental-wrap');
  const supplementalKeyword = document.querySelector('#demo-supplemental-keyword');
  const supplementalBtn = document.querySelector('#demo-supplemental-btn');
  const resetRevisionBtn = document.querySelector('#demo-reset-revision');
  const randomBtn = document.querySelector('#demo-random-btn');
  const randomStatus = document.querySelector('#demo-random-status');
  const revisionPillsWrap = document.querySelector('#demo-revision-pills');
  const unselectedHint = document.querySelector('#demo-unselected-hint');

  const itinerarySection = document.querySelector('#demo-itinerary');
  const selectedTitleEl = document.querySelector('#demo-selected-title');
  const selectedOverviewEl = document.querySelector('#demo-selected-overview');
  const selectedMetaEl = document.querySelector('#demo-selected-meta');
  const selectedPlacesEl = document.querySelector('#demo-selected-places');
  const selectedStepsEl = document.querySelector('#demo-selected-steps');
  const checklistWrap = document.querySelector('#demo-checklist-wrap');
  const selectedCaveatEl = document.querySelector('#demo-selected-caveat');
  const selectedChecklistEl = document.querySelector('#demo-selected-checklist');
  const selectedSourcesEl = document.querySelector('#demo-selected-sources');
  const mapLinkEl = document.querySelector('#demo-map-link');
  const shareBtn = document.querySelector('#demo-share-btn');

  const params = new URLSearchParams(window.location.search);
  const initialScenario = scenarios.find((s) => s.id === params.get('scenario')) || scenarios[0];

  let activeScenario = initialScenario;
  let activeRevisionKey = null;
  let supplementalExecuted = false;
  let selectedCardId = params.get('card') || null;
  let inspectorOpen = params.get('inspector') === '1';
  let streamTimerIds = [];

  function clearStreamTimers() {
    streamTimerIds.forEach((id) => window.clearTimeout(id));
    streamTimerIds = [];
  }

  function updateDrawerText() {
    const rejectedLen = (activeScenario.funnel.rejectedNotes || []).length;
    traceDrawerLabel.textContent = inspectorOpen
      ? '收起 Agent 决策透视 ▴'
      : `🔍 为什么选这几张？（已拦截 ${rejectedLen} 条噪声）▾`;
    inspectorToggleText.textContent = inspectorOpen ? '透视已开启' : 'Agent 决策透视';
  }

  function setInspectorOpen(open) {
    inspectorOpen = open;
    inspectorPanel.hidden = !open;
    inspectorToggle.classList.toggle('is-active', open);
    inspectorToggle.setAttribute('aria-pressed', String(open));
    traceDrawerBtn.setAttribute('aria-expanded', String(open));
    updateDrawerText();
  }

  inspectorToggle.addEventListener('click', () => {
    setInspectorOpen(!inspectorOpen);
    if (inspectorOpen) inspectorPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  traceDrawerBtn.addEventListener('click', () => setInspectorOpen(!inspectorOpen));
  inspectorHideBtn.addEventListener('click', () => setInspectorOpen(false));

  function getActiveNotes() {
    const base = [...(activeScenario.funnel.acceptedNotes || [])];
    const rev = activeRevisionKey ? activeScenario.revisions?.[activeRevisionKey] : null;
    if (supplementalExecuted && rev?.supplementalNote) {
      base.push(rev.supplementalNote);
    }
    return base;
  }

  function getVisibleCards() {
    const rev = activeRevisionKey ? activeScenario.revisions?.[activeRevisionKey] : null;
    if (!rev) return activeScenario.cards;
    const baseCards = (rev.visibleCardIds || [])
      .map((id) => activeScenario.cards.find((card) => card.id === id))
      .filter(Boolean);
    if (supplementalExecuted && rev.supplementalCard) {
      return [...baseCards, rev.supplementalCard];
    }
    return baseCards;
  }

  function createCoverVisual(card, index, isSelected) {
    const media = document.createElement('div');
    media.className = `card-cover ${card.coverType || 'art-warm'}`;
    if (card.coverType === 'photo' && card.coverUrl) {
      const img = document.createElement('img');
      img.src = card.coverUrl;
      img.alt = card.title;
      img.loading = 'lazy';
      media.append(img);
    } else {
      const art = document.createElement('div');
      art.className = 'card-cover-art';
      const badge = document.createElement('span');
      badge.className = 'cover-art-badge';
      badge.textContent = card.coverBadge || 'CURATED OUTING';
      const caption = document.createElement('strong');
      caption.className = 'cover-art-caption';
      caption.textContent = card.coverCaption || card.vibeTag;
      art.append(badge, caption);
      media.append(art);
    }

    const topOverlay = document.createElement('div');
    topOverlay.className = 'card-cover-badges';
    const type = document.createElement('span');
    type.className = 'cover-pill cover-pill-light';
    type.textContent = `0${index + 1} · ${card.typeLabel}`;
    topOverlay.append(type);

    if (isSelected) {
      const picked = document.createElement('span');
      picked.className = 'cover-pill cover-pill-selected';
      picked.textContent = '✓ 已选';
      topOverlay.append(picked);
    } else if (card.vibeTag) {
      const vibe = document.createElement('span');
      vibe.className = 'cover-pill cover-pill-dark';
      vibe.textContent = card.vibeTag;
      topOverlay.append(vibe);
    }
    media.append(topOverlay);
    return media;
  }

  function renderTabs() {
    scenarioTabs.replaceChildren(...scenarios.map((scenario) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      const isSelected = scenario.id === activeScenario.id;
      btn.className = `scenario-pill-btn${isSelected ? ' is-active' : ''}`;
      btn.setAttribute('aria-selected', String(isSelected));
      const city = document.createElement('strong');
      city.textContent = scenario.cityShort;
      const tag = document.createElement('small');
      tag.textContent = scenario.sceneTag;
      btn.append(city, tag);
      btn.addEventListener('click', () => {
        clearStreamTimers();
        activeScenario = scenario;
        activeRevisionKey = null;
        supplementalExecuted = false;
        selectedCardId = null;
        randomStatus.textContent = '';
        renderAll();
      });
      return btn;
    }));
  }

  function renderTopAndTrace() {
    const rev = activeRevisionKey ? activeScenario.revisions?.[activeRevisionKey] : null;
    const effectiveRequest = rev ? rev.updatedRequest : activeScenario.brief.request;
    const visibleCards = getVisibleCards();

    locationBox.textContent = activeScenario.brief.location;
    requestBox.textContent = `“${effectiveRequest}”`;
    requestBadge.hidden = !rev;
    if (rev) requestBadge.textContent = supplementalExecuted ? '已补搜扩展' : `微调：${rev.pillLabel}`;

    traceDot.classList.remove('is-running');
    traceHeadline.textContent = rev
      ? `复用同城 ${activeScenario.funnel.uniqueCount} 篇笔记${supplementalExecuted ? ' + 1 次补搜' : ''} → 筛出 ${visibleCards.length} 张出行卡`
      : `从 ${activeScenario.funnel.totalHits} 篇笔记（去重 ${activeScenario.funnel.uniqueCount} 篇）筛出 ${visibleCards.length} 张出行卡`;

    const kwList = [...activeScenario.keywordPlan.keywords];
    if (supplementalExecuted && rev?.supplementalKeyword) kwList.push(`补搜：${rev.supplementalKeyword}`);
    keywordsWrap.replaceChildren(...kwList.map((kw) => {
      const pill = document.createElement('span');
      pill.className = 'mini-kw-tag';
      pill.textContent = kw;
      return pill;
    }));

    updateDrawerText();

    // Inspector content
    plannerReasonEl.textContent = activeScenario.keywordPlan.reason;
    anglesWrap.replaceChildren(...activeScenario.keywordPlan.angles.map((angle) => {
      const pill = document.createElement('span');
      pill.className = 'inspector-angle-pill';
      pill.textContent = angle;
      return pill;
    }));
    groundingSummaryEl.textContent = activeScenario.funnel.groundingSummary;

    const accepted = getActiveNotes();
    const rejected = activeScenario.funnel.rejectedNotes || [];
    acceptedCountEl.textContent = String(accepted.length);
    rejectedCountEl.textContent = String(rejected.length);

    acceptedListEl.replaceChildren(...accepted.map((note) => {
      const li = document.createElement('li');
      li.className = 'funnel-item is-accepted';
      const top = document.createElement('div');
      top.className = 'funnel-item-top';
      const badge = document.createElement('span');
      badge.className = 'funnel-tag tag-ok';
      badge.textContent = note.verdict;
      const date = document.createElement('time');
      date.textContent = note.publishDate;
      top.append(badge, date);
      const title = document.createElement('strong');
      title.textContent = note.title;
      const quote = document.createElement('p');
      quote.textContent = `「${note.excerpt}」`;
      li.append(top, title, quote);
      return li;
    }));

    rejectedListEl.replaceChildren(...rejected.map((note) => {
      const li = document.createElement('li');
      li.className = 'funnel-item is-rejected';
      const top = document.createElement('div');
      top.className = 'funnel-item-top';
      const badge = document.createElement('span');
      badge.className = 'funnel-tag tag-reject';
      badge.textContent = note.reason;
      top.append(badge);
      const title = document.createElement('strong');
      title.textContent = note.title;
      const detail = document.createElement('p');
      detail.textContent = note.detail;
      li.append(top, title, detail);
      return li;
    }));
  }

  function selectCard(cardId, shouldScroll = true) {
    selectedCardId = cardId;
    renderCards();
    renderItinerary();
    if (shouldScroll && cardId) {
      window.setTimeout(() => {
        itinerarySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  function renderCards() {
    const visibleCards = getVisibleCards();
    if (selectedCardId && !visibleCards.some((c) => c.id === selectedCardId)) {
      selectedCardId = null;
    }

    const rev = activeRevisionKey ? activeScenario.revisions?.[activeRevisionKey] : null;
    if (rev) {
      revisionBanner.hidden = false;
      revisionTitle.textContent = supplementalExecuted
        ? `✓ 补搜完成：已用「${rev.supplementalKeyword}」救回 1 张新方向卡`
        : rev.title;
      revisionMessage.textContent = supplementalExecuted
        ? '新检索到的正文已合并进当前同城证据池，新方向卡已加入下方卡组。'
        : rev.message;
      if (rev.supplementalKeyword && !supplementalExecuted) {
        supplementalWrap.hidden = false;
        supplementalKeyword.textContent = rev.supplementalKeyword;
        supplementalBtn.hidden = !rev.supplementalCard;
        supplementalBtn.disabled = false;
        supplementalBtn.textContent = '🔍 用该词补搜新卡 (+1)';
      } else {
        supplementalWrap.hidden = true;
      }
    } else {
      revisionBanner.hidden = true;
    }

    ideasGrid.dataset.count = String(visibleCards.length);
    ideasGrid.replaceChildren(...visibleCards.map((card, index) => {
      const article = document.createElement('article');
      const isSelected = card.id === selectedCardId;
      article.className = `outing-card${isSelected ? ' selected' : ''}`;
      article.dataset.cardId = card.id;

      const cover = createCoverVisual(card, index, isSelected);

      const body = document.createElement('div');
      body.className = 'outing-card-body';

      const title = document.createElement('h3');
      title.textContent = card.title;

      const hook = document.createElement('p');
      hook.className = 'outing-hook';
      hook.textContent = card.hook;

      const fitBox = document.createElement('div');
      fitBox.className = 'outing-fit-box';
      const fitLabel = document.createElement('b');
      fitLabel.textContent = '适合你';
      const fitText = document.createElement('span');
      fitText.textContent = card.whyThis;
      fitBox.append(fitLabel, fitText);

      const footer = document.createElement('div');
      footer.className = 'outing-card-foot';
      const meta = document.createElement('span');
      meta.className = 'outing-meta-text';
      meta.textContent = `${card.duration} · 笔记 ${card.sourceIds.length} 篇`;
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'outing-pick-btn';
      actionBtn.textContent = isSelected ? '正在查看行程 ↓' : '选这张卡 →';
      actionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectCard(card.id, true);
      });
      footer.append(meta, actionBtn);

      body.append(title, hook, fitBox, footer);
      article.append(cover, body);
      article.addEventListener('click', () => selectCard(card.id, true));
      return article;
    }));

    const revEntries = Object.entries(activeScenario.revisions || {});
    revisionPillsWrap.replaceChildren(...revEntries.map(([key, item]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `feedback-pill${activeRevisionKey === key ? ' is-active' : ''}`;
      btn.textContent = item.pillLabel;
      btn.addEventListener('click', () => {
        activeRevisionKey = activeRevisionKey === key ? null : key;
        supplementalExecuted = false;
        randomStatus.textContent = '';
        renderTopAndTrace();
        renderCards();
        renderItinerary();
      });
      return btn;
    }));
  }

  function renderItinerary() {
    const visibleCards = getVisibleCards();
    const card = visibleCards.find((c) => c.id === selectedCardId);
    if (!card) {
      itinerarySection.hidden = true;
      unselectedHint.hidden = false;
      return;
    }
    unselectedHint.hidden = true;
    itinerarySection.hidden = false;

    selectedTitleEl.textContent = card.title;
    selectedOverviewEl.textContent = card.plan.overview;
    selectedPlacesEl.textContent = card.placeTeaser || card.decisionAnchor;

    selectedMetaEl.replaceChildren();
    [card.typeLabel, card.duration, card.vibeTag].filter(Boolean).forEach((text) => {
      const tag = document.createElement('span');
      tag.className = 'detail-meta-pill';
      tag.textContent = text;
      selectedMetaEl.append(tag);
    });

    selectedStepsEl.replaceChildren(...card.plan.steps.map((step, i) => {
      const li = document.createElement('li');
      li.className = 'demo-step-item';

      const indexBadge = document.createElement('span');
      indexBadge.className = 'demo-step-num';
      indexBadge.textContent = `0${i + 1}`;

      const content = document.createElement('div');
      content.className = 'demo-step-content';

      const head = document.createElement('div');
      head.className = 'demo-step-head';
      const place = document.createElement('strong');
      place.textContent = step.place;
      const timing = document.createElement('span');
      timing.className = 'demo-step-timing';
      timing.textContent = step.timing;
      head.append(place, timing);

      const action = document.createElement('p');
      action.className = 'demo-step-action';
      action.textContent = step.action;

      const quoteBox = document.createElement('blockquote');
      quoteBox.className = 'demo-step-quote';
      const quoteLabel = document.createElement('span');
      quoteLabel.textContent = '原文核验：';
      quoteBox.append(quoteLabel, document.createTextNode(`「${step.excerpt}」`));

      content.append(head, action, quoteBox);
      li.append(indexBadge, content);
      return li;
    }));

    selectedCaveatEl.textContent = card.caveat ? `⚠️ ${card.caveat}` : '';
    const checks = card.plan.checklist || [];
    checklistWrap.hidden = !checks.length && !card.caveat;
    selectedChecklistEl.replaceChildren(...checks.map((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    }));

    const noteMap = new Map(getActiveNotes().map((n) => [n.id, n]));
    selectedSourcesEl.replaceChildren(...card.sourceIds.map((id, idx) => {
      const note = noteMap.get(id);
      if (!note) return null;
      const box = document.createElement('div');
      box.className = 'demo-source-card';
      const top = document.createElement('div');
      top.className = 'demo-source-top';
      const badge = document.createElement('strong');
      badge.textContent = `笔记 0${idx + 1} · ${note.title}`;
      const xhsSearchLink = document.createElement('a');
      xhsSearchLink.className = 'source-verify-link';
      xhsSearchLink.href = `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(note.searchQuery || card.decisionAnchor)}`;
      xhsSearchLink.target = '_blank';
      xhsSearchLink.rel = 'noopener noreferrer';
      xhsSearchLink.textContent = '去小红书搜实况 ↗';
      top.append(badge, xhsSearchLink);
      const body = document.createElement('p');
      body.textContent = `${note.publishDate} · 「${note.excerpt}」`;
      box.append(top, body);
      return box;
    }).filter(Boolean));

    mapLinkEl.href = `https://uri.amap.com/search?keyword=${encodeURIComponent(card.decisionAnchor)}`;
  }

  supplementalBtn.addEventListener('click', () => {
    const rev = activeRevisionKey ? activeScenario.revisions?.[activeRevisionKey] : null;
    if (!rev?.supplementalCard) return;
    supplementalBtn.disabled = true;
    supplementalBtn.textContent = '正在检索并读取新正文…';
    window.setTimeout(() => {
      supplementalExecuted = true;
      selectedCardId = rev.supplementalCard.id;
      renderTopAndTrace();
      renderCards();
      renderItinerary();
    }, 520);
  });

  resetRevisionBtn.addEventListener('click', () => {
    activeRevisionKey = null;
    supplementalExecuted = false;
    randomStatus.textContent = '';
    renderTopAndTrace();
    renderCards();
    renderItinerary();
  });

  randomBtn.addEventListener('click', () => {
    const visibleCards = getVisibleCards();
    if (!visibleCards.length) return;
    const cardEls = [...ideasGrid.querySelectorAll('.outing-card')];
    const targetIndex = Math.floor(Math.random() * visibleCards.length);
    let step = 0;
    const totalTicks = Math.max(5, visibleCards.length * 3) + targetIndex;
    randomBtn.disabled = true;
    randomStatus.textContent = '抽签中…';

    const tick = () => {
      const activeIdx = step % cardEls.length;
      cardEls.forEach((el, idx) => el.classList.toggle('is-roulette', idx === activeIdx));
      if (step < totalTicks) {
        step += 1;
        window.setTimeout(tick, 80 + step * 12);
      } else {
        cardEls.forEach((el) => el.classList.remove('is-roulette'));
        const picked = visibleCards[targetIndex];
        randomBtn.disabled = false;
        randomStatus.textContent = `抽中「${picked.title.split(' · ')[0]}」！`;
        selectCard(picked.id, true);
      }
    };
    tick();
  });

  shareBtn.addEventListener('click', async () => {
    const visibleCards = getVisibleCards();
    const card = visibleCards.find((c) => c.id === selectedCardId) || visibleCards[0];
    if (!card) return;
    const lines = [
      `【今天出去走走 · 出门提案】`,
      `📍 ${card.title}（${card.duration} · ${card.vibeTag || card.typeLabel}）`,
      `✨ ${card.hook}`,
      ...card.plan.steps.map((s, idx) => `${idx + 1}. ${s.place}：${s.action}`),
      `⚠️ 留意：${card.caveat}`,
    ].join('\n');

    let copied = false;
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(lines); copied = true; } catch { }
    }
    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = lines;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      try { copied = document.execCommand('copy'); } catch { copied = false; }
      ta.remove();
    }
    shareBtn.textContent = copied ? '✓ 已复制提案，发微信拍板吧' : '复制受限，可截图分享';
    window.setTimeout(() => { shareBtn.textContent = '📋 复制出门提案'; }, 2600);
  });

  replayBtn.addEventListener('click', () => {
    clearStreamTimers();
    replayBtn.disabled = true;
    selectedCardId = null;
    renderItinerary();
    traceDot.classList.add('is-running');
    ideasGrid.classList.add('is-streaming');
    traceHeadline.textContent = `01/03 正在拆解「${activeScenario.brief.location}」双视角检索词…`;

    streamTimerIds.push(window.setTimeout(() => {
      traceHeadline.textContent = `02/03 命中 ${activeScenario.funnel.totalHits} 篇笔记，正在精读 6 篇正文过滤噪声…`;
    }, 550));

    streamTimerIds.push(window.setTimeout(() => {
      ideasGrid.classList.remove('is-streaming');
      replayBtn.disabled = false;
      renderTopAndTrace();
      renderCards();
    }, 1150));
  });

  function renderAll() {
    renderTabs();
    renderTopAndTrace();
    renderCards();
    renderItinerary();
  }

  setInspectorOpen(inspectorOpen);
  renderAll();
})();
