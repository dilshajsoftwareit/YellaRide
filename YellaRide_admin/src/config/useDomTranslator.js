import { useEffect } from 'react';
import { translatePhrase } from './i18n';

// WeakMaps preserve original English strings safely so switching EN -> TE -> HI -> EN is 100% lossless,
// while tracking our last written value so React updates to reused DOM text nodes always translate fresh.
const originalTextMap = new WeakMap();
const lastWrittenTextMap = new WeakMap();
const originalPlaceholderMap = new WeakMap();
const lastWrittenPlaceholderMap = new WeakMap();

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'INPUT']);

function applyTranslationToTree(root, lang) {
  if (!root) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (parent.closest('[data-no-translate="true"]')) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const nodes = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push(current);
    current = walker.nextNode();
  }

  for (const textNode of nodes) {
    const currentValue = textNode.nodeValue;
    // If React replaced the text content of a reused text node, record the new English base string.
    if (!originalTextMap.has(textNode) || currentValue !== lastWrittenTextMap.get(textNode)) {
      originalTextMap.set(textNode, currentValue);
    }
    const baseEnglish = originalTextMap.get(textNode);
    const target = lang === 'en' ? baseEnglish : translatePhrase(baseEnglish, lang);
    if (textNode.nodeValue !== target) {
      textNode.nodeValue = target;
    }
    lastWrittenTextMap.set(textNode, target);
  }

  // Also translate input placeholders cleanly
  const inputs = root.querySelectorAll('input[placeholder], textarea[placeholder]');
  inputs.forEach(el => {
    if (el.closest('[data-no-translate="true"]')) return;
    const currentPh = el.getAttribute('placeholder') || '';
    if (!originalPlaceholderMap.has(el) || currentPh !== lastWrittenPlaceholderMap.get(el)) {
      originalPlaceholderMap.set(el, currentPh);
    }
    const basePh = originalPlaceholderMap.get(el);
    const targetPh = lang === 'en' ? basePh : translatePhrase(basePh, lang);
    if (currentPh !== targetPh) {
      el.setAttribute('placeholder', targetPh);
    }
    lastWrittenPlaceholderMap.set(el, targetPh);
  });
}

export function useDomTranslator(containerRef, lang) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return undefined;

    let applying = false;
    const run = () => {
      if (applying) return;
      applying = true;
      try {
        applyTranslationToTree(root, lang);
      } finally {
        applying = false;
      }
    };

    run();

    if (lang === 'en') return undefined;

    const observer = new MutationObserver(() => {
      run();
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true
    });

    return () => observer.disconnect();
  }, [containerRef, lang]);
}
