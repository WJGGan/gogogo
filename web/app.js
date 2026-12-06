import { createDiscoveryAgent, DISCOVERY_STAGES } from './agent-adapter.js?v=20261129-2';
import { revisionContext, resultSummary as formatResultSummary, revisionFeedback as formatRevisionFeedback } from './revision-view.js?v=20261129-2';

const agent = createDiscoveryAgent();
const form = document.querySelector('#brief-form');
const locationInput = document.querySelector('#location');
const requestInput = document.querySelector('#request');
const requestCount = document.querySelector('#request-count');
const searchButton = document.querySelector('#search-button');
const apiState = document.querySelector('#api-state');
const apiStateTitle = document.querySelector('#api-state-title');
const apiStateDescription = document.querySelector('#api-state-description');
const analysisSection = document.querySelector('#analysis');
const analysisTitle = document.querySelector('#analysis-title');
const analysisState = document.querySelector('#analysis-state');
const analysisSummary = document.querySelector('#analysis-input-summary');
const analysisCollapsible = document.querySelector('#analysis-collapsible-body');
const liveTraceToggle = document.querySelector('#live-trace-toggle');
const analysisMessage = document.querySelector('#analysis-message');
const analysisProgressBar = document.querySelector('#analysis-progress-bar');
const analysisUpdates = document.querySelector('#analysis-updates');
const analysisSteps = [...document.querySelectorAll('[data-analysis-step]')];
const keywordList = document.querySelector('#keyword-list');
const retrievalSummary = document.querySelector('#retrieval-summary');
const retrievalTotalCount = document.querySelector('#retrieval-total-count');
const retrievalUniqueCount = document.querySelector('#retrieval-unique-count');
const retrievalQueries = document.querySelector('#retrieval-queries');
const ideasSection = document.querySelector('#ideas');
const ideasGrid = document.querySelector('#ideas-grid');
const resultCount = document.querySelector('#result-count');
const resultSummary = document.querySelector('#result-summary');
const directionLegend = document.querySelector('#direction-legend');
const liveDecisionToolbar = document.querySelector('#live-decision-toolbar');
const liveRandomButton = document.querySelector('#live-random-button');
const liveRandomStatus = document.querySelector('#live-random-status');
const liveUnselectedHint = document.querySelector('#live-unselected-hint');
const itinerarySection = document.querySelector('#itinerary');
const selectedDirectionTitle = document.querySelector('#selected-direction-title');
const selectedDirectionAction = document.querySelector('#selected-direction-action');
const selectedDirectionSummary = document.querySelector('#selected-direction-summary');
const selectedDirectionPlanStatus = document.querySelector('#selected-direction-plan-status');
const selectedDirectionPlan = document.querySelector('#selected-direction-plan');
const selectedDirectionPlacesWrap = document.querySelector('#selected-direction-places-wrap');
const selectedDirectionPlaces = document.querySelector('#selected-direction-places');
const selectedDirectionCaveat = document.querySelector('#selected-direction-caveat');
const selectedDirectionSources = document.querySelector('#selected-direction-sources');
const liveMapLink = document.querySelector('#live-map-link');
const liveShareButton = document.querySelector('#live-share-button');
const noteOpenHint = document.querySelector('#note-open-hint');
const revisionSection = document.querySelector('#revision');
const revisionForm = document.querySelector('#revision-form');
const revisionLocation = document.querySelector('#revision-location');
const revisionRequest = document.querySelector('#revision-request');
const revisionButton = document.querySelector('#revision-button');
const revisionStatus = document.querySelector('#revision-status');
const revisionHint = document.querySelector('#revision-hint');
const revisionTitle = document.querySelector('#revision-title');
const revisionStage = document.querySelector('#revision-stage');
const revisionIntro = document.querySelector('#revision-intro');
const revisionVersion = document.querySelector('#revision-version');
const revisionFeedback = document.querySelector('#revision-feedback');
const revisionFeedbackTitle = document.querySelector('#revision-feedback-title');

