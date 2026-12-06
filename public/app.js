const videoInput = document.getElementById("video");
const preview = document.getElementById("preview");
const filename = document.getElementById("filename");
const exportBtn = document.getElementById("export");
const statusBox = document.getElementById("status");
const downloadLink = document.getElementById("download");
let mode = "auto";
let videoUrl = null;
document.querySelectorAll(".mode").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".mode").forEach(b => b.classList.remove("selected"));
  btn.classList.add("selected"); mode = btn.dataset.mode;
}));
videoInput.addEventListener("change", () => {
  const file = videoInput.files[0]; if (!file) return;
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  videoUrl = URL.createObjectURL(file); preview.src = videoUrl; preview.hidden = false;
  filename.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB`;
  document.getElementById("end").value = "";
  statusBox.textContent = "Video ready to edit."; downloadLink.hidden = true;
});
exportBtn.addEventListener("click", async () => {
  const file = videoInput.files[0];
  if (!file) { statusBox.textContent = "Please choose a video first."; return; }
  const start = Number(document.getElementById("start").value || 0);
  const endValue = document.getElementById("end").value;
  const end = endValue === "" ? 0 : Number(endValue);
  if (end && end <= start) { statusBox.textContent = "End time must be greater than start time."; return; }
  const data = new FormData();
  data.append("video", file); data.append("mode", mode);
  data.append("start", String(start)); data.append("end", String(end));
  data.append("ratio", document.getElementById("ratio").value);
  const music = document.getElementById("music").files[0];
  if (music) data.append("music", music);   const captions = document.getElementById("captions")?.value?.trim();
  const musicVol = document.getElementById("musicVolume")?.value || "80";
const musicFade = document.getElementById("musicFade")?.checked ? "1" : "0";
data.append("musicVolume", musicVol);
data.append("musicFade", musicFade);
   if (captions) data.append("captions", captions);
  const capSize = document.getElementById("captionSize")?.value || "medium";
const capPos = document.getElementById("captionPos")?.value || "bottom";
const capColor = document.getElementById("captionColor")?.value || "white";
data.append("captionSize", capSize);
data.append("captionPos", capPos);
data.append("captionColor", capColor);
     if (document.getElementById("removeSilence")?.checked) data.append("removeSilence", "1");
     const bpmVal = document.getElementById("bpm")?.value?.trim();
   if (bpmVal) data.append("bpm", bpmVal);
     const pwdVal = document.getElementById("editorPassword")?.value || "";
   if (pwdVal) data.append("editorPassword", pwdVal);
  exportBtn.disabled = true; downloadLink.hidden = true;
  statusBox.textContent = "Processing video… Keep this page open.";
     const prog = document.getElementById("progress");
   const progText = document.getElementById("progressText");
   if (prog) { prog.hidden = false; prog.value = 0; }
   if (progText) { progText.hidden = false; progText.textContent = "0% - Uploading..."; }
   let pct = 0;
   const progTimer = setInterval(() => {
     pct = Math.min(90, pct + 2);
     if (prog) prog.value = pct;
     if (progText) progText.textContent = pct + "% - Processing...";
   }, 500);
  try {
    const response = await fetch("/api/edit", { method: "POST", body: data });
    if (!response.ok) {
      let message = "Could not edit this video.";
      try { message = (await response.json()).error || message; } catch {}
      throw new Error(message);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    downloadLink.href = url; downloadLink.download = "ai-random-edited.mp4";
    downloadLink.hidden = false; statusBox.textContent = "Your edited video is ready!";
  } catch (err) { statusBox.textContent = `Error: ${err.message}`; }
     finally { clearInterval(progTimer); if (prog) prog.value = 100; if (progText) progText.textContent = "100% - Done!"; exportBtn.disabled = false; }
});
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(()=>{}));
   const autoBtn = document.getElementById("autoCaptions");
   if (autoBtn) {
     autoBtn.addEventListener("click", () => {
       const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
       if (!SR) { alert("Auto-transcribe is not supported in this browser. Please type captions manually."); return; }
       const rec = new SR();
       rec.continuous = true;
       rec.interimResults = true;
       rec.lang = "en-US";
       const capBox = document.getElementById("captions");
       autoBtn.textContent = "🔴 Listening... tap again to stop";
       rec.onresult = (e) => {
         let text = "";
         for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript + " ";
         if (capBox) capBox.value = text.trim().slice(0, 200);
       };
       rec.onend = () => { autoBtn.textContent = "🎤 Auto-transcribe"; };
       rec.onerror = () => { autoBtn.textContent = "🎤 Auto-transcribe"; };
       autoBtn.onclick = () => { try { rec.stop(); } catch {} };
       try { rec.start(); } catch {}
       const preview = document.getElementById("preview");
       if (preview) { preview.currentTime = 0; preview.play().catch(()=>{}); }
     });
   }
// Quick templates
document.querySelectorAll(".preset-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const p = btn.dataset.preset;
    const ratio = document.getElementById("ratio");
    const bpm = document.getElementById("bpm");
    const silence = document.getElementById("removeSilence");
    const autoBtn = document.getElementById("autoCaptions");
    if (!ratio) return;

    if (p === "reels" || p === "tiktok" || p === "shorts") ratio.value = "9:16";
    if (p === "square") ratio.value = "1:1";
    if (p === "wide") ratio.value = "16:9";

    // Reels / TikTok / Shorts = beat-sync + captions ready
    if (p === "reels" || p === "tiktok" || p === "shorts") {
      if (bpm) bpm.value = "120";
      if (silence) silence.checked = true;
      if (autoBtn) autoBtn.click();
    } else {
      if (bpm) bpm.value = "";
      if (silence) silence.checked = false;
    }

    const status = document.getElementById("status");
    if (status) status.textContent = "Template: " + btn.textContent.trim() + " selected";
  });
});
// Trim preview scrub
const trimVideo = document.getElementById("preview");
const scrub = document.getElementById("previewScrub");
const previewTime = document.getElementById("previewTime");
if (trimVideo && scrub) {
  trimVideo.addEventListener("loadedmetadata", () => {
    scrub.max = trimVideo.duration || 100;
    scrub.value = 0;
  });
  trimVideo.addEventListener("timeupdate", () => {
    if (document.activeElement !== scrub) scrub.value = trimVideo.currentTime || 0;
    if (previewTime) previewTime.textContent = (trimVideo.currentTime || 0).toFixed(1) + "s / " + (trimVideo.duration || 0).toFixed(1) + "s";
  });
  scrub.addEventListener("input", () => {
    trimVideo.currentTime = parseFloat(scrub.value) || 0;
    trimVideo.pause();
  });
  const startInput = document.getElementById("start");
  if (startInput) startInput.addEventListener("change", () => {
    trimVideo.currentTime = parseFloat(startInput.value) || 0;
    trimVideo.pause();
  });
}
