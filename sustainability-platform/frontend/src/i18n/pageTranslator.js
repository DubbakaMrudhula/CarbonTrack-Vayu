import i18n from './index';

const CACHE_PREFIX = 'vayu.tx.v1.';
const originalTextMap = new WeakMap();
const memoryCache = new Map();
let observer = null;
let pendingTimer = null;
let activeTargetLang = 'en';

function loadLangCache(lang) {
  if (memoryCache.has(lang)) return memoryCache.get(lang);
  const map = {};
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + lang);
    if (raw) {
      Object.assign(map, JSON.parse(raw));
    }
  } catch {
    // Ignore storage errors
  }
  memoryCache.set(lang, map);
  return map;
}

function saveLangCache(lang, map) {
  try {
    const entries = Object.entries(map);
    const trimmed = entries.length > 800 ? Object.fromEntries(entries.slice(-800)) : map;
    localStorage.setItem(CACHE_PREFIX + lang, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function buildReverseBundleMap(lang) {
  const enBundle = i18n.getResourceBundle('en', 'translation');
  const targetBundle = i18n.getResourceBundle(lang, 'translation');
  const lookup = {};
  if (!enBundle || !targetBundle) return lookup;

  function walk(enObj, tgtObj) {
    if (!enObj || !tgtObj || typeof enObj !== 'object' || typeof tgtObj !== 'object') return;
    for (const key of Object.keys(enObj)) {
      const ev = enObj[key];
      const tv = tgtObj[key];
      if (typeof ev === 'string' && typeof tv === 'string' && ev.trim() && tv.trim() && ev !== tv) {
        if (!ev.includes('{{')) {
          lookup[ev.trim()] = tv.trim();
          lookup[ev.trim().toLowerCase()] = tv.trim();
        }
      } else if (ev && typeof ev === 'object' && tv && typeof tv === 'object') {
        walk(ev, tv);
      }
    }
  }

  walk(enBundle, targetBundle);
  return lookup;
}

function shouldSkipElement(el) {
  if (!el || el.nodeType !== 1) return true;
  const tag = el.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'CODE' || tag === 'PRE' || tag === 'SVG') {
    return true;
  }
  if (el.closest('.notranslate, [translate="no"]')) {
    return true;
  }
  return false;
}

function isTranslatableText(str, hasRecordedOriginal) {
  const trimmed = str.trim();
  if (!trimmed || trimmed.length < 2) return false;
  if (/^[\d\s.,:%+\-–—/()|]+$/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return false;
  if (/^[A-Z0-9_-]{3,}$/.test(trimmed)) return false; // Invite/certificate codes
  if (!hasRecordedOriginal && /[^\x00-\x7F]/.test(trimmed)) return false; // Already non-English (e.g. from i18next)
  return /[a-zA-Z]/.test(trimmed);
}

function collectVisibleTextNodes(root) {
  if (!root || typeof document === 'undefined') return [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.parentElement || shouldSkipElement(node.parentElement)) {
        return NodeFilter.FILTER_REJECT;
      }
      const hasOrig = originalTextMap.has(node);
      const orig = hasOrig ? originalTextMap.get(node) : node.nodeValue;
      if (!isTranslatableText(orig || '', hasOrig)) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const nodes = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push(current);
    current = walker.nextNode();
  }
  return nodes;
}

function restoreOriginalText(root) {
  if (!root || typeof document === 'undefined') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (originalTextMap.has(node)) {
      const orig = originalTextMap.get(node);
      if (node.nodeValue !== orig) {
        node.nodeValue = orig;
      }
    }
    node = walker.nextNode();
  }
}

async function fetchBatchTranslations(phrases, targetLang) {
  if (typeof window === 'undefined' || import.meta.env?.MODE === 'test' || typeof fetch !== 'function') {
    return {};
  }
  const results = {};
  const chunkSize = 20;
  for (let i = 0; i < phrases.length; i += chunkSize) {
    const chunk = phrases.slice(i, i + chunkSize).map((p) => p.replace(/\r?\n/g, ' '));
    const joined = chunk.join('\n');
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joined)}`;
      const resp = await fetch(url);
      if (!resp.ok) continue;
      const data = await resp.json();
      if (Array.isArray(data?.[0])) {
        const fullTranslated = data[0].map((part) => part?.[0] || '').join('');
        const lines = fullTranslated.split(/\r?\n/);
        if (lines.length === chunk.length) {
          chunk.forEach((src, idx) => {
            const dst = (lines[idx] || '').trim();
            if (dst) results[phrases[i + idx]] = dst;
          });
          continue;
        }
      }
    } catch {
      // Fall back to individual requests if batch fails
    }

    for (const text of phrases.slice(i, i + chunkSize)) {
      try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
        const resp = await fetch(url);
        if (!resp.ok) continue;
        const data = await resp.json();
        if (Array.isArray(data?.[0])) {
          const translated = data[0].map((part) => part?.[0] || '').join('').trim();
          if (translated) results[text] = translated;
        }
      } catch {
        // Offline or blocked; keep original text silently
      }
    }
  }

  const remaining = phrases.filter((p) => !results[p]);
  if (remaining.length > 0) {
    try {
      const apiBase = import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8080/api';
      const resp = await fetch(`${apiBase.replace(/\/$/, '')}/public/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLanguage: targetLang, phrases: remaining.slice(0, 40) })
      });
      if (resp.ok) {
        const backendMap = await resp.json();
        if (backendMap && typeof backendMap === 'object') {
          Object.assign(results, backendMap);
        }
      }
    } catch {
      // Ignore backend translate fallback errors
    }
  }
  return results;
}

