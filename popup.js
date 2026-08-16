// popup.js

const statusHint = document.getElementById("status-hint");
const mappingList = document.getElementById("mapping-list");
const emptyHint = document.getElementById("empty-hint");
const openConsoleBtn = document.getElementById("open-console");

function describeTrigger(midi) {
  return `Note ${midi.note} · Kanal ${midi.channel}`;
}

function describeAction(action) {
  if (action.type === "text") {
    const preview = action.text.length > 24 ? action.text.slice(0, 24) + "…" : action.text;
    return `Text: "${preview}"`;
  }
  const parts = [];
  if (action.combo.ctrl) parts.push("Strg");
  if (action.combo.shift) parts.push("Shift");
  if (action.combo.alt) parts.push("Alt");
  if (action.combo.meta) parts.push("Cmd");
  parts.push(action.combo.key);
  return `Tasten: ${parts.join(" + ")}`;
}

async function loadMappings() {
  const { mappings = [] } = await chrome.storage.local.get("mappings");
  emptyHint.style.display = mappings.length ? "none" : "block";
  mappingList.innerHTML = "";
  mappings.forEach((m) => {
    const li = document.createElement("li");
    const left = document.createElement("span");
    left.textContent = describeAction(m.action);
    const right = document.createElement("span");
    right.className = "trigger";
    right.textContent = describeTrigger(m.midi);
    li.appendChild(left);
    li.appendChild(right);
    mappingList.appendChild(li);
  });
  statusHint.textContent = mappings.length
    ? `${mappings.length} Zuordnung${mappings.length === 1 ? "" : "en"} gespeichert`
    : "Öffne die Konsole, um deine erste Zuordnung anzulegen.";
}

openConsoleBtn.addEventListener("click", async () => {
  const consoleUrl = chrome.runtime.getURL("console.html");
  const tabs = await chrome.tabs.query({ url: consoleUrl });
  if (tabs.length) {
    await chrome.tabs.update(tabs[0].id, { active: true });
    await chrome.windows.update(tabs[0].windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: consoleUrl });
  }
  window.close();
});

loadMappings();
