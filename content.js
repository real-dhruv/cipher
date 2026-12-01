// Runs inside chatgpt.com / claude.ai. It never receives your files or results — only the
// already-checked outbound prompt — and it returns the AI's reply text to the Cipher panel.
(() => {
  // ponytail: site selectors break when the sites change their HTML; the panel's "by hand" mode is the fallback.
  const SITES = {
    'chatgpt.com': {
      input: '#prompt-textarea, div.ProseMirror[contenteditable="true"]',
      send: 'button[data-testid="send-button"], #composer-submit-button',
    },
    'claude.ai': {
      input: 'div.ProseMirror[contenteditable="true"], [data-testid="chat-input"]',
      send: 'button[aria-label="Send message"], button[aria-label="Send Message"]',
    },
  };
  const site = SITES[location.hostname];
  let on = false;
  let allow = false;
  let banner;

  // While Cipher is on, the page's own chat box is locked: typing, pasting and dropping files go nowhere,
  // so nothing confidential can be typed into the page by habit. Registered at document_start = runs first.
  const editable = (t) => t instanceof Element && (t.isContentEditable || t.closest('textarea, input'));
  const hasFiles = (e) => [...(e.dataTransfer?.types ?? []), ...(e.clipboardData?.types ?? [])].includes('Files');
  const block = (e) => {
    if (!on || allow) return;
    // "Do it by hand" mode: allow pasting a prompt Cipher built (it always starts with [Cipher]).
    if (e.type === 'paste' && !hasFiles(e) && e.clipboardData?.getData('text/plain').startsWith('[Cipher]')) return;
    if (hasFiles(e) || editable(e.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      flash();
    }
  };
  for (const t of ['keydown', 'keypress', 'beforeinput', 'paste', 'drop', 'dragover', 'dragenter']) {
    window.addEventListener(t, block, true);
  }
  window.addEventListener('change', (e) => {
    if (on && e.target instanceof HTMLInputElement && e.target.type === 'file') {
      e.stopImmediatePropagation();
      e.target.value = '';
      flash();
    }
  }, true);

  function showBanner() {
    if (!document.body) return void document.addEventListener('DOMContentLoaded', showBanner, { once: true });
    banner ??= Object.assign(document.createElement('div'), {
      textContent: 'Cipher is on — this chat box is locked. Ask in the Cipher panel.',
    });
    banner.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:2147483647;'
      + 'background:#14532d;color:#fff;font:600 12px system-ui;padding:6px 12px;border-radius:999px;'
      + 'box-shadow:0 2px 8px #0004;pointer-events:none;transition:background .2s';
    if (on) document.body.append(banner); else banner.remove();
  }
  function flash() {
    if (!banner) return;
    banner.style.background = '#b91c1c';
    setTimeout(() => { banner.style.background = '#14532d'; }, 600);
  }

  const setOn = (v) => { on = !!v; showBanner(); };
  chrome.storage.local.get('on').then((s) => setOn(s.on));
  chrome.storage.onChanged.addListener((c) => { if (c.on) setOn(c.on.newValue); });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitFor(fn, ms, error) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(250)) {
      const v = fn();
      if (v) return v;
    }
    throw new Error(error);
  }
  const blockText = (pre) => (pre.querySelector('code') ?? pre).textContent;
  const parses = (t) => {
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    try { return a >= 0 && b > a && JSON.parse(t.slice(a, b + 1)) && true; } catch { return false; }
  };

  async function ask(text) {
    if (!site) throw new Error('Open chatgpt.com or claude.ai in this tab.');
    if (!text.startsWith('[Cipher]')) throw new Error('refusing to send text Cipher did not build');
    const box = await waitFor(() => document.querySelector(site.input), 5000, 'Could not find the chat box.');
    const before = document.querySelectorAll('pre').length;
    box.focus();
    allow = true;
    try {
      document.execCommand('selectAll');
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    } finally {
      allow = false;
    }
    await sleep(400);
    // Only press send if the box holds exactly what Cipher put there (never an old draft).
    if (!box.innerText.trim().startsWith('[Cipher]')) throw new Error('Could not fill the chat box.');
    const send = await waitFor(() => {
      const b = document.querySelector(site.send);
      return b && !b.disabled ? b : null;
    }, 5000, 'Could not find the send button.');
    send.click();

    let last = '';
    return waitFor(() => {
      const pres = document.querySelectorAll('pre');
      if (pres.length <= before) return null;
      const t = blockText(pres[pres.length - 1]);
      if (t.includes('[Cipher]') || t.includes('Cipher Plan Language')) return null; // our own prompt echoed
      const done = t === last && parses(t);
      last = t;
      return done ? t : null;
    }, 180000, 'No plan came back within 3 minutes.');
  }

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type !== 'ask') return;
    ask(String(msg.text)).then(
      (text) => reply({ ok: true, reply: text }),
      (e) => reply({ ok: false, error: e.message }),
    );
    return true;
  });
})();