export function resetPageTranslations() {
  if (typeof document !== 'undefined' && document.body) {
    restoreOriginalText(document.body);
  }
}

export async function translatePageContent(targetLang) {
  activeTargetLang = targetLang || 'en';
  if (typeof document === 'undefined' || !document.body) return;

  if (activeTargetLang === 'en') {
    restoreOriginalText(document.body);
    return;
  }

  const langForThisRun = activeTargetLang;
  const nodes = collectVisibleTextNodes(document.body);
  if (nodes.length === 0) return;

  const cache = loadLangCache(langForThisRun);
  const reverseMap = buildReverseBundleMap(langForThisRun);
  const missingSet = new Set();

  nodes.forEach((node) => {
    if (!originalTextMap.has(node)) {
      originalTextMap.set(node, node.nodeValue);
    }
    const orig = originalTextMap.get(node);
    const trimmed = orig.trim();
    const mapped = cache[trimmed] || reverseMap[trimmed] || reverseMap[trimmed.toLowerCase()];
    if (mapped) {
      const leading = orig.match(/^\s*/)?.[0] || '';
      const trailing = orig.match(/\s*$/)?.[0] || '';
      const nextVal = `${leading}${mapped}${trailing}`;
      if (node.nodeValue !== nextVal) {
        node.nodeValue = nextVal;
      }
    } else {
      missingSet.add(trimmed);
    }
  });

  if (missingSet.size > 0) {
    const missing = Array.from(missingSet).slice(0, 80);
    const fetched = await fetchBatchTranslations(missing, langForThisRun);
    if (activeTargetLang !== langForThisRun) return;

    let updatedCache = false;
    Object.entries(fetched).forEach(([src, dst]) => {
      cache[src] = dst;
      updatedCache = true;
    });
    if (updatedCache) {
      saveLangCache(langForThisRun, cache);
      const freshNodes = collectVisibleTextNodes(document.body);
      freshNodes.forEach((node) => {
        if (!originalTextMap.has(node)) {
          originalTextMap.set(node, node.nodeValue);
        }
        const orig = originalTextMap.get(node);
        const trimmed = orig.trim();
        const mapped = cache[trimmed] || reverseMap[trimmed] || reverseMap[trimmed.toLowerCase()];
        if (mapped) {
          const leading = orig.match(/^\s*/)?.[0] || '';
          const trailing = orig.match(/\s*$/)?.[0] || '';
          const nextVal = `${leading}${mapped}${trailing}`;
          if (node.nodeValue !== nextVal) {
            node.nodeValue = nextVal;
          }
        }
      });
    }
  }
}

export function startPageTranslationObserver(getLang) {
  if (typeof document === 'undefined' || !document.body || import.meta.env?.MODE === 'test') {
    return () => {};
  }
  if (observer) observer.disconnect();

  observer = new MutationObserver(() => {
    const currentLang = getLang();
    if (!currentLang || currentLang === 'en') return;
    if (pendingTimer) clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => {
      translatePageContent(currentLang);
    }, 180);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  return () => {
    if (observer) observer.disconnect();
    if (pendingTimer) clearTimeout(pendingTimer);
  };
}