const stageCopy = {
  keywords: '正在生成检索关键词',
  retrieve: '正在搜索小红书',
  results: '正在筛噪并生成出行卡',
};
const cachedMode = new URLSearchParams(window.location.search).get('cached') === '1';
const mockMode = new URLSearchParams(window.location.search).get('mock') === '1';
let apiReady = false;
let traceDetailsOpen = false;
searchButton.disabled = true;

function showApiState(ready, title, description) {
  apiReady = ready;
  apiState.classList.toggle('is-ready', ready);
  apiStateTitle.textContent = title;
  apiStateDescription.textContent = description;
  searchButton.disabled = !ready;
}

async function checkApiState() {
  if (cachedMode || mockMode) {
    showApiState(true, '演示流已就绪', '输入任意地点即可体验出行卡生成流程。');
    return;
  }
  const token = sessionStorage.getItem('gogogo-trial-token');
  const mode = sessionStorage.getItem('gogogo-api-mode');
  if (!token || !mode) {
    showApiState(false, '尚未配置实时 API', '请先设置邀请码或自带 API，或点右侧「免配置 Demo」直接体验。');
    return;
  }
  const headers = { Authorization: `Bearer ${token}` };
  if (mode === 'own') {
    const apiKey = sessionStorage.getItem('gogogo-own-api-key');
    const apiUrl = sessionStorage.getItem('gogogo-own-api-url');
    const model = sessionStorage.getItem('gogogo-own-model');
    if (!apiKey || !apiUrl || !model) {
      showApiState(false, 'API 配置不完整', '请填写接口 URL、模型 ID 和 API Key。');
      return;
    }
    Object.assign(headers, { 'X-Model-Api-Key': apiKey, 'X-Model-Api-Url': apiUrl, 'X-Model-Name': model });
  }
  try {
    const response = await fetch('/api/auth/status', { headers });
    const payload = await response.json();
    if (!response.ok || !payload.data?.configured) {
      showApiState(false, 'API 尚未就绪', '请检查配置或重新设置。');
      return;
    }
    showApiState(true, mode === 'own' ? '已配置自带 API' : '邀请码模式已就绪',
      mode === 'own' ? `模型：${sessionStorage.getItem('gogogo-own-model')}` : '将使用本站配置的模型服务。');
  } catch {
    showApiState(false, '本地服务未启动', '若只想预览完整交互与四城出行卡，请点击右侧「免配置 Demo」。');
  }
}
checkApiState();
if (cachedMode) {
  const notice = document.createElement('p');
  notice.className = 'cache-notice';
  notice.textContent = '缓存试跑：使用已保存的上海静安笔记。请保持地点为静安，想法可以自由修改；不会重新搜索小红书。';
  form.prepend(notice);
}

let activeRun;
let currentRunId;
let currentBrief;
let currentCards = [];
let currentSelectedCard = null;
let currentSelectedSteps = [];
let currentStage = 'cards';
let currentCardId;
let selectionSerial = 0;
let revisionCount = 0;

liveTraceToggle?.addEventListener('click', () => {
  traceDetailsOpen = !traceDetailsOpen;
  analysisCollapsible.hidden = !traceDetailsOpen;
  liveTraceToggle.textContent = traceDetailsOpen ? '收起检索明细 ▴' : '查看检索明细 ▾';
});

function renderRevisionContext() {
  const view = revisionContext(currentStage, revisionCount);
  revisionTitle.textContent = view.title;
  revisionStage.textContent = view.stage;
  revisionIntro.textContent = view.intro;
  revisionHint.textContent = view.hint;
  revisionButton.textContent = view.button;
  revisionVersion.textContent = view.version;
}

