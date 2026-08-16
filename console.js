// console.js — läuft auf console.html (eigener Extension-Tab)

const connectionStatus = document.getElementById("connection-status");
const liveSignal = document.getElementById("live-signal");

const addMappingBtn = document.getElementById("add-mapping-btn");
const mappingForm = document.getElementById("mapping-form");
const cancelMappingBtn = document.getElementById("cancel-mapping-btn");
const saveMappingBtn = document.getElementById("save-mapping-btn");

const learnMidiBtn = document.getElementById("learn-midi-btn");
const learnedMidiEl = document.getElementById("learned-midi");

const toggleBtns = document.querySelectorAll(".toggle-btn");
const actionTextPanel = document.getElementById("action-text-panel");
const actionKeysPanel = document.getElementById("action-keys-panel");
const actionTextInput = document.getElementById("action-text-input");
const learnKeysBtn = document.getElementById("learn-keys-btn");
const learnedKeysEl = document.getElementById("learned-keys");

const mappingListEl = document.getElementById("mapping-list");
const emptyHint = document.getElementById("empty-hint");

let midiAccess = null;
let isLearningMidi = false;
let isLearningKeys = false;
let learnedMidi = null;   // { note, channel }
let learnedKeys = null;   // { ctrl, shift, alt, meta, key, code }
let currentActionType = "text";
let editingId = null;     // id des Mappings, falls im Edit-Modus

// ---------- MIDI Verbindung ----------

function noteLabel(midi) {
  return `Note ${midi.note} · Kanal ${midi.channel}`;
}

function attachInputs(access) {
  const inputs = Array.from(access.inputs.values());
  inputs.forEach((input) => {
    input.onmidimessage = handleMidiMessage;
  });

  if (inputs.length === 0) {
    connectionStatus.textContent = "Kein MIDI-Gerät gefunden. Controller anschließen und Seite neu laden.";
    connectionStatus.className = "status error";
  } else {
    connectionStatus.textContent = `Verbunden: ${inputs.map((i) => i.name).join(", ")}`;
    connectionStatus.className = "status connected";
  }
}

async function initMidi() {
  if (!navigator.requestMIDIAccess) {
    connectionStatus.textContent = "Dieser Browser unterstützt keine Web-MIDI-API.";
    connectionStatus.className = "status error";
    return;
  }
  try {
    midiAccess = await navigator.requestMIDIAccess({ sysex: false });
    attachInputs(midiAccess);
    midiAccess.onstatechange = () => attachInputs(midiAccess);
  } catch (e) {
    connectionStatus.textContent = "MIDI-Zugriff verweigert. Bitte Berechtigung erlauben und Seite neu laden.";
    connectionStatus.className = "status error";
  }
}

async function handleMidiMessage(event) {
  const [statusByte, note, velocity] = event.data;
  const command = statusByte >> 4;
  const channel = (statusByte & 0x0f) + 1;

  // Nur Note-On mit Velocity > 0 zählt als "Tastendruck"
  const isNoteOn = command === 0x9 && velocity > 0;
  if (!isNoteOn) return;

  liveSignal.textContent = `Note ${note} · Kanal ${channel} · Velocity ${velocity}`;

  if (isLearningMidi) {
    learnedMidi = { note, channel };
    learnedMidiEl.textContent = `Erkannt: ${noteLabel(learnedMidi)}`;
    learnMidiBtn.textContent = "🎧 Warte auf MIDI-Signal…";
    isLearningMidi = false;
    updateSaveButtonState();
    return;
  }

  // Live-Trigger: passende Zuordnung suchen und auslösen
  const { mappings = [] } = await chrome.storage.local.get("mappings");
  const match = mappings.find((m) => m.midi.note === note && m.midi.channel === channel);
  if (match) {
    chrome.runtime.sendMessage({ type: "TRIGGER_ACTION", action: match.action });
  }
}

// ---------- Formular: MIDI lernen ----------

learnMidiBtn.addEventListener("click", () => {
  isLearningMidi = true;
  learnMidiBtn.textContent = "🎧 Höre zu… jetzt Taste drücken";
  learnedMidiEl.textContent = "";
});

// ---------- Formular: Aktionstyp umschalten ----------

toggleBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    toggleBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentActionType = btn.dataset.actionType;
    actionTextPanel.classList.toggle("hidden", currentActionType !== "text");
    actionKeysPanel.classList.toggle("hidden", currentActionType !== "keys");
    updateSaveButtonState();
  });
});

// ---------- Formular: Tastenkombination lernen ----------

function keyComboLabel(combo) {
  const parts = [];
  if (combo.ctrl) parts.push("Strg");
  if (combo.shift) parts.push("Shift");
  if (combo.alt) parts.push("Alt");
  if (combo.meta) parts.push("Cmd");
  parts.push(combo.key.length === 1 ? combo.key.toUpperCase() : combo.key);
  return parts.join(" + ");
}

function onKeydownCapture(e) {
  const modifierOnlyKeys = ["Control", "Shift", "Alt", "Meta"];
  if (modifierOnlyKeys.includes(e.key)) return; // warten auf echte Taste
  e.preventDefault();
  learnedKeys = {
    ctrl: e.ctrlKey,
    shift: e.shiftKey,
    alt: e.altKey,
    meta: e.metaKey,
    key: e.key,
    code: e.code
  };
  learnedKeysEl.textContent = `Erkannt: ${keyComboLabel(learnedKeys)}`;
  learnKeysBtn.textContent = "⌨️ Tastenkombination aufnehmen";
  document.removeEventListener("keydown", onKeydownCapture, true);
  isLearningKeys = false;
  updateSaveButtonState();
}

