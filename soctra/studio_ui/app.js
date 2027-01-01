/* Soctra Studio — Mode 8: Voice Studio (vanilla JS, zero external deps) */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const state = {
    capabilities: null,
    presetDefaults: {},
    gradientPresets: [],
    modesCatalog: [],
    project: null,
    segments: [],
    style: {
      preset: "bold_tiktok",
      font_family: "Inter",
      font_size: 62,
      font_weight: 800,
      text_color: "#FFFFFF",
      highlight_color: "#FACC15",
      outline_color: "#111318",
      outline_width: 4,
      shadow_depth: 2,
      position: "bottom",
      max_words_per_caption: 5,
      background_enabled: false,
      background_color: "#111318",
      background_opacity: 0.72,
      animation: "highlight",
      direction: "auto",
    },
    background: {
      kind: "gradient",
      color: "#0F172A",
      gradient_from: "#0F172A",
      gradient_to: "#1E3A8A",
      gradient_angle: 160,
      media_path: null,
      soctra_theme: "paper_grid",
    },
    selectedWord: null, // {segId, index}
    lastRenderedSegId: undefined,
    playingSegId: null,
    safeZones: false,
    activeTab: "gradient",
    pollTimer: null,
    saveTimer: null,
    saving: false,
    dirty: false,
  };

  const STAGE_LABELS = {
    loading_audio: "Loading audio",
    transcribing: "Transcribing speech",
    aligning_words: "Aligning words",
    preparing_captions: "Preparing captions",
    ready: "Ready for editing",
    preparing_render: "Preparing render",
    rendering_video: "Rendering video",
    encoding_mp4: "Encoding MP4",
    done: "Done",
  };

  const TRANSCRIBE_STAGES = ["loading_audio", "transcribing", "aligning_words", "preparing_captions", "ready"];
  const EXPORT_STAGES = ["preparing_render", "rendering_video", "encoding_mp4", "done"];

  // ---------- Utilities ----------
  function showError(msg) {
    $("error-text").textContent = msg || "Something went wrong.";
    $("error-banner").classList.remove("hidden");
  }
  function clearError() {
    $("error-banner").classList.add("hidden");
  }
  function showWarning(msg) {
    const el = $("warning-banner");
    if (!msg) {
      el.classList.add("hidden");
      return;
    }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function fmtTime(sec) {
    sec = Math.max(0, Number(sec) || 0);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toFixed(2).padStart(5, "0")}`;
  }

  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function isRtlText(text) {
    return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text || "");
  }

  function hexToRgba(hex, opacity) {
    const c = (hex || "#111318").replace("#", "");
    const full = c.length === 3 ? c.split("").map((x) => x + x).join("") : c;
    const n = parseInt(full || "111318", 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, opacity))})`;
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, opts);
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  // ---------- Runtime & Capabilities ----------
  async function loadCapabilities() {
    try {
      const data = await api("/api/capabilities");
      state.capabilities = data.capabilities;
      state.presetDefaults = data.caption_preset_defaults || {};
      state.gradientPresets = data.background_gradient_presets || [];
      state.modesCatalog = data.modes_catalog || [];
      if (!state.project) {
        if (state.presetDefaults.bold_tiktok) {
          state.style = Object.assign({}, state.presetDefaults.bold_tiktok);
        }
        syncStyleControlsFromState();
        syncBackgroundUI();
        renderPreviewStatic();
      }
      renderRuntimePills();
      renderModesCatalog();
      renderGradientPresets();
    } catch (err) {
      showError(err.message);
    }
  }

  function renderRuntimePills() {
    const c = state.capabilities;
    if (!c) return;
    const dev = c.cuda_available ? "GPU (CUDA)" : "CPU";
    const fw = c.faster_whisper ? "faster-whisper ✓" : "faster-whisper missing";
    const wx = c.whisperx ? "whisperx ✓" : "whisperx off (fallback)";
    const ff = c.ffmpeg ? "ffmpeg ✓" : "ffmpeg missing";
    const txt = `${dev} · ${fw} · ${wx} · ${ff}`;
    const top = $("runtime-pill-top");
    top.textContent = txt;
    top.className = "runtime-pill " + (c.faster_whisper && c.ffmpeg ? "ok" : "warn");

    const pill = $("runtime-pill");
    pill.textContent = `Device: ${dev} · Recommended model: ${c.recommended_model}`;
    pill.className = "runtime-pill " + (c.faster_whisper && c.ffmpeg ? "ok" : "warn");
    $("model-cache-hint").textContent = c.faster_whisper
      ? "Models download once to your local HuggingFace cache on first use."
      : "faster-whisper is not installed. Run: pip install faster-whisper";
    $("whisperx-checkbox").disabled = !c.whisperx;
    if (!c.whisperx) {
      $("whisperx-checkbox").checked = false;
    }
  }

  function renderModesCatalog() {
    const wrap = $("mode-list");
    wrap.innerHTML = "";
    (state.modesCatalog || []).forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mode-item" + (m.id === "mode8" ? " active" : "");
      btn.innerHTML = `<span class="mode-item-title">${escapeHtml(m.label)}</span><span class="mode-item-desc">${escapeHtml(m.description)}</span>`;
      btn.addEventListener("click", () => {
        if (m.id === "mode8") {
          $("mode-drawer").classList.add("hidden");
        } else {
          clearError();
          showWarning(`${m.label} is available through Soctra's script pipeline. This Studio workspace runs Mode 8 (Voice Studio).`);
          $("mode-drawer").classList.add("hidden");
        }
      });
      wrap.appendChild(btn);
    });
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---------- Audio Upload & Waveform ----------
  function setupUpload() {
    const dz = $("dropzone");
    const input = $("audio-file-input");
    dz.addEventListener("click", () => input.click());
    dz.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") input.click();
    });
    input.addEventListener("change", () => {
      if (input.files && input.files[0]) uploadAudio(input.files[0]);
      input.value = "";
    });
    ["dragenter", "dragover"].forEach((ev) =>
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.add("dragover");
      })
    );
    ["dragleave", "drop"].forEach((ev) =>
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.remove("dragover");
      })
    );
    dz.addEventListener("drop", (e) => {
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) uploadAudio(f);
    });

    $("error-close").addEventListener("click", clearError);

    // recent projects dropdown
    $("recent-projects-select").addEventListener("change", (e) => {
      const pid = e.target.value;
      if (pid) loadProject(pid);
    });
  }

  async function refreshProjectsList() {
    try {
      const data = await api("/api/projects");
      const list = data.projects || [];
      const sel = $("recent-projects-select");
      sel.innerHTML = '<option value="">— Load a recent project —</option>';
      list.forEach((p) => {
        const opt = document.createElement("option");
        opt.value = p.project_id;
        opt.textContent = `${p.filename} (${fmtTime(p.duration)})${p.has_captions ? " · captioned" : ""}`;
        sel.appendChild(opt);
      });
      $("projects-row").classList.toggle("hidden", list.length === 0);
    } catch (_) {}
  }

  async function uploadAudio(file) {
    clearError();
    showWarning(null);
    try {
      $("generate-btn").disabled = true;
      $("transcribe-status-msg").textContent = "Uploading and probing audio…";
      const data = await api("/api/projects/upload", {
        method: "POST",
        headers: { "X-Filename": encodeURIComponent(file.name) },
        body: file,
      });
      applyProject(data.project);
      await refreshProjectsList();
      $("transcribe-status-msg").textContent = "Audio ready. Click Generate Captions to transcribe locally.";
      resetStepper("transcribe-stepper");
      resetStepper("export-stepper");
    } catch (err) {
      $("transcribe-status-msg").textContent = "Upload failed.";
      showError(err.message);
    }
  }

  async function loadProject(pid) {
    try {
      const data = await api(`/api/projects/${pid}`);
      applyProject(data.project);
      if (state.project.segments.length) {
        setStepperStage("transcribe-stepper", "ready", false);
        $("transcribe-status-msg").textContent = "Captions loaded. Ready for editing.";
      }
      if (state.project.output_video_path) {
        showExportedVideo();
      }
    } catch (err) {
      showError(err.message);
    }
  }

  function applyProject(project) {
    state.project = project;
    state.segments = (project.segments || []).map((s) => normalizeSegClient(s));
    state.style = Object.assign({}, project.style);
    state.background = Object.assign({}, project.background);
    state.lastRenderedSegId = undefined;
    state.selectedWord = null;

    // Audio element
    const audio = $("audio-element");
    audio.src = `/api/projects/${project.project_id}/audio?t=${Date.now()}`;
    audio.load();

    // Metadata chips
    const a = project.audio;
    $("audio-chips").innerHTML = [
      `<span class="chip">File <strong>${escapeHtml(a.filename)}</strong></span>`,
      `<span class="chip">Size <strong>${fmtBytes(a.size_bytes)}</strong></span>`,
      `<span class="chip">Duration <strong>${fmtTime(a.duration)}</strong></span>`,
      a.sample_rate ? `<span class="chip">Sample rate <strong>${(a.sample_rate / 1000).toFixed(1)} kHz</strong></span>` : "",
      a.channels ? `<span class="chip">Channels <strong>${a.channels}</strong></span>` : "",
      a.codec ? `<span class="chip">Codec <strong>${escapeHtml(a.codec)}</strong></span>` : "",
    ].join("");
    $("audio-meta-panel").classList.remove("hidden");

    $("generate-btn").disabled = false;
    $("section-captions").classList.remove("disabled-section");
    $("section-export").classList.remove("disabled-section");
    $("preview-play-btn").disabled = false;

    // Config fields
    setSelectValue("language-select", project.language || "auto");
    $("model-select").value = project.model_size || "small";
    $("vad-checkbox").checked = Boolean(project.vad_filter);

    syncStyleControlsFromState();
    syncBackgroundUI();
    renderSegmentsEditor();
    updateCaptionMetaLine();
    renderPreviewStatic();
    drawWaveform();

    // Restore exported video if exists
    if (project.output_video_path) {
      showExportedVideo();
    } else {
      $("export-result").classList.add("hidden");
    }

    if (project.alignment_warning) showWarning(project.alignment_warning);
  }

  function setSelectValue(id, val) {
    const el = $(id);
    if (!el) return;
    el.value = val;
  }

  function setupAudioPlayer() {
    const audio = $("audio-element");
    audio.addEventListener("play", () => {
      $("play-pause-btn").textContent = "❚❚";
      $("preview-play-btn").textContent = "Pause Recording";
    });
    audio.addEventListener("pause", () => {
      $("play-pause-btn").textContent = "▶";
      $("preview-play-btn").textContent = "Play Recording";
    });
    audio.addEventListener("ended", () => {
      $("play-pause-btn").textContent = "▶";
      $("preview-play-btn").textContent = "Play Recording";
    });

    const togglePlay = () => {
      if (!state.project) return;
      if (audio.paused) audio.play().catch(() => {});
      else audio.pause();
    };
    $("play-pause-btn").addEventListener("click", togglePlay);
    $("preview-play-btn").addEventListener("click", togglePlay);

    $("skip-back-btn").addEventListener("click", () => {
      audio.currentTime = Math.max(0, audio.currentTime - 5);
    });
    $("skip-fwd-btn").addEventListener("click", () => {
      const dur = state.project ? state.project.audio.duration : audio.duration || 0;
      audio.currentTime = Math.min(dur, audio.currentTime + 5);
    });

    $("seek-bar").addEventListener("input", (e) => {
      if (!state.project) return;
      const frac = Number(e.target.value) / 1000;
      audio.currentTime = frac * (state.project.audio.duration || 0);
      renderFrameSync();
    });

    // Waveform click to seek
    const canvas = $("waveform-canvas");
    canvas.addEventListener("click", (e) => {
      if (!state.project) return;
      const rect = canvas.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audio.currentTime = frac * (state.project.audio.duration || 0);
      drawWaveform();
      renderFrameSync();
    });

    $("safe-zone-btn").addEventListener("click", () => {
      state.safeZones = !state.safeZones;
      $("safe-zone-overlay").classList.toggle("hidden", !state.safeZones);
    });

    // Animation loop (60fps sync to audio)
    const tick = () => {
      renderFrameSync();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function drawWaveform() {
    const canvas = $("waveform-canvas");
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    if (!state.project) return;

    const dur = state.project.audio.duration || 1;
    const peaks = state.project.audio.waveform_peaks || [];
    const n = peaks.length || 120;

    // segment highlight regions
    state.segments.forEach((seg) => {
      const x1 = Math.max(0, (seg.start / dur) * W);
      const x2 = Math.min(W, (seg.end / dur) * W);
      const playing = $("audio-element").currentTime >= seg.start && $("audio-element").currentTime <= seg.end;
      ctx.fillStyle = playing ? "rgba(30,58,138,0.22)" : "rgba(30,58,138,0.07)";
      ctx.fillRect(x1, 0, Math.max(1, x2 - x1), H);
    });

    // bars
    const barW = W / n;
    for (let i = 0; i < n; i++) {
      const p = peaks[i] !== undefined ? peaks[i] : 0.1;
      const h = Math.max(4, p * (H * 0.82));
      const x = i * barW + barW * 0.18;
      const w = Math.max(2, barW * 0.64);
      const t = ((i + 0.5) / n) * dur;
      const now = $("audio-element").currentTime;
      ctx.fillStyle = t <= now ? "#1E3A8A" : "rgba(30,58,138,0.32)";
      ctx.beginPath();
      ctx.roundRect(x, (H - h) / 2, w, h, 2);
      ctx.fill();
    }

    // playhead
    const now = $("audio-element").currentTime || 0;
    const px = Math.max(0, Math.min(W, (now / dur) * W));
    ctx.strokeStyle = "#111318";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, H);
    ctx.stroke();
  }

  // ---------- Transcription & Jobs ----------
  function resetStepper(id) {
    document.querySelectorAll(`#${id} .step-item`).forEach((el) => {
      el.classList.remove("active", "done", "error");
    });
  }

  function setStepperStage(id, stage, doneFlag, isError = false) {
    const stages = id === "transcribe-stepper" ? TRANSCRIBE_STAGES : EXPORT_STAGES;
    const idx = stages.indexOf(stage);
    document.querySelectorAll(`#${id} .step-item`).forEach((el) => {
      const s = el.dataset.stage;
      const sIdx = stages.indexOf(s);
      el.classList.remove("active", "done", "error");
      if (isError && s === stage) {
        el.classList.add("error");
      } else if (doneFlag || (idx !== -1 && sIdx < idx)) {
        el.classList.add("done");
      } else if (s === stage) {
        el.classList.add("active");
      }
    });
  }

  function pollJob(jobId, kind) {
    if (state.pollTimer) clearInterval(state.pollTimer);
    state.pollTimer = setInterval(async () => {
      try {
        const data = await api(`/api/jobs/${jobId}`);
        const job = data.job;
        const stepperId = kind === "transcribe" ? "transcribe-stepper" : "export-stepper";
        const msgEl = $(kind === "transcribe" ? "transcribe-status-msg" : "export-status-msg");

        if (job.stage === "error") {
          setStepperStage(stepperId, currentStepperLastActive(stepperId), false, true);
          msgEl.textContent = job.error || "Job failed.";
          msgEl.style.color = "#B91C1C";
          clearInterval(state.pollTimer);
          state.pollTimer = null;
          $("generate-btn").disabled = false;
          $("export-btn").disabled = !state.segments.length;
          if (job.error) showError(job.error);
          return;
        }

        setStepperStage(stepperId, job.stage, job.done);
        msgEl.style.color = "";
        msgEl.textContent = job.message || STAGE_LABELS[job.stage] || job.stage;

        if (job.done) {
          clearInterval(state.pollTimer);
          state.pollTimer = null;
          if (kind === "transcribe") {
            const proj = await api(`/api/projects/${state.project.project_id}`);
            applyProject(proj.project);
            setStepperStage("transcribe-stepper", "ready", true);
            $("transcribe-status-msg").textContent = "Ready for editing.";
            $("generate-btn").disabled = false;
            $("export-btn").disabled = !state.segments.length;
          } else {
            const proj = await api(`/api/projects/${state.project.project_id}`);
            state.project.output_video_path = proj.project.output_video_path;
            $("export-btn").disabled = false;
            showExportedVideo();
          }
        }
      } catch (err) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
        showError(err.message);
        $("generate-btn").disabled = false;
        $("export-btn").disabled = !state.segments.length;
      }
    }, 650);
  }

  function currentStepperLastActive(stepperId) {
    const active = document.querySelector(`#${stepperId} .step-item.active`);
    if (active) return active.dataset.stage;
    const doneList = Array.from(document.querySelectorAll(`#${stepperId} .step-item.done`)).map((e) => e.dataset.stage);
    return doneList.length ? doneList[doneList.length - 1] : "loading_audio";
  }

  function setupGenerate() {
    $("generate-btn").addEventListener("click", async () => {
      if (!state.project) return;
      clearError();
      showWarning(null);
      $("generate-btn").disabled = true;
      resetStepper("transcribe-stepper");
      try {
        const lang = $("language-select").value;
        const model = $("model-select").value;
        const vad = $("vad-checkbox").checked;
        const useWx = !$("whisperx-checkbox").disabled && $("whisperx-checkbox").checked;

        // persist config first
        await saveEditsNow({ language: lang, model_size: model, vad_filter: vad });

        const data = await api(`/api/projects/${state.project.project_id}/transcribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: lang, model_size: model, vad_filter: vad, use_whisperx: useWx }),
        });
        setStepperStage("transcribe-stepper", "loading_audio", false);
        $("transcribe-status-msg").textContent = data.job.message;
        pollJob(data.job.job_id, "transcribe");
      } catch (err) {
        showError(err.message);
        $("generate-btn").disabled = false;
      }
    });
  }

  // ---------- Caption Editor ----------
  function normalizeSegClient(s) {
    const words = (s.words || []).map((w) => ({
      text: String(w.text || ""),
      start: Number(w.start) || 0,
      end: Number(w.end) || 0,
      confidence: w.confidence !== undefined ? w.confidence : null,
    }));
    const text = s.text || words.map((w) => w.text).join(" ");
    return {
      id: s.id || `seg_${Math.random().toString(16).slice(2, 10)}`,
      start: Number(s.start) || (words.length ? words[0].start : 0),
      end: Number(s.end) || (words.length ? words[words.length - 1].end : 1),
      text,
      words,
    };
  }

  function refreshSegFromWords(seg) {
    seg.words = seg.words.filter((w) => w.text && w.text.trim());
    if (seg.words.length) {
      seg.words.forEach((w, i) => {
        w.start = Math.max(0, Number(w.start) || 0);
        w.end = Math.max(w.start, Number(w.end) || 0);
        if (i > 0 && w.start < seg.words[i - 1].end) {
          // keep monotonic without dropping words
          w.start = seg.words[i - 1].end;
          if (w.end < w.start) w.end = w.start;
        }
      });
      seg.start = seg.words[0].start;
      seg.end = Math.max(seg.words[seg.words.length - 1].end, seg.start);
      seg.text = seg.words.map((w) => w.text).join(" ");
    }
  }

  function updateSegTextClient(seg, newText) {
    const tokens = (newText || "").trim().split(/\s+/).filter(Boolean);
    const dur = Math.max(0.2, seg.end - seg.start);
    if (!tokens.length) {
      seg.text = "";
      seg.words = [];
      return;
    }
    // proportional by character weights for smoother alignment
    const weights = tokens.map((t) => Math.max(1, t.length));
    const totalW = weights.reduce((a, b) => a + b, 0);
    let cursor = seg.start;
    seg.words = tokens.map((t, i) => {
      const span = (weights[i] / totalW) * dur;
      const st = cursor;
      const en = i === tokens.length - 1 ? seg.start + dur : st + span;
      cursor = en;
      return { text: t, start: st, end: en, confidence: null };
    });
    seg.text = tokens.join(" ");
  }

  function updateCaptionMetaLine() {
    const lang = state.project ? state.project.detected_language || state.project.language : null;
    const engine = state.project ? state.project.alignment_engine : null;
    const parts = [];
    if (lang) parts.push(`Language: ${lang}`);
    parts.push(state.project && state.project.rtl ? "RTL direction detected" : "LTR direction");
    if (engine) parts.push(`Alignment: ${engine}`);
    $("caption-meta-line").textContent = parts.length ? parts.join(" · ") : "Segments and word timings update live in the preview.";
  }

  function renderSegmentsEditor() {
    const list = $("segments-list");
    list.innerHTML = "";
    $("export-btn").disabled = state.segments.length === 0;
    $("realign-btn").disabled = state.segments.length === 0;

    if (!state.segments.length) {
      list.innerHTML = '<div class="empty-state">No captions yet. Click <strong>Generate Captions</strong> above.</div>';
      return;
    }

    state.segments.forEach((seg, idx) => {
      const card = document.createElement("div");
      card.className = "seg-card";
      card.dataset.segId = seg.id;

      const head = document.createElement("div");
      head.className = "seg-head";

      const idxSpan = document.createElement("span");
      idxSpan.className = "seg-index";
      idxSpan.textContent = `#${idx + 1}`;
      head.appendChild(idxSpan);

      const startIn = document.createElement("input");
      startIn.type = "number";
      startIn.step = "0.05";
      startIn.min = "0";
      startIn.className = "seg-time-input";
      startIn.value = seg.start.toFixed(2);
      startIn.title = "Segment start (s)";
      startIn.addEventListener("change", () => {
        const ns = Math.max(0, Number(startIn.value) || 0);
        const shift = ns - seg.start;
        seg.start = ns;
        seg.end = Math.max(ns + 0.1, seg.end + shift);
        seg.words.forEach((w) => {
          w.start += shift;
          w.end += shift;
        });
        scheduleSave();
        renderSegmentsEditor();
      });
      head.appendChild(startIn);

      const sep = document.createElement("span");
      sep.className = "seg-time-sep";
      sep.textContent = "→";
      head.appendChild(sep);

      const endIn = document.createElement("input");
      endIn.type = "number";
      endIn.step = "0.05";
      endIn.min = "0";
      endIn.className = "seg-time-input";
      endIn.value = seg.end.toFixed(2);
      endIn.title = "Segment end (s)";
      endIn.addEventListener("change", () => {
        const ne = Math.max(seg.start + 0.1, Number(endIn.value) || 0);
        const ratio = (ne - seg.start) / Math.max(0.1, seg.end - seg.start);
        seg.words.forEach((w) => {
          w.start = seg.start + (w.start - seg.start) * ratio;
          w.end = seg.start + (w.end - seg.start) * ratio;
        });
        seg.end = ne;
        scheduleSave();
        renderSegmentsEditor();
      });
      head.appendChild(endIn);

      const actions = document.createElement("div");
      actions.className = "seg-actions";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "secondary-btn small";
      playBtn.textContent = "▶ Play";
      playBtn.addEventListener("click", () => {
        const audio = $("audio-element");
        audio.currentTime = seg.start;
        audio.play().catch(() => {});
      });
      actions.appendChild(playBtn);

      const splitBtn = document.createElement("button");
      splitBtn.type = "button";
      splitBtn.className = "secondary-btn small";
      splitBtn.textContent = "Split";
      splitBtn.disabled = seg.words.length < 2;
      splitBtn.title = "Split at selected word (or midpoint)";
      splitBtn.addEventListener("click", () => {
        let wi = Math.floor(seg.words.length / 2);
        if (state.selectedWord && state.selectedWord.segId === seg.id) {
          const si = state.selectedWord.index;
          if (si > 0 && si < seg.words.length) wi = si;
        }
        splitSegmentClient(seg.id, wi);
      });
      actions.appendChild(splitBtn);

      const mergeBtn = document.createElement("button");
      mergeBtn.type = "button";
      mergeBtn.className = "secondary-btn small";
      mergeBtn.textContent = "Merge";
      mergeBtn.disabled = idx >= state.segments.length - 1;
      mergeBtn.title = "Merge with next segment";
      mergeBtn.addEventListener("click", () => mergeSegmentClient(seg.id));
      actions.appendChild(mergeBtn);

      head.appendChild(actions);
      card.appendChild(head);

      const ta = document.createElement("textarea");
      ta.className = "seg-textarea";
      ta.rows = 2;
      ta.dir = "auto";
      ta.value = seg.text;
      ta.addEventListener("input", () => {
        updateSegTextClient(seg, ta.value);
        renderWordChipsOnly(card, seg);
        scheduleSave();
        state.lastRenderedSegId = undefined;
      });
      card.appendChild(ta);

      const chipsWrap = document.createElement("div");
      chipsWrap.className = "word-chips";
      card.appendChild(chipsWrap);
      renderWordChipsIn(chipsWrap, card, seg);

      list.appendChild(card);
    });
  }

  function renderWordChipsOnly(card, seg) {
    const wrap = card.querySelector(".word-chips");
    renderWordChipsIn(wrap, card, seg);
  }

  function renderWordChipsIn(wrap, card, seg) {
    wrap.innerHTML = "";
    seg.words.forEach((w, wi) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "word-chip";
      chip.dataset.wordIndex = String(wi);
      chip.textContent = w.text;
      chip.title = `${w.start.toFixed(2)}s – ${w.end.toFixed(2)}s (click to edit)`;
      if (state.selectedWord && state.selectedWord.segId === seg.id && state.selectedWord.index === wi) {
        chip.classList.add("selected");
      }
      chip.addEventListener("click", () => {
        if (state.selectedWord && state.selectedWord.segId === seg.id && state.selectedWord.index === wi) {
          state.selectedWord = null;
          renderSegmentsEditor();
          return;
        }
        state.selectedWord = { segId: seg.id, index: wi };
        renderSegmentsEditor();
      });
      wrap.appendChild(chip);
    });

    // inline editor for selected word in this segment
    if (state.selectedWord && state.selectedWord.segId === seg.id) {
      const wi = state.selectedWord.index;
      const w = seg.words[wi];
      if (w) {
        const ed = document.createElement("div");
        ed.className = "word-inline-editor";
        ed.style.width = "100%";

        const mkField = (label, val, width) => {
          const box = document.createElement("div");
          const l = document.createElement("label");
          l.textContent = label;
          const inp = document.createElement("input");
          inp.value = val;
          if (width) inp.style.width = width;
          box.appendChild(l);
          box.appendChild(inp);
          ed.appendChild(box);
          return inp;
        };

        const textIn = mkField("Word text", w.text, "150px");
        const stIn = mkField("Start (s)", w.start.toFixed(3), "100px");
        const enIn = mkField("End (s)", w.end.toFixed(3), "100px");

        const applyBtn = document.createElement("button");
        applyBtn.type = "button";
        applyBtn.className = "primary-btn";
        applyBtn.style.padding = "6px 12px";
        applyBtn.textContent = "Apply";
        applyBtn.addEventListener("click", () => {
          const nt = (textIn.value || "").trim();
          if (nt) w.text = nt;
          let st = parseFloat(stIn.value);
          let en = parseFloat(enIn.value);
          if (!isNaN(st)) w.start = Math.max(0, st);
          if (!isNaN(en)) w.end = Math.max(0, en);
          if (w.end < w.start) w.end = w.start;
          refreshSegFromWords(seg);
          state.selectedWord = null;
          renderSegmentsEditor();
          scheduleSave();
        });
        ed.appendChild(applyBtn);

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "secondary-btn small";
        closeBtn.textContent = "Close";
        closeBtn.addEventListener("click", () => {
          state.selectedWord = null;
          renderSegmentsEditor();
        });
        ed.appendChild(closeBtn);

        wrap.appendChild(ed);
      }
    }
  }

  function splitSegmentClient(segId, wordIndex) {
    const idx = state.segments.findIndex((s) => s.id === segId);
    if (idx === -1) return;
    const seg = state.segments[idx];
    if (seg.words.length < 2) return;
    if (wordIndex <= 0 || wordIndex >= seg.words.length) wordIndex = Math.floor(seg.words.length / 2);

    const mk = (words) => {
      const s = {
        id: `seg_${Math.random().toString(16).slice(2, 10)}`,
        start: words[0].start,
        end: words[words.length - 1].end,
        text: words.map((w) => w.text).join(" "),
        words: words.map((w) => Object.assign({}, w)),
      };
      return s;
    };
    const left = mk(seg.words.slice(0, wordIndex));
    const right = mk(seg.words.slice(wordIndex));
    state.segments.splice(idx, 1, left, right);
    state.selectedWord = null;
    renderSegmentsEditor();
    scheduleSave();
  }

  function mergeSegmentClient(segId) {
    const idx = state.segments.findIndex((s) => s.id === segId);
    if (idx === -1 || idx + 1 >= state.segments.length) return;
    const a = state.segments[idx];
    const b = state.segments[idx + 1];
    const merged = {
      id: `seg_${Math.random().toString(16).slice(2, 10)}`,
      start: a.start,
      end: b.end,
      text: `${a.text} ${b.text}`.trim(),
      words: [...a.words.map((w) => Object.assign({}, w)), ...b.words.map((w) => Object.assign({}, w))],
    };
    state.segments.splice(idx, 2, merged);
    state.selectedWord = null;
    renderSegmentsEditor();
    scheduleSave();
  }

  // ---------- Persistence ----------
  function scheduleSave() {
    state.dirty = true;
    $("save-status").textContent = "Saving…";
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => saveEditsNow({}), 500);
  }

  async function saveEditsNow(extra) {
    if (!state.project) return;
    const body = Object.assign(
      {
        segments: state.segments,
        style: state.style,
        background: state.background,
      },
      extra || {}
    );
    try {
      const data = await api(`/api/projects/${state.project.project_id}/captions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      state.project = data.project;
      state.dirty = false;
      $("save-status").textContent = "All changes saved locally";
    } catch (err) {
      $("save-status").textContent = "Save failed";
      showError(err.message);
    }
  }

  function setupCaptionActions() {
    $("realign-btn").addEventListener("click", async () => {
      if (!state.project) return;
      try {
        $("realign-btn").disabled = true;
        $("realign-btn").textContent = "Re-aligning…";
        await saveEditsNow({});
        const lang = state.project.detected_language || state.project.language || "en";
        const data = await api(`/api/projects/${state.project.project_id}/realign`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ use_whisperx: !$("whisperx-checkbox").disabled && $("whisperx-checkbox").checked }),
        });
        state.segments = (data.project.segments || []).map(normalizeSegClient);
        state.project = data.project;
        renderSegmentsEditor();
        updateCaptionMetaLine();
        if (data.project.alignment_warning) showWarning(data.project.alignment_warning);
        $("save-status").textContent = `Re-aligned (${data.project.alignment_engine || "proportional"})`;
      } catch (err) {
        showError(err.message);
      } finally {
        $("realign-btn").disabled = false;
        $("realign-btn").textContent = "Re-align";
      }
    });

    $("bulk-max-words").addEventListener("change", () => {
      if (state.style) state.style.max_words_per_caption = Number($("bulk-max-words").value);
    });
    $("regroup-btn").addEventListener("click", async () => {
      if (!state.project) return;
      try {
        const mw = Number($("bulk-max-words").value) || 5;
        if (state.style) state.style.max_words_per_caption = mw;
        const data = await api(`/api/projects/${state.project.project_id}/captions`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            segments: state.segments,
            style: state.style,
            background: state.background,
            regroup: true,
          }),
        });
        state.project = data.project;
        state.segments = (data.project.segments || []).map(normalizeSegClient);
        state.selectedWord = null;
        renderSegmentsEditor();
      } catch (err) {
        showError(err.message);
      }
    });
  }

  // ---------- Caption Style ----------
  function syncStyleControlsFromState() {
    const s = state.style || {};
    $("font-family-select").value = s.font_family || "Inter";
    $("font-weight-select").value = String(s.font_weight || 800);
    $("font-size-input").value = s.font_size || 62;
    $("font-size-val").textContent = s.font_size || 62;
    $("outline-width-input").value = s.outline_width ?? 4;
    $("outline-width-val").textContent = s.outline_width ?? 4;
    $("shadow-depth-input").value = s.shadow_depth ?? 2;
    $("shadow-depth-val").textContent = s.shadow_depth ?? 2;
    $("text-color-input").value = s.text_color || "#FFFFFF";
    $("highlight-color-input").value = s.highlight_color || "#FACC15";
    $("outline-color-input").value = s.outline_color || "#111318";
    $("position-select").value = s.position || "bottom";
    $("animation-select").value = s.animation || "highlight";
    $("direction-select").value = s.direction || "auto";
    $("bg-enabled-checkbox").checked = Boolean(s.background_enabled);
    $("bg-color-input").value = s.background_color || "#111318";
    $("bg-opacity-input").value = s.background_opacity ?? 0.72;
    $("bg-opacity-val").textContent = Number(s.background_opacity ?? 0.72).toFixed(2);
    $("bg-box-controls").classList.toggle("hidden", !s.background_enabled);
    $("bulk-max-words").value = String(s.max_words_per_caption || 5);

    document.querySelectorAll(".preset-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.preset === s.preset);
    });
  }

  function setupStyleControls() {
    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.dataset.preset;
        const def = state.presetDefaults[preset];
        if (!def) return;
        state.style = Object.assign({}, def);
        // regroup segments to preset max words locally so preview reflects it
        if (state.project && state.project.words && state.project.words.length) {
          // keep segments simple locally by regrouping existing words
          regroupLocalWords(state.style.max_words_per_caption || 5);
        }
        syncStyleControlsFromState();
        renderSegmentsEditor();
        renderPreviewStatic();
        scheduleSave();
      });
    });

    const bindRange = (id, valId, key, parseFn) => {
      $(id).addEventListener("input", (e) => {
        const v = parseFn(e.target.value);
        state.style[key] = v;
        $(valId).textContent = v;
        renderPreviewStatic();
        scheduleSave();
      });
    };
    const num = Number;
    bindRange("font-size-input", "font-size-val", "font_size", num);
    bindRange("outline-width-input", "outline-width-val", "outline_width", num);
    bindRange("shadow-depth-input", "shadow-depth-val", "shadow_depth", num);
    $("bg-opacity-input").addEventListener("input", (e) => {
      const v = Number(e.target.value);
      state.style.background_opacity = v;
      $("bg-opacity-val").textContent = v.toFixed(2);
      renderPreviewStatic();
      scheduleSave();
    });

    const bindSelect = (id, key) => {
      $(id).addEventListener("change", (e) => {
        state.style[key] = e.target.value;
        renderPreviewStatic();
        scheduleSave();
      });
    };
    bindSelect("font-family-select", "font_family");
    bindSelect("position-select", "position");
    bindSelect("animation-select", "animation");
    bindSelect("direction-select", "direction");
    $("font-weight-select").addEventListener("change", (e) => {
      state.style.font_weight = Number(e.target.value);
      renderPreviewStatic();
      scheduleSave();
    });

    const bindColor = (id, key) => {
      $(id).addEventListener("input", (e) => {
        state.style[key] = e.target.value;
        renderPreviewStatic();
        scheduleSave();
      });
    };
    bindColor("text-color-input", "text_color");
    bindColor("highlight-color-input", "highlight_color");
    bindColor("outline-color-input", "outline_color");
    bindColor("bg-color-input", "background_color");

    $("bg-enabled-checkbox").addEventListener("change", (e) => {
      state.style.background_enabled = e.target.checked;
      $("bg-box-controls").classList.toggle("hidden", !e.target.checked);
      renderPreviewStatic();
      scheduleSave();
    });
  }

  function regroupLocalWords(maxWords) {
    const allWords = [];
    state.segments.forEach((s) => s.words.forEach((w) => allWords.push(Object.assign({}, w))));
    if (!allWords.length) return;
    const out = [];
    let cur = [];
    const flush = () => {
      if (!cur.length) return;
      out.push({
        id: `seg_${Math.random().toString(16).slice(2, 10)}`,
        start: cur[0].start,
        end: cur[cur.length - 1].end,
        text: cur.map((w) => w.text).join(" "),
        words: cur,
      });
      cur = [];
    };
    allWords.forEach((w, i) => {
      if (cur.length && w.start - cur[cur.length - 1].end > 0.75) flush();
      cur.push(w);
      const isLast = i === allWords.length - 1;
      if (isLast || cur.length >= maxWords || /[.!?؟]$/.test(w.text)) flush();
    });
    flush();
    state.segments = out;
  }

  // ---------- Background ----------
  function renderGradientPresets() {
    const wrap = $("gradient-presets");
    wrap.innerHTML = "";
    (state.gradientPresets || []).forEach((g) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gradient-swatch-btn";
      btn.innerHTML = `<span class="gradient-swatch-color" style="background: linear-gradient(${g.gradient_angle}deg, ${g.gradient_from}, ${g.gradient_to})"></span><span>${escapeHtml(g.name)}</span>`;
      btn.addEventListener("click", () => {
        state.background.kind = "gradient";
        state.background.gradient_from = g.gradient_from;
        state.background.gradient_to = g.gradient_to;
        state.background.gradient_angle = g.gradient_angle;
        state.activeTab = "gradient";
        syncBackgroundUI();
        renderPreviewStatic();
        scheduleSave();
      });
      wrap.appendChild(btn);
    });
  }

  function syncBackgroundUI() {
    const bg = state.background || { kind: "gradient" };
    if (bg.kind === "solid") state.activeTab = "solid";
    else if (bg.kind === "image") state.activeTab = "image";
    else if (bg.kind === "video") state.activeTab = "video";
    else if (bg.kind === "soctra_theme") state.activeTab = "soctra_theme";
    else if (bg.kind === "gradient") state.activeTab = "gradient";

    document.querySelectorAll("#bg-tabs .tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.bgtab === state.activeTab);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("hidden", p.dataset.bgpane !== state.activeTab);
    });

    $("solid-color-input").value = bg.color || "#0F172A";
    $("grad-from-input").value = bg.gradient_from || "#0F172A";
    $("grad-to-input").value = bg.gradient_to || "#1E3A8A";
    $("grad-angle-input").value = bg.gradient_angle ?? 160;
    $("grad-angle-val").textContent = `${bg.gradient_angle ?? 160}°`;

    document.querySelectorAll(".theme-card-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.theme === (bg.soctra_theme || "paper_grid"));
    });
  }

  function setupBackgroundControls() {
    document.querySelectorAll("#bg-tabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.dataset.bgtab;
        if (state.background) {
          state.background.kind = state.activeTab;
        }
        syncBackgroundUI();
        renderPreviewStatic();
        scheduleSave();
      });
    });

    $("solid-color-input").addEventListener("input", (e) => {
      state.background.kind = "solid";
      state.background.color = e.target.value;
      renderPreviewStatic();
      scheduleSave();
    });
    $("grad-from-input").addEventListener("input", (e) => {
      state.background.kind = "gradient";
      state.background.gradient_from = e.target.value;
      renderPreviewStatic();
      scheduleSave();
    });
    $("grad-to-input").addEventListener("input", (e) => {
      state.background.kind = "gradient";
      state.background.gradient_to = e.target.value;
      renderPreviewStatic();
      scheduleSave();
    });
    $("grad-angle-input").addEventListener("input", (e) => {
      state.background.kind = "gradient";
      state.background.gradient_angle = Number(e.target.value);
      $("grad-angle-val").textContent = `${e.target.value}°`;
      renderPreviewStatic();
      scheduleSave();
    });

    document.querySelectorAll(".theme-card-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.background.kind = "soctra_theme";
        state.background.soctra_theme = btn.dataset.theme;
        syncBackgroundUI();
        renderPreviewStatic();
        scheduleSave();
      });
    });

    const bindBgUpload = (inputId, statusId) => {
      $(inputId).addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || !state.project) return;
        try {
          $(statusId).textContent = "Uploading background…";
          const data = await api(`/api/projects/${state.project.project_id}/background`, {
            method: "POST",
            headers: { "X-Filename": encodeURIComponent(file.name) },
            body: file,
          });
          state.project = data.project;
          state.background = Object.assign({}, data.project.background);
          $(statusId).textContent = `Uploaded ${file.name}`;
          syncBackgroundUI();
          renderPreviewStatic();
          scheduleSave();
        } catch (err) {
          $(statusId).textContent = "";
          showError(err.message);
        } finally {
          e.target.value = "";
        }
      });
    };
    bindBgUpload("bg-image-input", "bg-image-status");
    bindBgUpload("bg-video-input", "bg-video-status");
  }

  // ---------- Live Preview ----------
  function renderPreviewStatic() {
    if (!state.style || !state.background) return;
    const bg = state.background;
    const layer = $("preview-bg-layer");
    const vid = $("preview-bg-video");

    layer.style.background = "";
    layer.style.backgroundColor = "";
    layer.style.backgroundImage = "";
    layer.style.backgroundSize = "";
    layer.style.backgroundPosition = "";
    vid.classList.add("hidden");
    if (!vid.paused) vid.pause();

    if (bg.kind === "solid") {
      layer.style.backgroundColor = bg.color || "#0F172A";
    } else if (bg.kind === "image" && bg.media_path && state.project) {
      layer.style.backgroundImage = `url('/api/projects/${state.project.project_id}/background?t=${Date.now()}')`;
      layer.style.backgroundSize = "cover";
      layer.style.backgroundPosition = "center";
    } else if (bg.kind === "video" && bg.media_path && state.project) {
      const src = `/api/projects/${state.project.project_id}/background`;
      if (vid.getAttribute("src") !== src) {
        vid.src = src;
        vid.load();
      }
      vid.classList.remove("hidden");
      // play muted loop when playing audio, else pause
      const audio = $("audio-element");
      if (!audio.paused) vid.play().catch(() => {});
    } else if (bg.kind === "soctra_theme") {
      applyThemeBackgroundCSS(layer, bg.soctra_theme || "paper_grid");
    } else {
      // gradient
      layer.style.background = `linear-gradient(${bg.gradient_angle ?? 160}deg, ${bg.gradient_from || "#0F172A"}, ${bg.gradient_to || "#1E3A8A"})`;
    }

    // Force caption rebuild on next frame
    state.lastRenderedSegId = undefined;
    renderFrameSync(true);
  }

  function applyThemeBackgroundCSS(el, theme) {
    if (theme === "dark_navy_grid") {
      el.style.backgroundColor = "#0B1220";
      el.style.backgroundImage =
        "linear-gradient(rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.12) 1px, transparent 1px)";
      el.style.backgroundSize = "6.67% 6.67%";
    } else if (theme === "dark_ide") {
      el.style.backgroundColor = "#111318";
      el.style.backgroundImage =
        "repeating-linear-gradient(180deg, rgba(51,65,85,0.45) 0px, rgba(51,65,85,0.45) 8px, transparent 8px, transparent 34px)";
      el.style.backgroundSize = "100% 100%";
    } else if (theme === "editorial_desk") {
      el.style.backgroundColor = "#F5F1EA";
      el.style.backgroundImage = "linear-gradient(rgba(30,41,59,0.08) 1px, transparent 1px)";
      el.style.backgroundSize = "100% 7.4%";
    } else {
      el.style.backgroundColor = "#FAFAF9";
      el.style.backgroundImage =
        "linear-gradient(rgba(17,19,24,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(17,19,24,0.08) 1px, transparent 1px)";
      el.style.backgroundSize = "6.67% 3.75%";
    }
  }

  function renderFrameSync(force = false) {
    const audio = $("audio-element");
    const now = audio.currentTime || 0;
    const dur = state.project ? state.project.audio.duration : 0;

    $("current-time-label").textContent = fmtTime(now);
    $("duration-label").textContent = fmtTime(dur);
    $("preview-time-cur").textContent = now.toFixed(2);
    $("preview-time-dur").textContent = (dur || 0).toFixed(2);

    if (dur > 0 && document.activeElement !== $("seek-bar")) {
      $("seek-bar").value = String(Math.round((now / dur) * 1000));
    }

    // Draw waveform ~30fps or when paused seek
    if (!audio.paused || force || Math.abs((state._lastWaveT || -1) - now) > 0.05) {
      drawWaveform();
      state._lastWaveT = now;
    }

    // Background video play/pause sync
    const bgVid = $("preview-bg-video");
    if (bgVid && !bgVid.classList.contains("hidden")) {
      if (audio.paused && !bgVid.paused) bgVid.pause();
      else if (!audio.paused && bgVid.paused) bgVid.play().catch(() => {});
    }

    // Highlight active segment in editor
    const activeSeg = state.segments.find((s) => now >= s.start - 0.02 && now <= s.end + 0.06) || null;
    if (state.playingSegId !== (activeSeg ? activeSeg.id : null) || force) {
      state.playingSegId = activeSeg ? activeSeg.id : null;
      document.querySelectorAll(".seg-card").forEach((card) => {
        card.classList.toggle("playing", activeSeg && card.dataset.segId === activeSeg.id);
      });
    }

    // Highlight speaking words in chips
    document.querySelectorAll(".seg-card").forEach((card) => {
      const isCur = activeSeg && card.dataset.segId === activeSeg.id;
      card.querySelectorAll(".word-chip").forEach((chip) => {
        if (!isCur) {
          chip.classList.remove("speaking");
          return;
        }
        const wi = Number(chip.dataset.wordIndex);
        const w = activeSeg.words[wi];
        const speaking = w && now >= w.start && now <= w.end;
        chip.classList.toggle("speaking", Boolean(speaking));
      });
    });

    updatePreviewCaption(activeSeg, now, force);
  }

  function updatePreviewCaption(seg, now, force) {
    const box = $("preview-caption-box");
    const textEl = $("preview-caption-text");
    const pill = $("preview-rtl-pill");
    const s = state.style || {};
    const stage = $("preview-stage");
    const scale = stage.clientWidth ? stage.clientWidth / 1080 : 0.3;

    // Position container
    if (s.position === "top") {
      box.style.top = `${Math.round(220 * scale)}px`;
      box.style.bottom = "auto";
      box.style.alignItems = "flex-start";
    } else if (s.position === "center") {
      box.style.top = "0";
      box.style.bottom = "0";
      box.style.alignItems = "center";
    } else {
      box.style.top = "auto";
      box.style.bottom = `${Math.round(260 * scale)}px`;
      box.style.alignItems = "flex-end";
    }

    if (!seg) {
      if (state.lastRenderedSegId !== null || force) {
        textEl.innerHTML = "";
        textEl.textContent = state.project ? "" : "Upload audio & generate captions";
        textEl.style.color = state.project ? "" : "rgba(255,255,255,0.85)";
        textEl.style.fontSize = `${Math.max(12, 24 * scale * 1.6)}px`;
        textEl.style.fontFamily = "Inter, sans-serif";
        textEl.style.fontWeight = "600";
        textEl.style.textShadow = "0 2px 10px rgba(0,0,0,0.45)";
        box.style.backgroundColor = "transparent";
        box.style.padding = "0";
      }
      state.lastRenderedSegId = null;
      return;
    }

    const dirMode = s.direction || "auto";
    const isRtl = dirMode === "rtl" ? true : dirMode === "ltr" ? false : Boolean(state.project && state.project.rtl) || isRtlText(seg.text);
    box.dir = isRtl ? "rtl" : "ltr";
    box.style.direction = isRtl ? "rtl" : "ltr";
    textEl.dir = isRtl ? "rtl" : "ltr";
    textEl.style.direction = isRtl ? "rtl" : "ltr";
    textEl.style.unicodeBidi = "normal";
    pill.textContent = isRtl ? "RTL" : "LTR";

    // Build DOM only when segment id or style key changes
    const styleKey = JSON.stringify([
      s.font_family, s.font_size, s.font_weight, s.text_color, s.highlight_color,
      s.outline_color, s.outline_width, s.shadow_depth, s.background_enabled,
      s.background_color, s.background_opacity, s.animation, s.direction,
    ]);
    const domKey = `${seg.id}:${seg.text}:${styleKey}:${isRtl}:${Math.round(scale * 1000)}`;

    if (state.lastRenderedSegId !== domKey || force) {
      textEl.innerHTML = "";
      const anim = s.animation || "highlight";
      const outlineW = Number(s.outline_width ?? 4) * scale;
      const shadowD = Number(s.shadow_depth ?? 2) * scale;
      const outlineC = s.outline_color || "#111318";

      textEl.style.fontFamily = `'${s.font_family || "Inter"}', 'Cairo', sans-serif`;
      textEl.style.fontSize = `${Math.max(8, (s.font_size || 62) * scale)}px`;
      textEl.style.fontWeight = String(s.font_weight || 800);
      textEl.style.direction = isRtl ? "rtl" : "ltr";
      textEl.style.unicodeBidi = "normal";
      textEl.style.textAlign = "center";
      textEl.style.color = s.text_color || "#FFFFFF";

      if (s.background_enabled) {
        textEl.style.backgroundColor = hexToRgba(s.background_color || "#111318", s.background_opacity ?? 0.72);
        textEl.style.padding = `${8 * scale * 2.2}px ${14 * scale * 2.2}px`;
        textEl.style.borderRadius = `${12 * scale}px`;
        textEl.style.textShadow = shadowD > 0 ? `0 ${shadowD}px ${shadowD * 2}px rgba(0,0,0,0.35)` : "none";
      } else {
        textEl.style.backgroundColor = "transparent";
        textEl.style.padding = "0";
        textEl.style.borderRadius = "0";
        const shadowParts = [];
        if (outlineW > 0) {
          shadowParts.push(
            `0 0 ${outlineW}px ${outlineC}`,
            `${outlineW}px ${outlineW}px 0 ${outlineC}`,
            `${-outlineW}px ${outlineW}px 0 ${outlineC}`,
            `${outlineW}px ${-outlineW}px 0 ${outlineC}`,
            `${-outlineW}px ${-outlineW}px 0 ${outlineC}`,
          );
        }
        if (shadowD > 0) {
          shadowParts.push(`0 ${shadowD * 3}px ${shadowD * 4}px rgba(0,0,0,0.4)`);
        }
        textEl.style.textShadow = shadowParts.length ? shadowParts.join(", ") : "none";
      }

      const words = seg.words && seg.words.length
        ? seg.words
        : seg.text.split(/\s+/).filter(Boolean).map((t, i, arr) => {
            const step = Math.max(0.1, (seg.end - seg.start) / arr.length);
            return { text: t, start: seg.start + i * step, end: seg.start + (i + 1) * step };
          });

      words.forEach((w, i) => {
        if (i > 0) textEl.appendChild(document.createTextNode(" "));
        const span = document.createElement("span");
        span.className = isRtl ? "preview-word" : "preview-word ltr-word";
        span.dataset.start = w.start;
        span.dataset.end = w.end;
        span.textContent = w.text;
        span.style.display = isRtl ? "inline" : "inline-block";
        textEl.appendChild(span);
      });
      state.lastRenderedSegId = domKey;
    }

    // Update word colors/scales for animation
    const anim = s.animation || "highlight";
    const spans = textEl.querySelectorAll(".preview-word");
    spans.forEach((span) => {
      const st = Number(span.dataset.start);
      const en = Number(span.dataset.end);
      const active = now >= st && now <= en;
      const spoken = anim === "karaoke" ? now >= st : active;
      span.style.color = spoken ? s.highlight_color || "#FACC15" : s.text_color || "#FFFFFF";
      if (isRtl) {
        span.style.display = "inline";
        span.style.transform = "";
        span.style.fontSize = active && (anim === "highlight" || anim === "pop" || anim === "bounce") ? "1.06em" : "";
      } else {
        span.style.display = "inline-block";
        span.style.fontSize = "";
        if (active) {
          if (anim === "highlight" || anim === "pop") span.style.transform = "scale(1.1)";
          else if (anim === "bounce") span.style.transform = "translateY(-8px) scale(1.08)";
          else span.style.transform = "scale(1.03)";
        } else {
          span.style.transform = "scale(1)";
        }
      }
    });
    if (s.animation === "fade" && seg.start + 0.2 > now) {
      textEl.style.opacity = String(Math.max(0.2, (now - seg.start) / 0.2));
    } else {
      textEl.style.opacity = "1";
    }
  }

  // ---------- Export ----------
  function setupExport() {
    $("export-btn").addEventListener("click", async () => {
      if (!state.project) return;
      clearError();
      if (state.segments.length === 0) {
        showError("Generate captions before exporting.");
        return;
      }
      try {
        $("export-btn").disabled = true;
        await saveEditsNow({});
        resetStepper("export-stepper");
        const engine = $("engine-select").value;
        const fps = Number($("fps-select").value) || 30;
        const data = await api(`/api/projects/${state.project.project_id}/export`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ engine, fps }),
        });
        setStepperStage("export-stepper", "preparing_render", false);
        $("export-status-msg").textContent = data.job.message;
        pollJob(data.job.job_id, "export");
      } catch (err) {
        showError(err.message);
        $("export-btn").disabled = false;
      }
    });
  }

  function showExportedVideo() {
    if (!state.project) return;
    const url = `/api/projects/${state.project.project_id}/export.mp4?t=${Date.now()}`;
    $("exported-video").src = url;
    $("download-mp4-btn").href = url;
    $("download-mp4-btn").download = `soctra_voice_studio_${state.project.project_id}.mp4`;
    $("export-result").classList.remove("hidden");
    setStepperStage("export-stepper", "done", true);
    $("export-status-msg").textContent = "Export complete.";
  }

  // ---------- Boot ----------
  function setupModeSelector() {
    const btn = $("mode-selector-btn");
    const drawer = $("mode-drawer");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = drawer.classList.toggle("hidden") === false;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", (e) => {
      if (!drawer.contains(e.target) && !btn.contains(e.target)) {
        drawer.classList.add("hidden");
        btn.setAttribute("aria-expanded", "false");
      }
    });
  }

  async function init() {
    setupModeSelector();
    setupUpload();
    setupAudioPlayer();
    setupGenerate();
    setupCaptionActions();
    setupStyleControls();
    setupBackgroundControls();
    setupExport();
    await loadCapabilities();
    await refreshProjectsList();
  }

  init();
})();
