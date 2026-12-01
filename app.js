const STORAGE_HISTORY_KEY = "khmer_ai_video_translator_history_v1";
const STORAGE_SETTINGS_KEY = "khmer_ai_video_translator_settings_v1";

const state = {
  file: null,
  videoUrl: "",
  cues: []
};

const els = {
  videoInput: document.getElementById("videoInput"),
  btnPickVideo: document.getElementById("btnPickVideo"),
  videoMeta: document.getElementById("videoMeta"),
  sourceLang: document.getElementById("sourceLang"),
  targetLang: document.getElementById("targetLang"),
  hfSpaceUrl: document.getElementById("hfSpaceUrl"),
  btnStartTranslate: document.getElementById("btnStartTranslate"),
  progressFill: document.getElementById("progressFill"),
  progressStatus: document.getElementById("progressStatus"),
  videoPlayer: document.getElementById("videoPlayer"),
  subtitleOverlay: document.getElementById("subtitleOverlay"),
  subPos: document.getElementById("subPos"),
  subSize: document.getElementById("subSize"),
  subColor: document.getElementById("subColor"),
  cuesList: document.getElementById("cuesList"),
  btnExportSrt: document.getElementById("btnExportSrt"),
  btnExportTxt: document.getElementById("btnExportTxt"),
  historyList: document.getElementById("historyList"),
  btnClearHistory: document.getElementById("btnClearHistory")
};

function formatSrtTime(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 1000);
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

function setProgress(percent, text) {
  els.progressFill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
  els.progressStatus.textContent = text;
}

function updateSubtitleStyle() {
  els.subtitleOverlay.className = `subtitle-overlay ${els.subPos.value}`;
  els.subtitleOverlay.style.fontSize = `${els.subSize.value}px`;
  els.subtitleOverlay.style.color = els.subColor.value;
}

function syncOverlayWithVideo() {
  const t = els.videoPlayer.currentTime;
  const active = state.cues.find((c) => t >= c.start && t <= c.end);
  els.subtitleOverlay.textContent = active ? active.text : "";
}

function renderCues() {
  els.cuesList.innerHTML = "";
  if (!state.cues.length) {
    els.cuesList.innerHTML = `<div class="file-meta">មិនទាន់មាន Subtitle នៅឡើយទេ។</div>`;
    return;
  }

  state.cues.forEach((cue, idx) => {
    const div = document.createElement("div");
    div.className = "cue-item";
    div.innerHTML = `
      <div class="cue-time">#${idx + 1} • ${formatSrtTime(cue.start)} --> ${formatSrtTime(cue.end)}</div>
      <textarea rows="2" data-idx="${idx}">${cue.text}</textarea>
    `;
    const ta = div.querySelector("textarea");
    ta.addEventListener("input", (e) => {
      state.cues[idx].text = e.target.value;
      syncOverlayWithVideo();
    });
    els.cuesList.appendChild(div);
  });
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveToHistory(entry) {
  const list = getHistory();
  list.unshift(entry);
  localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(list.slice(0, 15)));
  renderHistory();
}

function renderHistory() {
  const list = getHistory();
  if (!list.length) {
    els.historyList.innerHTML = "មិនទាន់មានប្រវត្តិនៅឡើយទេ។";
    return;
  }

  els.historyList.innerHTML = "";
  list.forEach((item) => {
    const row = document.createElement("div");
    row.className = "history-item";
    row.innerHTML = `
      <div>
        <div class="history-title">${item.name}</div>
        <div class="history-sub">${item.date} • ${item.cues.length} បន្ទាត់</div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" style="width:auto;">ផ្ទុក Sub</button>
    `;
    row.querySelector("button").addEventListener("click", () => {
      state.cues = item.cues.map((c) => ({ ...c }));
      renderCues();
      syncOverlayWithVideo();
      setProgress(100, `បានផ្ទុក Subtitle ពីប្រវត្តិ៖ ${item.name}`);
    });
    els.historyList.appendChild(row);
  });
}

function saveSettings() {
  localStorage.setItem(
    STORAGE_SETTINGS_KEY,
    JSON.stringify({
      sourceLang: els.sourceLang.value,
      hfSpaceUrl: els.hfSpaceUrl.value.trim(),
      subPos: els.subPos.value,
      subSize: els.subSize.value,
      subColor: els.subColor.value
    })
  );
}

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_SETTINGS_KEY) || "{}");
    if (s.sourceLang) els.sourceLang.value = s.sourceLang;
    if (s.hfSpaceUrl) els.hfSpaceUrl.value = s.hfSpaceUrl;
    if (s.subPos) els.subPos.value = s.subPos;
    if (s.subSize) els.subSize.value = s.subSize;
    if (s.subColor) els.subColor.value = s.subColor;
  } catch {}
  updateSubtitleStyle();
}