function showRevisionFeedback(title, message, state = '') {
  revisionFeedback.hidden = false;
  revisionFeedback.classList.toggle('is-pending', state === 'pending');
  revisionFeedback.classList.toggle('is-error', state === 'error');
  revisionFeedbackTitle.textContent = title;
  revisionStatus.textContent = message;
}

function updateCount() {
  requestCount.textContent = String(requestInput.value.length);
}

function appendPrompt(text) {
  requestInput.value = `${text}。`;
  requestInput.focus();
  updateCount();
}

function setBusy(isBusy) {
  form.setAttribute('aria-busy', String(isBusy));
  searchButton.disabled = isBusy || !apiReady;
  searchButton.textContent = isBusy ? '正在生成…' : '生成出行卡';
}

function resetDiscoveryView() {
  analysisSection.classList.remove('has-error', 'is-compact');
  analysisCollapsible.hidden = false;
  if (liveTraceToggle) liveTraceToggle.hidden = true;
  traceDetailsOpen = false;
  ideasSection.hidden = true;
  ideasSection.classList.remove('is-revealed');
  itinerarySection.hidden = true;
  if (liveUnselectedHint) liveUnselectedHint.hidden = false;
  ideasGrid.replaceChildren();
  selectedDirectionPlaces.replaceChildren();
  selectedDirectionSources.replaceChildren();
  selectedDirectionPlan.replaceChildren();
  currentRunId = undefined;
  currentCardId = undefined;
  currentBrief = undefined;
  currentCards = [];
  currentSelectedCard = null;
  currentSelectedSteps = [];
  currentStage = 'cards';
  revisionCount = 0;
  if (liveRandomStatus) liveRandomStatus.textContent = '';
  revisionSection.hidden = true;
  revisionFeedback.hidden = true;
  selectionSerial += 1;
  selectedDirectionPlacesWrap.hidden = true;
  selectedDirectionCaveat.hidden = true;
  keywordList.replaceChildren();
  keywordList.hidden = true;
  retrievalSummary.hidden = true;
  retrievalQueries.replaceChildren();
  directionLegend.hidden = true;
  directionLegend.replaceChildren();
  resultCount.textContent = '0';
  analysisProgressBar.style.width = '0%';
  analysisUpdates.replaceChildren();
  analysisSteps.forEach((step) => step.classList.remove('is-active', 'is-complete'));
}

function startStage(stage, message) {
  const index = DISCOVERY_STAGES.indexOf(stage);
  analysisTitle.textContent = stageCopy[stage];
  analysisState.textContent = `分析中 · ${index + 1}/${DISCOVERY_STAGES.length}`;
  analysisMessage.textContent = message;
  analysisProgressBar.style.width = `${[8, 20, 52][index]}%`;
  analysisSteps.forEach((step, stepIndex) => {
    step.classList.toggle('is-active', stepIndex === index);
    step.classList.toggle('is-complete', stepIndex < index);
  });
}

function completeStage(stage) {
  const index = DISCOVERY_STAGES.indexOf(stage);
  const step = analysisSteps[index];
  step?.classList.remove('is-active');
  step?.classList.add('is-complete');
  analysisProgressBar.style.width = `${[20, 50, 100][index]}%`;
}

function showProgress(progress, updates) {
  analysisMessage.textContent = progress.message;
  analysisProgressBar.style.width = `${Math.max(0, Math.min(100, progress.percent || 0))}%`;
  analysisUpdates.replaceChildren(...updates.slice(-3, -1).reverse().map((update) => {
    const item = document.createElement('li');
    item.textContent = update.message;
    return item;
  }));
}

function showKeywords(keywordPlan) {
  keywordList.replaceChildren(...keywordPlan.keywords.map((keyword) => {
    const chip = document.createElement('span');
    chip.className = 'keyword-chip';
    const label = document.createElement('small');
    label.textContent = '检索词';
    const value = document.createElement('strong');
    value.textContent = keyword;
    chip.append(label, value);
    return chip;
  }));
  keywordList.hidden = false;
}