learnKeysBtn.addEventListener("click", () => {
  if (isLearningKeys) return;
  isLearningKeys = true;
  learnKeysBtn.textContent = "⌨️ Höre zu… jetzt Tasten drücken";
  learnedKeysEl.textContent = "";
  document.addEventListener("keydown", onKeydownCapture, true);
});

// ---------- Formular öffnen / schließen ----------

function resetForm() {
  editingId = null;
  learnedMidi = null;
  learnedKeys = null;
  isLearningMidi = false;
  isLearningKeys = false;
  currentActionType = "text";
  learnMidiBtn.textContent = "🎧 Warte auf MIDI-Signal…";
  learnKeysBtn.textContent = "⌨️ Tastenkombination aufnehmen";
  learnedMidiEl.textContent = "";
  learnedKeysEl.textContent = "";
  actionTextInput.value = "";
  toggleBtns.forEach((b) => b.classList.remove("active"));
  document.querySelector('[data-action-type="text"]').classList.add("active");
  actionTextPanel.classList.remove("hidden");
  actionKeysPanel.classList.add("hidden");
  updateSaveButtonState();
}

function updateSaveButtonState() {
  const hasMidi = !!learnedMidi;
  const hasAction = currentActionType === "text"
    ? actionTextInput.value.trim().length > 0
    : !!learnedKeys;
  saveMappingBtn.disabled = !(hasMidi && hasAction);
}

actionTextInput.addEventListener("input", updateSaveButtonState);

addMappingBtn.addEventListener("click", () => {
  resetForm();
  mappingForm.classList.remove("hidden");
});

cancelMappingBtn.addEventListener("click", () => {
  mappingForm.classList.add("hidden");
  resetForm();
});

// ---------- Speichern ----------

saveMappingBtn.addEventListener("click", async () => {
  if (!learnedMidi) return;

  const action = currentActionType === "text"
    ? { type: "text", text: actionTextInput.value.trim() }
    : { type: "keys", combo: learnedKeys };

  const { mappings = [] } = await chrome.storage.local.get("mappings");

  if (editingId) {
    const idx = mappings.findIndex((m) => m.id === editingId);
    if (idx !== -1) mappings[idx] = { ...mappings[idx], midi: learnedMidi, action };
  } else {
    mappings.push({ id: Date.now().toString(), midi: learnedMidi, action });
  }

  await chrome.storage.local.set({ mappings });
  mappingForm.classList.add("hidden");
  resetForm();
  renderMappings();
});

// ---------- Liste rendern ----------

function actionSummary(action) {
  if (action.type === "text") {
    const preview = action.text.length > 50 ? action.text.slice(0, 50) + "…" : action.text;
    return `📝 „${preview}“`;
  }
  return `⌨️ ${keyComboLabel(action.combo)}`;
}

async function renderMappings() {
  const { mappings = [] } = await chrome.storage.local.get("mappings");
  mappingListEl.innerHTML = "";
  emptyHint.style.display = mappings.length ? "none" : "block";

  mappings.forEach((m) => {
    const li = document.createElement("li");

    const info = document.createElement("div");
    info.className = "m-info";
    const summary = document.createElement("div");
    summary.textContent = actionSummary(m.action);
    const trigger = document.createElement("div");
    trigger.className = "m-trigger";
    trigger.textContent = noteLabel(m.midi);
    info.appendChild(summary);
    info.appendChild(trigger);

    const actions = document.createElement("div");
    actions.className = "m-actions";

    const testBtn = document.createElement("button");
    testBtn.textContent = "▶️ Testen";
    testBtn.title = "Aktion sofort im aktiven Tab testen";
    testBtn.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "TRIGGER_ACTION", action: m.action });
    });

    const editBtn = document.createElement("button");
    editBtn.textContent = "✏️";
    editBtn.title = "Bearbeiten";
    editBtn.addEventListener("click", () => {
      resetForm();
      editingId = m.id;
      learnedMidi = m.midi;
      learnedMidiEl.textContent = `Erkannt: ${noteLabel(m.midi)}`;
      if (m.action.type === "text") {
        currentActionType = "text";
        actionTextInput.value = m.action.text;
      } else {
        currentActionType = "keys";
        learnedKeys = m.action.combo;
        learnedKeysEl.textContent = `Erkannt: ${keyComboLabel(m.action.combo)}`;
        toggleBtns.forEach((b) => b.classList.remove("active"));
        document.querySelector('[data-action-type="keys"]').classList.add("active");
        actionTextPanel.classList.add("hidden");
        actionKeysPanel.classList.remove("hidden");
      }
      updateSaveButtonState();
      mappingForm.classList.remove("hidden");
      mappingForm.scrollIntoView({ behavior: "smooth" });
    });

    const delBtn = document.createElement("button");
    delBtn.textContent = "🗑️";
    delBtn.className = "danger";
    delBtn.title = "Löschen";
    delBtn.addEventListener("click", async () => {
      const { mappings = [] } = await chrome.storage.local.get("mappings");
      const updated = mappings.filter((x) => x.id !== m.id);
      await chrome.storage.local.set({ mappings: updated });
      renderMappings();
    });

    actions.appendChild(testBtn);
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(info);
    li.appendChild(actions);
    mappingListEl.appendChild(li);
  });
}

// ---------- Init ----------

initMidi();
renderMappings();
