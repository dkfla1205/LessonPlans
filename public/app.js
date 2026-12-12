const MAX_FILE_BYTES = 4 * 1024 * 1024;
const ACCESS_CODE_STORAGE_KEY = 'accessCode';

const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const accessCodeContainer = document.getElementById('accessCodeContainer');
const accessCodeInput = document.getElementById('accessCodeInput');
const fileStatusDot = document.getElementById('fileStatusDot');
const selectedFileName = document.getElementById('selectedFileName');
const analyzeBtn = document.getElementById('analyzeBtn');
const loadingSection = document.getElementById('loadingSection');
const errorBox = document.getElementById('errorBox');
const errorMessage = document.getElementById('errorMessage');
const resultSection = document.getElementById('resultSection');
const copyAllBtn = document.getElementById('copyAllBtn');
const card1Content = document.getElementById('card1Content');
const card2List = document.getElementById('card2List');
const card3Grid = document.getElementById('card3Grid');
const toastEl = document.getElementById('toast');

let selectedFile = null;
let latestResult = null;
let toastTimer = null;

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 2500);
}

function resetFileSelection() {
  selectedFile = null;
  if (fileInput) {
    fileInput.value = '';
  }
  if (fileStatusDot) {
    fileStatusDot.classList.add('hidden');
  }
  if (selectedFileName) {
    selectedFileName.textContent = '선택된 파일이 없습니다.';
  }
  if (analyzeBtn) {
    analyzeBtn.disabled = true;
  }
}

function handleFileCandidate(file) {
  if (!file) return;

  if (file.type !== 'application/pdf') {
    resetFileSelection();
    showToast('PDF 파일만 업로드할 수 있습니다.');
    return;
  }

  if (file.size > MAX_FILE_BYTES) {
    resetFileSelection();
    showToast('4MB 이하의 PDF만 업로드할 수 있습니다.');
    return;
  }

  selectedFile = file;
  if (fileStatusDot) {
    fileStatusDot.classList.remove('hidden');
  }
  if (selectedFileName) {
    selectedFileName.textContent = file.name;
  }
  if (analyzeBtn) {
    analyzeBtn.disabled = false;
  }
  showToast('PDF 파일이 준비되었습니다.');
}

function hideError() {
  if (errorBox) {
    errorBox.classList.add('hidden');
  }
  if (errorMessage) {
    errorMessage.textContent = '';
  }
}

function showError(msg) {
  if (errorMessage) {
    errorMessage.textContent = msg;
  }
  if (errorBox) {
    errorBox.classList.remove('hidden');
  }
}

function hideResults() {
  if (resultSection) {
    resultSection.classList.add('hidden');
  }
}