function showRetrievalSummary(searchResult) {
  const searches = searchResult.searches || [];
  const successful = searches.filter((item) => item.success);
  const totalHits = successful.reduce((sum, item) => sum + (item.count || 0), 0);
  retrievalTotalCount.textContent = String(totalHits);
  retrievalUniqueCount.textContent = `去重后 ${searchResult.count || 0} 条笔记`;
  retrievalQueries.replaceChildren(...searches.map((item) => {
    const row = document.createElement('div');
    row.className = `retrieval-query${item.success ? '' : ' is-failed'}`;
    const keyword = document.createElement('span');
    keyword.textContent = item.keyword;
    const count = document.createElement('strong');
    count.textContent = item.success ? `${item.count} 条` : '搜索失败';
    row.append(keyword, count);
    return row;
  }));
  retrievalSummary.hidden = false;
}

function noteUrl(source) {
  try {
    const url = new URL(source?.url);
    if (url.protocol !== 'https:' || !['www.xiaohongshu.com', 'xiaohongshu.com', 'xhslink.com', 'xhslink.cn'].includes(url.hostname)) return '';
    return url.href;
  } catch { return ''; }
}

function safeCoverUrl(card) {
  const raw = (card.sources || []).map((s) => s?.coverUrl).find(Boolean);
  if (!raw) return '';
  if (raw.startsWith('./assets/')) return raw;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    return '';
  } catch { return ''; }
}

function wechatNoteUrl(webUrl) {
  const url = new URL(webUrl);
  if (url.hostname === 'www.xiaohongshu.com' || url.hostname === 'xiaohongshu.com') {
    url.searchParams.set('xhsshare', 'WeixinSession');
  }
  return url.href;
}

async function copyText(text, button, defaultLabel, successLabel = '已复制') {
  try {
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); copied = true; } catch { }
    }
    if (!copied) {
      const field = document.createElement('textarea');
      field.value = text;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.append(field);
      field.select();
      copied = document.execCommand('copy');
      field.remove();
      if (!copied) throw new Error('copy failed');
    }
    button.textContent = successLabel;
  } catch {
    button.textContent = '复制失败，请手动复制';
  }
  window.setTimeout(() => { button.textContent = defaultLabel; }, 2600);
}

function createNoteLink(source, index) {
  const url = noteUrl(source);
  if (!url) return null;
  const isWechat = /MicroMessenger/i.test(navigator.userAgent);
  const row = document.createElement('div');
  row.className = 'source-link-row';
  const link = document.createElement('a');
  link.textContent = `笔记 ${index + 1} · ${source.title || '查看原文'} ↗`;
  link.href = isWechat ? wechatNoteUrl(url) : url;
  link.target = isWechat ? '_self' : '_blank';
  if (!isWechat) link.rel = 'noopener noreferrer';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'copy-note-link';
  copy.textContent = '复制链接';
  copy.addEventListener('click', () => copyText(url, copy, '复制链接'));
  row.append(link, copy);
  return row;
}

