// Runs inside chatgpt.com / claude.ai. It never receives your files or results — only the
// already-checked outbound prompt — and it returns the AI's reply text to the Cipher panel.
(() => {
  // ponytail: site selectors break when the sites change their HTML; the panel's "by hand" mode is the fallback.
  // First VISIBLE match wins. Seen live: logged-out chatgpt.com = textarea#mobile-composer-prompt + "Send message";
  // logged-in chatgpt.com = div.ProseMirror + button[aria-label="Send"]; claude.ai = div.ProseMirror[data-testid=chat-input]
  // + "Send message" (2026-12-01/02).
  const SITES = {
    'chatgpt.com': {
      input: '#prompt-textarea, textarea[id*="composer"], textarea[name="prompt-textarea"], div.ProseMirror[contenteditable="true"]',
      send: 'button[data-testid="send-button"], #composer-submit-button, button[aria-label="Send message"], button[aria-label="Send prompt"], button[aria-label="Send"]',
    },
    'claude.ai': {
      input: 'div.ProseMirror[contenteditable="true"], [data-testid="chat-input"], fieldset textarea',
      send: 'button[aria-label="Send message"], button[aria-label="Send Message"]',
    },
  };
  const END = '[/Cipher request]'; // last line of every Cipher prompt; the reply is the text after it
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
    for (const end = Date.now() + ms; Date.now() < end; await sleep(700)) {
      const v = fn();
      if (v) return v;
    }
    throw new Error(error);
  }
  const visible = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const pick = (sel) => [...document.querySelectorAll(sel)].find(visible);
  const valueOf = (box) => (box instanceof HTMLTextAreaElement ? box.value : box.innerText);

  // First balanced {...} that parses as a plan ({steps} or {error}). A lone inner step mid-stream doesn't count.
  function firstJSON(t) {
    for (let a = t.indexOf('{'); a >= 0; a = t.indexOf('{', a + 1)) {
      let depth = 0, str = false, esc = false;
      for (let i = a; i < t.length; i++) {
        const c = t[i];
        if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
        if (c === '"') str = true;
        else if (c === '{') depth++;
        else if (c === '}' && --depth === 0) {
          try { const v = JSON.parse(t.slice(a, i + 1)); if (v && ('steps' in v || 'error' in v)) return t.slice(a, i + 1); } catch {}
          break;
        }
      }
    }
    return null;
  }

  function fill(box, text) {
    box.focus();
    allow = true;
    try {
      if (box instanceof HTMLTextAreaElement) { // React-controlled textarea: use the native setter, then notify
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, text);
        box.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        // ProseMirror: insert as typed text. (A paste is turned into a file attachment by claude.ai — seen live 2026-12-02.)
        document.execCommand('selectAll');
        if (!document.execCommand('insertText', false, text)) {
          const dt = new DataTransfer();
          dt.setData('text/plain', text);
          box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        }
      }
    } finally {
      allow = false;
    }
  }

  // The reply: text after the last END marker on the page (our echoed prompt), else the newest code block.
  function latestReply(presBefore) {
    const body = document.body.innerText;
    const at = body.lastIndexOf(END);
    if (at >= 0) return firstJSON(body.slice(at + END.length));
    const pres = document.querySelectorAll('pre');
    if (pres.length <= presBefore) return null;
    const t = (pres[pres.length - 1].querySelector('code') ?? pres[pres.length - 1]).textContent;
    return t.includes('[Cipher]') ? null : firstJSON(t);
  }

  async function ask(text) {
    if (!site) throw new Error('Open chatgpt.com or claude.ai in this tab.');
    if (!text.startsWith('[Cipher]') || !text.endsWith(END)) throw new Error('refusing to send text Cipher did not build');
    const box = await waitFor(() => pick(site.input), 5000, 'Could not find the chat box.');
    const presBefore = document.querySelectorAll('pre').length;
    const endsBefore = document.body.innerText.split(END).length;
    fill(box, text);
    await sleep(400);
    // Only press send if the box holds exactly what Cipher put there (never an old draft).
    if (!valueOf(box).trim().startsWith('[Cipher]')) throw new Error('Could not fill the chat box.');
    const send = await waitFor(() => {
      const b = pick(site.send);
      return b && !b.disabled ? b : null;
    }, 5000, 'Could not find the send button.');
    send.click();

    let last = null;
    return waitFor(() => {
      if (document.body.innerText.split(END).length <= endsBefore && document.querySelectorAll('pre').length <= presBefore) return null;
      const t = latestReply(presBefore);
      const done = t !== null && t === last; // unchanged across two polls = finished streaming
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