function buildSampleCues(durationSec) {
  const dur = Math.max(8, Math.min(60, Math.floor(durationSec || 15)));
  const step = Math.max(2.5, dur / 4);
  const lines = [
    "សូមស្វាគមន៍មកកាន់ KHMER AI VIDEO TRANSLATOR",
    "ប្រព័ន្ធបកប្រែសំឡេង និងបង្កើត Subtitle ភាសាខ្មែរ",
    "អ្នកអាចចុចកែសម្រួលអត្ថបទខ្មែរដោយផ្ទាល់នៅខាងក្រោម",
    "រួចទាញយកជា File .SRT ឬ .TXT បានភ្លាមៗ"
  ];
  return lines.map((text, i) => ({
    start: Number((i * step).toFixed(2)),
    end: Number(((i + 1) * step - 0.2).toFixed(2)),
    text
  }));
}

async function runTranslation() {
  if (!state.file) return;
  saveSettings();
  els.btnStartTranslate.disabled = true;

  try {
    setProgress(20, "កំពុងរៀបចំវីដេអូសម្រាប់ដំណើរការ...");
    const duration = els.videoPlayer.duration || 15;
    const spaceUrl = els.hfSpaceUrl.value.trim();

    if (spaceUrl) {
      setProgress(55, "កំពុងផ្ញើទៅកាន់ Hugging Face AI Backend...");
      const formData = new FormData();
      formData.append("file", state.file);
      formData.append("source_lang", els.sourceLang.value);
      formData.append("target_lang", els.targetLang.value);

      const cleanUrl = spaceUrl.replace(/\/+$/, "");
      const res = await fetch(`${cleanUrl}/api/translate`, {
        method: "POST",
        body: formData
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (Array.isArray(data.cues) && data.cues.length) {
        state.cues = data.cues;
      } else {
        state.cues = buildSampleCues(duration);
      }
    } else {
      setProgress(65, "កំពុងបង្កើត Subtitle គំរូ (មិនទាន់ដាក់ Space URL)...");
      state.cues = buildSampleCues(duration);
    }

    setProgress(100, "បកប្រែរួចរាល់! អ្នកអាចកែសម្រួល និងទាញយក Subtitle បាន។");
    renderCues();
    syncOverlayWithVideo();

    saveToHistory({
      name: state.file.name,
      date: new Date().toLocaleString("km-KH"),
      cues: state.cues.map((c) => ({ ...c }))
    });
  } catch (err) {
    state.cues = buildSampleCues(els.videoPlayer.duration || 15);
    renderCues();
    setProgress(100, `AI Server មិនទាន់ឆ្លើយតប (${err.message}) — បានបង្ហាញ Subtitle គំរូជំនួស។`);
  } finally {
    els.btnStartTranslate.disabled = false;
  }
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportSrt() {
  if (!state.cues.length) {
    alert("មិនទាន់មាន Subtitle សម្រាប់ទាញយកទេ។");
    return;
  }
  const srt = state.cues
    .map((c, i) => `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text.trim()}\n`)
    .join("\n");
  const baseName = (state.file?.name || "khmer_subtitle").replace(/\.[^/.]+$/, "");
  downloadTextFile(`${baseName}_km.srt`, srt);
}

function exportTxt() {
  if (!state.cues.length) {
    alert("មិនទាន់មានអត្ថបទសម្រាប់ទាញយកទេ។");
    return;
  }
  const txt = state.cues.map((c) => c.text.trim()).join("\n");
  const baseName = (state.file?.name || "khmer_subtitle").replace(/\.[^/.]+$/, "");
  downloadTextFile(`${baseName}_km.txt`, txt);
}

els.btnPickVideo.addEventListener("click", () => els.videoInput.click());

els.videoInput.addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  state.file = file;
  if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
  state.videoUrl = URL.createObjectURL(file);
  els.videoPlayer.src = state.videoUrl;

  const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
  els.videoMeta.textContent = `បានជ្រើសរើស៖ ${file.name} (${sizeMb} MB)`;
  els.btnStartTranslate.disabled = false;
  setProgress(10, "វីដេអូរួចរាល់សម្រាប់ចាប់ផ្តើមបកប្រែ។");
});

els.btnStartTranslate.addEventListener("click", runTranslation);
els.videoPlayer.addEventListener("timeupdate", syncOverlayWithVideo);
els.subPos.addEventListener("change", () => {
  updateSubtitleStyle();
  saveSettings();
});
els.subSize.addEventListener("change", () => {
  updateSubtitleStyle();
  saveSettings();
});
els.subColor.addEventListener("input", () => {
  updateSubtitleStyle();
  saveSettings();
});
els.btnExportSrt.addEventListener("click", exportSrt);
els.btnExportTxt.addEventListener("click", exportTxt);
els.btnClearHistory.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_HISTORY_KEY);
  renderHistory();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./app.js").catch(() => {});
  });
}

loadSettings();
renderCues();
renderHistory();