async function showSelectedDirection(card, selectedArticle) {
  const selection = ++selectionSerial;
  currentStage = 'detail';
  currentCardId = card.id;
  currentSelectedCard = card;
  currentSelectedSteps = [];
  if (liveUnselectedHint) liveUnselectedHint.hidden = true;
  renderRevisionContext();
  revisionFeedback.hidden = true;

  ideasGrid.querySelectorAll('.outing-card').forEach((article) => {
    const active = article === selectedArticle;
    article.classList.toggle('selected', active);
    const button = article.querySelector('.outing-pick-btn');
    if (button) button.textContent = active ? '正在查看行程 ↓' : '选这张卡 →';
  });

  selectedDirectionTitle.textContent = card.title || card.decisionAnchor || '已选方向';
  selectedDirectionAction.textContent = card.action || card.hook || '';
  selectedDirectionSummary.textContent = card.details?.summary || card.evidenceSummary || '';
  selectedDirectionSummary.hidden = !selectedDirectionSummary.textContent;
  selectedDirectionPlan.replaceChildren();
  selectedDirectionPlanStatus.textContent = '正在依据已保存的笔记正文核验步骤…';
  selectedDirectionPlaces.replaceChildren();
  const places = card.details?.notablePlaces || [];
  selectedDirectionPlacesWrap.hidden = places.length === 0;
  places.forEach((place) => {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = place.name;
    item.append(name);
    if (place.excerpt) item.append(document.createTextNode(` — ${place.excerpt}`));
    selectedDirectionPlaces.append(item);
  });
  const caveatText = card.caveat || (card.evidenceLevel === 'detail'
    ? '综合参考笔记正文与评论整理；具体营业状态请出发前确认。'
    : '当前仅依据标题整理，具体体验请参考原帖核实。');
  selectedDirectionCaveat.hidden = !caveatText;
  selectedDirectionCaveat.textContent = `⚠️ ${caveatText}`;
  selectedDirectionSources.replaceChildren(...(card.sources || []).map(createNoteLink).filter(Boolean));
  if (liveMapLink) {
    const mapQuery = [currentBrief?.location, card.decisionAnchor || card.title].filter(Boolean).join(' ');
    liveMapLink.href = `https://uri.amap.com/search?keyword=${encodeURIComponent(mapQuery)}`;
  }
  itinerarySection.hidden = false;
  window.setTimeout(() => itinerarySection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 70);
  if (!currentRunId || typeof agent.planDirection !== 'function') {
    selectedDirectionPlanStatus.textContent = '当前仅展示已整理的笔记摘要。';
    return;
  }
  try {
    const plan = await agent.planDirection(currentRunId, card.id);
    if (selection !== selectionSerial) return;
    currentSelectedSteps = plan.steps || [];
    selectedDirectionPlanStatus.textContent = plan.limitation
      || `已核对 ${plan.notesRead} 篇正文，提取出 ${plan.steps.length} 条有原文依据的行动。`;
    selectedDirectionPlan.replaceChildren(...plan.steps.map((step) => {
      const item = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = `${step.place} · ${step.action}`;
      const evidence = document.createElement('p');
      evidence.textContent = `原文依据：「${step.excerpt}」（${step.sourceTitle}）`;
      item.append(heading, evidence);
      return item;
    }));
  } catch (error) {
    if (selection === selectionSerial) selectedDirectionPlanStatus.textContent = `暂未完成细化：${error.message}`;
  }
}

function createArtFallback(card, index) {
  const artStyles = ['art-warm', 'art-courtyard', 'art-forest'];
  const artWrap = document.createElement('div');
  artWrap.className = 'card-cover-art';
  const badge = document.createElement('span');
  badge.className = 'cover-art-badge';
  badge.textContent = card.decisionType === 'route' ? 'CITY WALK ROUTE' : 'CURATED SPOT';
  const caption = document.createElement('strong');
  caption.className = 'cover-art-caption';
  caption.textContent = card.angle || card.decisionAnchor || card.title;
  artWrap.append(badge, caption);
  return { styleClass: artStyles[index % artStyles.length], element: artWrap };
}

