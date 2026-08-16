// background.js — Service Worker (MV3)
// Merkt sich den zuletzt aktiven "normalen" Tab (kein chrome:// / kein
// Extension-Tab), damit MIDI-Trigger auch dann ankommen, wenn die
// MIDI-Konsole selbst gerade den Fokus hat.

let lastActiveTabId = null;

function isEligibleUrl(url) {
  if (!url) return false;
  return !url.startsWith("chrome://") &&
         !url.startsWith("chrome-extension://") &&
         !url.startsWith("edge://") &&
         !url.startsWith("about:");
}

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (isEligibleUrl(tab.url)) lastActiveTabId = tabId;
  } catch (e) {}
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.active && isEligibleUrl(tab.url)) {
    lastActiveTabId = tabId;
  }
});

async function getTargetTabId() {
  if (lastActiveTabId) {
    try {
      const tab = await chrome.tabs.get(lastActiveTabId);
      if (isEligibleUrl(tab.url)) return lastActiveTabId;
    } catch (e) {
      lastActiveTabId = null;
    }
  }
  // Fallback: aktiver Tab im zuletzt fokussierten normalen Fenster
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab && isEligibleUrl(tab.url)) return tab.id;
  return null;
}

// ---------- Funktionen, die im Ziel-Tab ausgeführt werden ----------

function pageInsertText(text) {
  const el = document.activeElement;
  const isTextInput = el && el.tagName === "TEXTAREA";
  const isSimpleInput = el && el.tagName === "INPUT" &&
    /^(text|search|email|url|tel|password|number)$/.test(el.type || "text");

  if (isTextInput || isSimpleInput) {
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.setRangeText(text, start, end, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return { ok: true, method: "input" };
  }

  if (el && el.isContentEditable) {
    document.execCommand("insertText", false, text);
    return { ok: true, method: "contenteditable" };
  }

  // Fallback: in die Zwischenablage kopieren
  navigator.clipboard.writeText(text).catch(() => {});
  return { ok: false, method: "clipboard-fallback" };
}

function pageDispatchKeys(combo) {
  const el = document.activeElement || document.body;
  const opts = {
    key: combo.key,
    code: combo.code || combo.key,
    ctrlKey: !!combo.ctrl,
    shiftKey: !!combo.shift,
    altKey: !!combo.alt,
    metaKey: !!combo.meta,
    bubbles: true,
    cancelable: true,
    composed: true
  };
  el.dispatchEvent(new KeyboardEvent("keydown", opts));
  el.dispatchEvent(new KeyboardEvent("keypress", opts));
  el.dispatchEvent(new KeyboardEvent("keyup", opts));
  return { ok: true };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type !== "TRIGGER_ACTION") return false;

  (async () => {
    const tabId = await getTargetTabId();
    if (!tabId) {
      sendResponse({ ok: false, error: "Kein passender Tab gefunden" });
      return;
    }
    try {
      let result;
      if (msg.action.type === "text") {
        [result] = await chrome.scripting.executeScript({
          target: { tabId },
          func: pageInsertText,
          args: [msg.action.text || ""]
        }).then((r) => r.map((x) => x.result));
      } else if (msg.action.type === "keys") {
        [result] = await chrome.scripting.executeScript({
          target: { tabId },
          func: pageDispatchKeys,
          args: [msg.action.combo]
        }).then((r) => r.map((x) => x.result));
      }
      sendResponse({ ok: true, result });
    } catch (e) {
      sendResponse({ ok: false, error: String(e) });
    }
  })();

  return true; // async response
});
