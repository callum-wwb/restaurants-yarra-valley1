import './page.bt_9kwgp.js';

const selector = '.gyg-section [data-gyg-widget] iframe';

function contain(frame) {
  frame.setAttribute('scrolling', 'no');
  frame.style.setProperty('width', '100%', 'important');
  frame.style.setProperty('max-width', '100%', 'important');
  frame.style.setProperty('min-width', '0', 'important');
  frame.style.setProperty('overflow', 'hidden', 'important');
}

function containFrames(root = document) {
  if (root.nodeType === Node.ELEMENT_NODE && root.matches(selector)) contain(root);
  root.querySelectorAll?.(selector).forEach(contain);
}

containFrames();
new MutationObserver(records => {
  records.forEach(record => record.addedNodes.forEach(containFrames));
}).observe(document.documentElement, { childList: true, subtree: true });