function createIdeaCard(card, index) {
  const article = document.createElement('article');
  article.className = 'outing-card';
  article.style.setProperty('--reveal-delay', `${index * 95}ms`);
  article.dataset.cardId = card.id;

  const fallback = createArtFallback(card, index);
  const coverWrap = document.createElement('div');
  const coverHref = safeCoverUrl(card);
  coverWrap.className = `card-cover ${coverHref ? 'photo' : fallback.styleClass}`;

  if (coverHref) {
    const img = document.createElement('img');
    img.src = coverHref;
    img.alt = card.title || '出游方向封面';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      img.remove();
      coverWrap.className = `card-cover ${fallback.styleClass}`;
      coverWrap.prepend(fallback.element);
    });
    coverWrap.append(img);
  } else {
    coverWrap.append(fallback.element);
  }

  const badges = document.createElement('div');
  badges.className = 'card-cover-badges';
  const typePill = document.createElement('span');
  typePill.className = 'cover-pill cover-pill-light';
  const typeText = card.decisionType === 'route' ? '路线漫游' : '单点深待';
  typePill.textContent = `0${index + 1} · ${typeText}`;
  badges.append(typePill);
  if (card.angle) {
    const anglePill = document.createElement('span');
    anglePill.className = 'cover-pill cover-pill-dark';
    anglePill.textContent = card.angle;
    badges.append(anglePill);
  }
  coverWrap.append(badges);

  const body = document.createElement('div');
  body.className = 'outing-card-body';

  const title = document.createElement('h3');
  title.textContent = card.title || '未命名方向';

  const hook = document.createElement('p');
  hook.className = 'outing-hook';
  hook.textContent = card.hook || card.action || '';

  const fitBox = document.createElement('div');
  fitBox.className = 'outing-fit-box';
  const fitLabel = document.createElement('b');
  fitLabel.textContent = '适合你';
  const fitText = document.createElement('span');
  fitText.textContent = card.whyThis || '基于本轮相关笔记筛选整理';
  fitBox.append(fitLabel, fitText);

  const foot = document.createElement('div');
  foot.className = 'outing-card-foot';
  const meta = document.createElement('span');
  meta.className = 'outing-meta-text';
  const durPrefix = card.duration ? `${card.duration} · ` : '';
  meta.textContent = `${durPrefix}笔记 ${card.sources?.length || 0} 篇`;
  const selectButton = document.createElement('button');
  selectButton.type = 'button';
  selectButton.className = 'outing-pick-btn';
  selectButton.textContent = '选这张卡 →';
  selectButton.addEventListener('click', (e) => {
    e.stopPropagation();
    showSelectedDirection(card, article);
  });
  foot.append(meta, selectButton);

  body.append(title, hook, fitBox, foot);
  article.append(coverWrap, body);
  article.addEventListener('click', () => showSelectedDirection(card, article));
  return article;
}

function showDiscoveryResults(keywordPlan, searchResult, cards = [], quality = {}, runId, isRevision = false) {
  currentRunId = runId;
  currentBrief = keywordPlan.brief;
  currentCards = cards;
  currentStage = 'cards';
  currentCardId = undefined;
  revisionLocation.value = currentBrief?.location || '';
  revisionRequest.value = currentBrief?.request || '';
  renderRevisionContext();
  revisionFeedback.hidden = true;
  revisionSection.hidden = false;
  itinerarySection.hidden = true;
  if (liveUnselectedHint) liveUnselectedHint.hidden = cards.length === 0;
  if (liveDecisionToolbar) liveDecisionToolbar.hidden = cards.length === 0;
  if (liveRandomStatus) liveRandomStatus.textContent = '';

  if (isRevision) {
    analysisSummary.textContent = `当前需求：${currentBrief?.location || ''} · ${currentBrief?.request || ''}`;
    showKeywords({ keywords: searchResult.keywords || [] });
  }
  showRetrievalSummary(searchResult);

  // Auto-collapse heavy intermediate progress so cards take center stage
  analysisSection.classList.add('is-compact');
  analysisCollapsible.hidden = true;
  traceDetailsOpen = false;
  if (liveTraceToggle) {
    liveTraceToggle.hidden = false;
    liveTraceToggle.textContent = '查看检索明细 ▾';
  }

  ideasGrid.dataset.count = String(cards.length);
  if (cards.length) {
    ideasGrid.replaceChildren(...cards.map(createIdeaCard));
  } else {
    const empty = document.createElement('div');
    empty.className = 'results-empty';
    empty.textContent = '现有笔记不足以组成可靠的出游方向，可以修改地点或想法后重试。';
    ideasGrid.replaceChildren(empty);
  }
  resultCount.textContent = String(cards.length);
  resultSummary.textContent = formatResultSummary(searchResult, cards, quality, isRevision);
  directionLegend.hidden = true;
  noteOpenHint.hidden = !/MicroMessenger/i.test(navigator.userAgent);
  analysisTitle.textContent = isRevision ? '已按新要求重算出游卡' : `已从 ${searchResult.count || 0} 篇去重笔记筛出 ${cards.length} 张出行卡`;
  analysisState.textContent = `已完成 · ${cards.length} 张卡`;
  analysisProgressBar.style.width = '100%';
  analysisSteps.forEach((step) => {
    step.classList.remove('is-active');
    step.classList.add('is-complete');
  });
  ideasSection.hidden = false;
  requestAnimationFrame(() => ideasSection.classList.add('is-revealed'));
  window.setTimeout(() => ideasSection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 180);
}

