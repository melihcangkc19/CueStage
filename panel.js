"use strict";

const $ = id => document.getElementById(id);
const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d", { alpha: false });
const bridge = message => window.webkit.messageHandlers.desk.postMessage(message);
const now = () => performance.now() / 1000;
const two = number => String(number).padStart(2, "0");

let english = false;
let cues = [];
let active;
let queued;
let edited;
let baseline = 0;
let startedAt = null;
let message = "";
let blackout = false;
let ndi = "off";
let receivers = 0;
let api = false;
let outputKey = "";
let stateKey = "";
let renderKey = "";

const copy = (turkish, englishText) => english ? englishText : turkish;
const setting = id => $(id).selectedIndex;
const remaining = () => baseline - (startedAt === null ? 0 : now() - startedAt);

function format(seconds) {
  const rounded = seconds < 0 ? Math.floor(-seconds) : Math.ceil(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = two(Math.floor(rounded / 60) % 60);
  return (seconds < 0 ? "+" : "") + (hours ? hours + ":" : "") + minutes + ":" + two(rounded % 60);
}

function boot(apiAvailable, ndiAvailable, saved) {
  api = apiAvailable;
  ndi = ndiAvailable ? "off" : "unavailable";
  english = saved?.en ?? !navigator.language.startsWith("tr");
  const initial = [
    [copy("Açılış", "Opening"), 300],
    [copy("Ana konuşma", "Keynote"), 1200],
    [copy("Panel", "Panel discussion"), 1800],
    [copy("Soru ve cevap", "Q & A"), 600],
    [copy("Kapanış", "Closing"), 300]
  ];
  const stored = Array.isArray(saved?.cues) ? saved.cues.filter(cue =>
    Array.isArray(cue) && typeof cue[0] === "string" &&
    Number.isInteger(cue[1]) && cue[1] > 0 && cue[1] <= 35999
  ) : [];
  cues = (stored.length ? stored : initial).map(([title, duration]) => ({title, duration}));
  $("layout").selectedIndex = [0, 1, 2].includes(saved?.layout) ? saved.layout : 0;
  $("mode").selectedIndex = [0, 1, 2].includes(saved?.mode) ? saved.mode : 0;
  $("warning").value = Number(saved?.warning) || 60;
  $("step").value = [5, 15, 30, 60].includes(saved?.step) ? saved.step : 30;
  load(cues[0]);
  localize();
  setInterval(tick, 100);
}

function save() {
  bridge({save: JSON.stringify({
    en: english,
    cues: cues.map(({title, duration}) => [title, duration]),
    layout: setting("layout"),
    mode: setting("mode"),
    warning: Number($("warning").value),
    step: Number($("step").value)
  })});
  renderKey = "";
  tick();
}

function localize() {
  document.documentElement.lang = english ? "en" : "tr";
  document.querySelectorAll("[data-copy]").forEach(element => {
    element.textContent = element.dataset.copy.split("|")[Number(english)];
  });
  $("language").textContent = english ? "TR" : "EN";
  $("add").title = copy("Bölüm ekle", "Add cue");
  $("add").setAttribute("aria-label", $("add").title);
  $("message").placeholder = copy("Konuşmacıya mesaj yaz…", "Write to the speaker…");
  $("api").textContent = api ? copy("Companion · Yerel 47822", "Companion · Local 47822") :
    copy("Companion · Port kullanımda", "Companion · Port in use");
  renderKey = "";
  renderCues();
  tick();
}

function adjacent(cue, direction = 1) {
  return cues[cues.indexOf(cue) + direction];
}

function load(cue, start = false, elapsed = 0) {
  if (!cue) return;
  const isReset = cue === active;
  active = cue;
  message = "";
  baseline = cue.duration - elapsed;
  startedAt = start ? now() : null;
  if (!isReset) queued = adjacent(cue);
  renderCues();
  tick(false);
}

function queue(cue) {
  queued = cue === active ? adjacent(active) : cue;
  renderCues();
  tick();
}

function renderCues() {
  $("total").textContent = cues.length + copy(" bölüm · ", " cues · ") +
    format(cues.reduce((sum, cue) => sum + cue.duration, 0));
  $("cues").replaceChildren();
  for (const cue of cues) {
    const row = document.createElement("li");
    row.className = "cue-row";
    if (cue === active) row.classList.add("current");
    if (cue === queued) row.classList.add("queued");
    const select = document.createElement("button");
    select.type = "button";
    select.className = "cue-select";
    select.title = cue.title;
    const label = document.createElement("span");
    label.className = "cue-label";
    const title = document.createElement("span");
    title.className = "cue-title";
    title.textContent = cue.title;
    label.append(title);
    if (cue === active || cue === queued) {
      const tag = document.createElement("span");
      tag.className = "cue-tag";
      tag.textContent = cue === active ? copy("AKTİF", "ACTIVE") : copy("HAZIR", "QUEUED");
      label.append(tag);
    }
    const duration = document.createElement("span");
    duration.className = "cue-duration";
    duration.textContent = format(cue.duration);
    select.append(label, duration);
    select.onclick = () => queue(cue);
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "cue-edit";
    edit.textContent = "•••";
    edit.setAttribute("aria-label", copy("Düzenle ", "Edit ") + cue.title);
    edit.onclick = () => openEditor(cue);
    row.append(select, edit);
    row.draggable = true;
    row.ondragstart = event => event.dataTransfer.setData("application/x-cuestage-cue", String(cues.indexOf(cue)));
    row.ondragover = event => {
      if (!event.dataTransfer.types.includes("application/x-cuestage-cue")) return;
      event.preventDefault();
      row.classList.add("drop");
    };
    row.ondragleave = () => row.classList.remove("drop");
    row.ondrop = event => {
      event.preventDefault();
      row.classList.remove("drop");
      const source = event.dataTransfer.getData("application/x-cuestage-cue");
      if (!source || !cues[Number(source)]) return;
      const destination = cues.indexOf(cue);
      cues.splice(destination, 0, cues.splice(Number(source), 1)[0]);
      if (!queued) queued = adjacent(active);
      renderCues();
      save();
    };
    $("cues").append(row);
  }
  $("queued-name").textContent = queued?.title ?? copy("Bölüm seçilmedi", "No cue queued");
  $("queued-time").textContent = queued ? format(queued.duration) : "";
  $("take").disabled = $("take-paused").disabled = !queued;
}

function openEditor(cue) {
  edited = cue;
  $("editor-title").textContent = cue ? copy("Bölümü düzenle", "Edit cue") : copy("Bölüm ekle", "Add cue");
  $("title-field").value = cue?.title ?? "";
  $("minutes").value = Math.floor((cue?.duration ?? 300) / 60);
  $("seconds").value = (cue?.duration ?? 300) % 60;
  $("cue-error").textContent = "";
  $("delete").hidden = $("duplicate").hidden = !cue;
  $("delete").disabled = cues.length === 1 || cue === active;
  $("editor").showModal();
  $("title-field").focus();
}

function finishEdit() {
  $("editor").close();
  renderCues();
  save();
}

function storeCue(event) {
  event.preventDefault();
  const title = $("title-field").value.trim();
  const duration = Number($("minutes").value) * 60 + Number($("seconds").value);
  if (!title || duration < 1) {
    $("cue-error").textContent = copy("Başlık ve en az 1 saniye gir.", "Enter a title and at least one second.");
    return;
  }
  if (edited) {
    if (edited === active && startedAt === null && baseline === active.duration) baseline = duration;
    Object.assign(edited, {title, duration});
  } else {
    const cue = {title, duration};
    cues.push(cue);
    if (!queued) queued = cue;
  }
  finishEdit();
}

function adjust(delta) {
  baseline += delta;
  tick();
}

function act(command) {
  if (!active) return;
  switch (command) {
    case "toggle":
      return act(startedAt === null ? "start" : "pause");
    case "start":
      if (startedAt === null) {
        if (baseline <= 0 && setting("mode")) baseline = active.duration;
        startedAt = now();
      }
      break;
    case "pause":
      baseline = remaining();
      startedAt = null;
      break;
    case "reset":
      return load(active);
    case "next":
      return load(adjacent(active));
    case "prev":
      return load(adjacent(active, -1));
    case "take":
      return load(queued, true);
    case "plus":
      return adjust(30);
    case "minus":
      return adjust(-30);
    case "clear":
      message = "";
      break;
    case "black":
      blackout = !blackout;
      break;
  }
  tick();
}

function ndiStatus(status, connections = 0) {
  ndi = status;
  receivers = connections;
  tick();
}

function sendMessage(event) {
  event.preventDefault();
  const draft = $("message").value.trim();
  if (draft) {
    message = draft;
    $("message").value = "";
    tick();
  }
}

function selectView(showOutput) {
  $("clock-view").hidden = showOutput;
  $("output-view").hidden = !showOutput;
  $("timer-view").setAttribute("aria-pressed", !showOutput);
  $("stage-view").setAttribute("aria-pressed", showOutput);
}

function renderTimer(clock, seconds, value, running) {
  const tone = seconds <= 10 ? "urgent" : seconds <= Number($("warning").value) ? "warning" : running ? "running" : "ready";
  const ink = {urgent: "var(--red)", warning: "var(--amber)", running: "var(--blue)", ready: "var(--blue)"}[tone];
  $("wall").textContent = clock;
  const key = JSON.stringify([active.title, value, running, blackout, message, ndi, receivers, tone, $("step").value, seconds <= 0]);
  if (renderKey === key) return;
  renderKey = key;
  $("cue-name").textContent = active.title;
  $("digits").textContent = value;
  $("digits").style.color = ink;
  $("progress-fill").style.background = ink;
  $("progress-fill").style.width = Math.max(0, Math.min(100, seconds * 100 / active.duration)) + "%";
  $("remaining-label").textContent = seconds < 0 ? copy("Süre aşımı", "Overtime") : copy("Kalan süre", "Time remaining");
  $("end").textContent = seconds > 0 && running ? copy("Bitiş ", "Ends ") +
    new Date(Date.now() + seconds * 1000).toTimeString().slice(0, 8) : "";
  $("transport").textContent = running ? copy("Ⅱ Duraklat", "Ⅱ Pause") : copy("▶ Başlat", "▶ Start");
  $("status").dataset.tone = tone;
  $("status").textContent = seconds < 0 ? copy("Süre aşıldı", "Overtime") :
    running ? copy("● Çalışıyor", "● Running") : seconds === 0 ? copy("Süre bitti", "Time up") : copy("Beklemede", "Standby");
  $("minus").textContent = "−" + $("step").value + " s";
  $("plus").textContent = "+" + $("step").value + " s";
  $("ndi").textContent = ndi === "on" ? copy("Kapat", "Stop") : copy("Aç", "Start");
  $("ndi").disabled = ["unavailable", "starting", "stopping"].includes(ndi);
  $("ndi").setAttribute("aria-pressed", ndi === "on");
  $("ndi-state").textContent = {
    on: "1080p25 · " + receivers + copy(" alıcı", " connected"),
    off: copy("Kapalı", "Off"),
    unavailable: copy("NDI runtime gerekli", "NDI runtime required"),
    starting: copy("Başlatılıyor…", "Starting…"),
    stopping: copy("Kapatılıyor…", "Stopping…"),
    failed: copy("Açılamadı · Tekrar dene", "Failed · Retry")
  }[ndi];
  $("blackout").textContent = blackout ? copy("Karartmayı kaldır", "Restore video") : copy("Çıkışı karart", "Blackout");
  $("blackout").setAttribute("aria-pressed", blackout);
  $("message-state").textContent = message ? copy("Sahnede · ", "On stage · ") + message : copy("Sahnede mesaj yok", "No stage message");
  $("clear").disabled = !message;
}

function drawOutput(clock, seconds, value) {
  const layout = setting("layout");
  const tone = seconds <= 10 ? "#ff8196" : seconds <= Number($("warning").value) ? "#ffcc85" : "#f3f7ff";
  const output = layout === 2 ? clock : value;
  const key = blackout ? "black" : JSON.stringify([layout, active.title, tone, output, message, active.duration]);
  if (outputKey === key) return;
  outputKey = key;
  context.fillStyle = "#000000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (!blackout) {
    context.textAlign = "center";
    context.textBaseline = "middle";
    if (layout === 0) writeLine(active.title, 76, 152, "#bbd1ec");
    writeLine(output, 470, message ? 480 : 536, layout === 2 ? "#ffffff" : tone, true);
    if (message) {
      context.fillStyle = "#172841";
      context.fillRect(108, 745, 1704, 179);
      writeLine(message, 91, 839, "#ffffff");
    }
    if (layout === 0) {
      context.fillStyle = "#273549";
      context.fillRect(108, 986, 1704, 10);
      context.fillStyle = tone;
      context.fillRect(108, 986, 1704 * Math.max(0, Math.min(1, seconds / active.duration)), 10);
    }
  }
  bridge({frame: canvas.toDataURL().split(",")[1]});
}