function renderResults(data) {
  latestResult = data;

  card1Content.textContent = String(data.card1_intro_hook || '');

  const concepts = Array.isArray(data.card2_key_concepts) ? data.card2_key_concepts.slice(0, 3) : [];
  const conceptRows = concepts.map((item, idx) => {
    const row = document.createElement('div');
    row.className = 'flex items-start gap-3 rounded-xl bg-emerald-50/60 p-3.5';

    const badge = document.createElement('span');
    badge.className =
      'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white';
    badge.textContent = String(idx + 1);

    const text = document.createElement('p');
    text.className = 'text-sm leading-relaxed text-slate-700 sm:text-base';
    text.textContent = String(item ?? '');

    row.appendChild(badge);
    row.appendChild(text);
    return row;
  });
  card2List.replaceChildren(...conceptRows);

  const cards = Array.isArray(data.card3_activity_cards) ? data.card3_activity_cards.slice(0, 4) : [];
  const totalCards = cards.length || 4;
  const cardElements = cards.map((cardText, idx) => {
    const card = document.createElement('div');
    card.className = 'flex flex-col justify-between rounded-xl bg-indigo-950 p-5 text-indigo-50 shadow-sm';

    const topBar = document.createElement('div');
    topBar.className = 'mb-3 flex items-center justify-between gap-2 text-xs';

    const cardLabel = document.createElement('span');
    cardLabel.className = 'font-semibold tracking-wider text-indigo-300';
    const currentNum = String(idx + 1).padStart(2, '0');
    const totalNum = String(totalCards).padStart(2, '0');
    cardLabel.textContent = `Card ${currentNum} / ${totalNum}`;

    const tag = document.createElement('span');
    tag.className = 'rounded-full bg-indigo-800/90 px-2.5 py-0.5 font-medium text-indigo-200';
    tag.textContent = 'Activity Draft';

    topBar.appendChild(cardLabel);
    topBar.appendChild(tag);

    const body = document.createElement('p');
    body.className = 'whitespace-pre-line text-sm leading-relaxed text-indigo-50';
    body.textContent = String(cardText ?? '');

    card.appendChild(topBar);
    card.appendChild(body);
    return card;
  });
  card3Grid.replaceChildren(...cardElements);

  resultSection.classList.remove('hidden');
  resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function getAccessCodeToSend() {
  const inputVal = accessCodeInput ? accessCodeInput.value.trim() : '';
  if (inputVal) {
    return inputVal;
  }
  try {
    return sessionStorage.getItem(ACCESS_CODE_STORAGE_KEY) || '';
  } catch (_) {
    return '';
  }
}

function saveAccessCode(code) {
  if (!code) return;
  try {
    sessionStorage.setItem(ACCESS_CODE_STORAGE_KEY, code);
  } catch (_) {
    // ignore storage errors
  }
}

function clearAccessCode() {
  try {
    sessionStorage.removeItem(ACCESS_CODE_STORAGE_KEY);
  } catch (_) {
    // ignore storage errors
  }
}

async function handleAnalyzeClick() {
  if (!selectedFile) {
    showToast('먼저 PDF 파일을 업로드해 주세요.');
    return;
  }

  analyzeBtn.disabled = true;
  loadingSection.classList.remove('hidden');
  hideResults();
  hideError();

  const codeToSend = getAccessCodeToSend();
  const headers = {
    'Content-Type': 'application/octet-stream',
  };
  if (codeToSend) {
    headers['x-access-code'] = codeToSend;
  }

  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers,
      body: selectedFile,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (_) {
      payload = null;
    }

    if (!response.ok) {
      if (payload && payload.code === 'ACCESS_CODE_REQUIRED') {
        clearAccessCode();
        accessCodeContainer.classList.remove('hidden');
        accessCodeInput.focus();
      }
      const errMsg =
        payload && payload.error
          ? String(payload.error)
          : `요청에 실패했습니다. (${response.status})`;
      showError(errMsg);
      return;
    }

    if (codeToSend) {
      saveAccessCode(codeToSend);
    }
    renderResults(payload || {});
  } catch (_) {
    showError('요청에 실패했습니다. (네트워크 오류)');
  } finally {
    loadingSection.classList.add('hidden');
    if (selectedFile) {
      analyzeBtn.disabled = false;
    }
  }
}

function formatCopyText(data) {
  const hook = String(data.card1_intro_hook || '');
  const concepts = Array.isArray(data.card2_key_concepts) ? data.card2_key_concepts.slice(0, 3) : [];
  const cards = Array.isArray(data.card3_activity_cards) ? data.card3_activity_cards.slice(0, 4) : [];

  const conceptLines = [0, 1, 2].map((i) => `${i + 1}. ${String(concepts[i] ?? '')}`);
  const conceptsBlock = `${conceptLines[0]}\n\n${conceptLines[1]}\n${conceptLines[2]}`;
  const cardsBlock = cards.map((c) => String(c ?? '')).join('\n\n');

  return `[도입 비유 · 발문 아이디어]
${hook}

[핵심 개념 3줄 정리]
${conceptsBlock}

[활동지 · 차시 카드 구성안]
${cardsBlock}`;
}

async function handleCopyAll() {
  if (!latestResult) return;
  const formatted = formatCopyText(latestResult);

  try {
    await navigator.clipboard.writeText(formatted);
    showToast('전체 초안이 클립보드에 복사되었습니다!');
  } catch (_) {
    showToast('복사에 실패했습니다. 직접 선택해서 복사해 주세요.');
  }
}

if (dropZone && fileInput) {
  dropZone.addEventListener('click', () => {
    fileInput.click();
  });

  dropZone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      fileInput.click();
    }
  });

  dropZone.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropZone.classList.add('border-indigo-600', 'bg-indigo-100/70');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('border-indigo-600', 'bg-indigo-100/70');
  });

  dropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    dropZone.classList.remove('border-indigo-600', 'bg-indigo-100/70');
    const file = event.dataTransfer && event.dataTransfer.files ? event.dataTransfer.files[0] : null;
    handleFileCandidate(file);
  });

  fileInput.addEventListener('change', (event) => {
    const file = event.target && event.target.files ? event.target.files[0] : null;
    handleFileCandidate(file);
  });
}

if (analyzeBtn) {
  analyzeBtn.addEventListener('click', handleAnalyzeClick);
}

if (copyAllBtn) {
  copyAllBtn.addEventListener('click', handleCopyAll);
}