liveRandomButton?.addEventListener('click', () => {
  if (!currentCards.length) return;
  const articles = [...ideasGrid.querySelectorAll('.outing-card')];
  const target = Math.floor(Math.random() * currentCards.length);
  let step = 0;
  const total = Math.max(5, articles.length * 3) + target;
  liveRandomButton.disabled = true;
  if (liveRandomStatus) liveRandomStatus.textContent = '抽签中…';
  const tick = () => {
    const idx = step % articles.length;
    articles.forEach((el, i) => el.classList.toggle('is-roulette', i === idx));
    if (step < total) {
      step += 1;
      window.setTimeout(tick, 80 + step * 12);
    } else {
      articles.forEach((el) => el.classList.remove('is-roulette'));
      liveRandomButton.disabled = false;
      const chosen = currentCards[target];
      if (liveRandomStatus) liveRandomStatus.textContent = `抽中「${chosen.title}」！`;
      showSelectedDirection(chosen, articles[target]);
    }
  };
  tick();
});

function buildNonConflictingRequest(rawBase, mode, delta) {
  // Remove any previously injected quick-adjustment clause first
  let cleaned = String(rawBase || '').replace(/；?调整重点：[^。；]+[。；]?/g, '').trim();
  if (mode === 'indoor') {
    cleaned = cleaned.replace(/去?户外|露天|晒晒?太阳|草坪|江边走走|河边吹风|公园散步/g, '找个舒服地方待着');
  } else if (mode === 'less_walk') {
    cleaned = cleaned.replace(/走一大圈|暴走|长距离散步|多逛几条街/g, '轻松转转');
  }
  cleaned = cleaned.replace(/[。；，,]+$/, '').trim();
  return cleaned ? `${cleaned}；调整重点：${delta}。` : `${delta}。`;
}