function writeLine(text, size, y, color, timer = false) {
  const family = timer ? '"Helvetica Neue", sans-serif' : "-apple-system, sans-serif";
  context.fillStyle = color;
  context.font = "600 " + size + "px " + family;
  const width = context.measureText(text).width;
  if (width > 1590) context.font = "600 " + Math.floor(size * 1590 / width) + "px " + family;
  context.fillText(text, 960, y);
}

function tick(advance = true) {
  if (!active) return;
  let seconds = remaining();
  const mode = setting("mode");
  if (advance && mode === 2 && startedAt !== null) {
    while (seconds <= 0 && queued) {
      load(queued, true, -seconds);
      seconds = remaining();
    }
  }
  if (advance && mode > 0 && seconds <= 0) {
    baseline = seconds = 0;
    startedAt = null;
  }
  const clock = new Date().toTimeString().slice(0, 8);
  const value = format(seconds);
  const running = startedAt !== null;
  renderTimer(clock, seconds, value, running);
  drawOutput(clock, seconds, value);
  const state = JSON.stringify({
    cue: cues.indexOf(active) + 1,
    title: active.title,
    time: value,
    running,
    blackout,
    ndi: ndi === "on",
    receivers,
    queued: queued?.title ?? null,
    message
  });
  if (state !== stateKey) {
    stateKey = state;
    bridge({state});
  }
}

$("transport").onclick = () => act("toggle");
$("reset").onclick = () => {
  if (startedAt === null || confirm(copy("Aktif sayaç sıfırlansın mı?", "Reset the active timer?"))) act("reset");
};
$("take").onclick = () => act("take");
$("take-paused").onclick = () => load(queued);
$("minus").onclick = () => adjust(-Number($("step").value));
$("plus").onclick = () => adjust(Number($("step").value));
$("blackout").onclick = () => act("black");
$("clear").onclick = () => act("clear");
$("add").onclick = () => openEditor();
$("cue-form").onsubmit = storeCue;
$("cancel-edit").onclick = () => $("editor").close();
$("duplicate").onclick = () => {
  const cue = {...edited};
  cues.splice(cues.indexOf(edited) + 1, 0, cue);
  queued = cue;
  finishEdit();
};
$("delete").onclick = () => {
  if (edited === active) return;
  if (!confirm(copy("Bu bölüm silinsin mi?", "Delete this cue?"))) return;
  cues.splice(cues.indexOf(edited), 1);
  if (edited === queued) queued = adjacent(active);
  finishEdit();
};
document.querySelectorAll("[data-minutes]").forEach(button => {
  button.onclick = () => {
    $("minutes").value = button.dataset.minutes;
    $("seconds").value = 0;
  };
});
$("language").onclick = () => {
  english = !english;
  localize();
  save();
};
$("message-form").onsubmit = sendMessage;
document.querySelectorAll("[data-preset]").forEach(button => {
  button.onclick = () => {
    $("message").value = button.textContent;
    $("message").focus();
  };
});
$("timer-view").onclick = () => selectView(false);
$("stage-view").onclick = () => selectView(true);
$("open-stage").onclick = () => bridge({stage: true});
$("ndi").onclick = () => {
  const start = ndi !== "on";
  ndiStatus(start ? "starting" : "stopping");
  bridge({ndi: start});
};
$("open-settings").onclick = () => $("settings").showModal();
$("close-settings").onclick = () => $("settings").close();
for (const id of ["layout", "mode", "step"]) $(id).onchange = save;
$("warning").onchange = () => {
  $("warning").value = Math.max(11, Math.min(600, Number($("warning").value)));
  save();
};
document.addEventListener("keydown", event => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey ||
      document.querySelector("dialog[open]") || event.target.matches("input,select,button,summary")) return;
  if (event.code === "Space" || event.key === "Enter" || event.key === "Escape") {
    event.preventDefault();
    act(event.code === "Space" ? "toggle" : event.key === "Enter" ? "take" : "clear");
  }
});
bridge({ready: true});