document.querySelectorAll('[data-quick-revise]').forEach((button) => {
  button.addEventListener('click', () => {
    const delta = button.dataset.quickRevise;
    const mode = button.dataset.reviseMode || '';
    if (!delta) return;
    revisionRequest.value = buildNonConflictingRequest(revisionRequest.value, mode, delta);
    if (currentRunId && !revisionButton.disabled) {
      revisionForm.requestSubmit();
    } else {
      revisionSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

liveShareButton?.addEventListener('click', () => {
  if (!currentSelectedCard) return;
  const lines = [
    `【今天出去走走 · 出门提案】`,
    `📍 ${currentSelectedCard.title || currentSelectedCard.decisionAnchor}`,
    currentSelectedCard.hook ? `✨ ${currentSelectedCard.hook}` : '',
    ...currentSelectedSteps.map((s, idx) => `${idx + 1}. ${s.place}：${s.action}`),
    currentSelectedCard.caveat ? `⚠️ 留意：${currentSelectedCard.caveat}` : '',
  ].filter(Boolean).join('\n');
  copyText(lines, liveShareButton, '📋 复制出门提案', '✓ 已复制出门提案');
});

revisionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!revisionForm.reportValidity() || !currentRunId || typeof agent.revise !== 'function') return;
  revisionButton.disabled = true;
  revisionButton.textContent = '正在调整…';
  showRevisionFeedback('正在检查笔记池', '先用已保存的笔记重算，并核对新要求有哪些证据支持。', 'pending');
  try {
    const result = await agent.revise({ runId: currentRunId, stage: currentStage,
      cardId: currentCardId, location: revisionLocation.value.trim(), request: revisionRequest.value.trim() });
    currentBrief = result.output.keywordPlan.brief;
    currentRunId = result.run.id;
    revisionCount += 1;
    if (result.kind === 'cards') {
      showDiscoveryResults(result.output.keywordPlan, result.output.searchResult,
        result.output.cards, result.output.quality, result.run.id, true);
      const feedback = formatRevisionFeedback(result);
      showRevisionFeedback(feedback.title, feedback.message);
    } else {
      const card = result.output.cards.find((item) => item.id === currentCardId);
      const article = [...ideasGrid.querySelectorAll('.outing-card')].find((item) => item.dataset.cardId === currentCardId);
      if (card) await showSelectedDirection(card, article);
      const feedback = formatRevisionFeedback(result);
      showRevisionFeedback(feedback.title, feedback.message);
    }
    revisionLocation.value = currentBrief?.location || '';
    revisionRequest.value = currentBrief?.request || '';
  } catch (error) {
    showRevisionFeedback('这次调整没有完成', error.message || '请稍后重试', 'error');
  } finally {
    revisionButton.disabled = false;
    renderRevisionContext();
  }
});

document.querySelectorAll('[data-revision-jump]').forEach((button) => {
  button.addEventListener('click', () => {
    revisionSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => revisionRequest.focus({ preventScroll: true }), 350);
  });
});

async function runDiscovery(brief, signal) {
  for await (const event of agent.discover(brief, { signal })) {
    if (event.type === 'stage.started') startStage(event.stage, event.message);
    if (event.type === 'stage.completed') completeStage(event.stage);
    if (event.type === 'keywords.ready') showKeywords(event.keywordPlan);
    if (event.type === 'progress.updated') showProgress(event.progress, event.updates);
    if (event.type === 'discovery.results') showDiscoveryResults(event.keywordPlan, event.searchResult, event.cards, event.quality, event.runId);
  }
}

document.querySelectorAll('[data-prompt]').forEach((button) => {
  button.addEventListener('click', () => appendPrompt(button.dataset.prompt));
});

requestInput.addEventListener('input', updateCount);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!locationInput.reportValidity()) return;

  activeRun?.abort();
  const controller = new AbortController();
  activeRun = controller;
  const location = locationInput.value.trim();
  const request = requestInput.value.trim();
  const brief = { location, request };
  sessionStorage.setItem('gogogo-brief', JSON.stringify(brief));

  resetDiscoveryView();
  analysisSummary.textContent = request
    ? `将根据：${location} · ${request}`
    : `将根据：${location} · 先看看最多三张不同风格的出行卡。`;
  analysisSection.hidden = false;
  analysisSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  setBusy(true);

  try {
    await runDiscovery(brief, controller.signal);
  } catch (error) {
    if (error.name === 'AbortError') return;
    analysisTitle.textContent = '这次没有顺利完成';
    analysisState.textContent = '可以重试';
    analysisMessage.textContent = `${error.message || '分析失败'}。请稍后重试。`;
    analysisSection.classList.add('has-error');
  } finally {
    if (!controller.signal.aborted) setBusy(false);
  }
});

updateCount();

if (new URLSearchParams(window.location.search).get('demo') === '1') {
  window.setTimeout(() => form.requestSubmit(), 120);
}
