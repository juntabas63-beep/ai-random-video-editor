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
  const batchOn = document.getElementById("batchMode")?.checked;
  let file = videoInput.files[0];
  if (window.nextBatchFile) { file = window.nextBatchFile; window.nextBatchFile = null; }
  else if (batchOn && videoInput.files.length > 1) {
    window.batchQueue = Array.from(videoInput.files).slice(1);
    window.batchTotal = videoInput.files.length;
    window.batchIndex = 1;
  }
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
  const fB = document.getElementById("filterBrightness")?.value || "100";
const fC = document.getElementById("filterContrast")?.value || "100";
const fS = document.getElementById("filterSaturation")?.value || "100";
data.append("filterBrightness", fB);
data.append("filterContrast", fC);
data.append("filterSaturation", fS);
 data.append("restyle", document.getElementById("restyleMode")?.value || "none");    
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
    if (window.batchQueue && window.batchQueue.length) {
  const next = window.batchQueue.shift();
  window.nextBatchFile = next;
  window.batchIndex++;
  const bs = document.getElementById("batchStatus");
  if (bs) bs.textContent = "Batch " + window.batchIndex + "/" + window.batchTotal + " - " + next.name + "...";
  setTimeout(() => exportBtn.click(), 800);
} else if (window.batchTotal) {
  const bs = document.getElementById("batchStatus");
  if (bs) bs.textContent = "Batch done! " + window.batchTotal + " videos edited. Check My Videos.";
  window.batchTotal = 0;
    }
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
// My Videos history - saved on this phone
const histDBName = "ai-video-history";
function histOpenDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(histDBName, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("videos")) r.result.createObjectStore("videos", { keyPath: "id", autoIncrement: true }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function histSave(blob, name) {
  try {
    const db = await histOpenDB();
    const tx = db.transaction("videos", "readwrite");
    tx.objectStore("videos").add({ name, date: new Date().toLocaleString(), blob, size: blob.size });
    tx.oncomplete = () => { histRender(); };
  } catch {}
}
async function histRender() {
  const list = document.getElementById("historyList");
  if (!list) return;
  try {
    const db = await histOpenDB();
    const tx = db.transaction("videos", "readonly");
    const req = tx.objectStore("videos").getAll();
    req.onsuccess = () => {
      const items = (req.result || []).slice().reverse().slice(0, 10);
      if (!items.length) { list.innerHTML = '<p class="muted">No videos yet.</p>'; return; }
      list.innerHTML = "";
      items.forEach(it => {
        const div = document.createElement("div");
        div.style = "display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee;";
        div.innerHTML = `<span><b>${it.name}</b><br><small>${it.date} - ${(it.size/1024/1024).toFixed(1)} MB</small></span>`;
        const b = document.createElement("button");
        b.type = "button"; b.textContent = "⬇️ Download";
        b.onclick = () => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(it.blob);
          a.download = it.name; a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        };
        div.appendChild(b); list.appendChild(div);
      });
    };
  } catch {}
}
document.getElementById("clearHistory")?.addEventListener("click", async () => {
  try { const db = await histOpenDB(); db.transaction("videos", "readwrite").objectStore("videos").clear(); histRender(); } catch {}
});
histRender();
// Watch for a new export download link and save it
const histObserver = new MutationObserver(() => {
  const dl = document.getElementById("download") || document.getElementById("downloadLink") || document.getElementById("downloadBtn") || document.querySelector('a[download]');
  if (dl && dl.href && dl.href.startsWith("blob:") && !dl.dataset.histSaved) {
    dl.dataset.histSaved = "1";
    fetch(dl.href).then(r => r.blob()).then(blob => histSave(blob, dl.download || "edited.mp4"));
  }
});
histObserver.observe(document.body, { attributes: true, subtree: true, childList: true });
// Text to Image - free, no API key
const genBtn = document.getElementById("generateImageBtn");
const imgPrompt = document.getElementById("imagePrompt");
const imgStatus = document.getElementById("imageStatus");
const genImg = document.getElementById("generatedImage");
const makeVideoBtn = document.getElementById("makeVideoFromImageBtn");
if (genBtn && imgPrompt && genImg) {
  genBtn.addEventListener("click", () => {
    const prompt = imgPrompt.value.trim();
    if (!prompt) { if (imgStatus) imgStatus.textContent = "Type a prompt first."; return; }
    const seed = Math.floor(Math.random() * 1000000);
    const url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt) + "?width=768&height=1024&seed=" + seed + "&nologo=true";
    if (imgStatus) imgStatus.textContent = "Generating... please wait 10-20 seconds...";
    genImg.style.display = "none";
    genImg.src = url;
    genImg.onload = () => {
      if (imgStatus) imgStatus.textContent = "Done! Tap Make Video From This Image to turn it into a video.";
      genImg.style.display = "block";
      if (makeVideoBtn) makeVideoBtn.style.display = "block";
    };
    genImg.onerror = () => { if (imgStatus) imgStatus.textContent = "Failed to generate. Try again, or try a shorter prompt."; };
  });
}
// Text to Video - make video on phone with Canvas, no server FFmpeg
if (makeVideoBtn && genImg) {
  makeVideoBtn.addEventListener("click", async () => {
    if (!genImg.src) return;
    if (imgStatus) imgStatus.textContent = "Making video on your phone... 3 seconds...";
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 720; canvas.height = 1280;
      const ctx = canvas.getContext("2d");
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = genImg.src;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9" });
      const chunks = [];
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = "text-to-video.webm"; a.click();
        if (imgStatus) imgStatus.textContent = "Video done! Downloaded as text-to-video.webm - plays in Gallery / Chrome.";
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        try { histSave(blob, "text-to-video.webm"); } catch {}
      };
      rec.start();
      const start = performance.now();
      const draw = () => {
        const durMs = parseInt(document.getElementById("imageVideoDuration")?.value || "7000");
const t = (performance.now() - start) / durMs;
        if (t >= 1) { rec.stop(); return; }
        const zoom = 1 + t * 0.3;
        const iw = img.width, ih = img.height;
        const scale = Math.max(720 / iw, 1280 / ih) * zoom;
        const dw = iw * scale, dh = ih * scale;
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 720, 1280);
        ctx.drawImage(img, (720 - dw) / 2, (1280 - dh) / 2, dw, dh);
        requestAnimationFrame(draw);
      };
      draw();
    } catch (e) {
      if (imgStatus) imgStatus.textContent = "Video failed. Tap Generate Image again, then Make Video.";
    }
  });
}
// Image to Video - Your Photo, phone-side Canvas
const userPhotoInput = document.getElementById("userPhotoInput");
const userPhotoPreview = document.getElementById("userPhotoPreview");
const photoEffect = document.getElementById("photoEffect");
const makePhotoVideoBtn = document.getElementById("makePhotoVideoBtn");
const photoVideoStatus = document.getElementById("photoVideoStatus");
let userPhotoUrl = null;
if (userPhotoInput && userPhotoPreview) {
  userPhotoInput.addEventListener("change", () => {
    const f = userPhotoInput.files[0];
    if (!f) return;
    userPhotoUrl = URL.createObjectURL(f);
    userPhotoPreview.src = userPhotoUrl;
    userPhotoPreview.style.display = "block";
    if (makePhotoVideoBtn) makePhotoVideoBtn.style.display = "block";
    if (photoVideoStatus) photoVideoStatus.textContent = "Photo loaded. Pick an effect, then Make Video.";
  });
}
if (makePhotoVideoBtn) {
  makePhotoVideoBtn.addEventListener("click", async () => {
    if (!userPhotoUrl) return;
    if (photoVideoStatus) photoVideoStatus.textContent = "Making video on your phone... 3 seconds...";
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 720; canvas.height = 1280;
      const ctx = canvas.getContext("2d");
      const img = new Image();
      img.src = userPhotoUrl;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9" });
      const chunks = [];
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = "photo-to-video.webm"; a.click();
        if (photoVideoStatus) photoVideoStatus.textContent = "Video done! Downloaded as photo-to-video.webm.";
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        try { histSave(blob, "photo-to-video.webm"); } catch {}
      };
      rec.start();
      const start = performance.now();
      const durMs2 = parseInt(document.getElementById("photoVideoDuration")?.value || "7000");
const t = (performance.now() - start) / durMs2;
      const draw = () => {
        const t = (performance.now() - start) / 3000;
        if (t >= 1) { rec.stop(); return; }
        const iw = img.width, ih = img.height;
        const base = Math.max(720 / iw, 1280 / ih);
        let scale = base, ox = 0, oy = 0;
        if (effect === "zoomin") scale = base * (1 + t * 0.3);
        if (effect === "zoomout") scale = base * (1.3 - t * 0.3);
        if (effect === "panleft" || effect === "panright") {
          scale = base * 1.4;
          const maxX = (iw * scale - 720) / 2;
          ox = effect === "panleft" ? maxX - t * maxX * 2 : -maxX + t * maxX * 2;
        }
        const dw = iw * scale, dh = ih * scale;
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 720, 1280);
        ctx.drawImage(img, (720 - dw) / 2 + ox, (1280 - dh) / 2 + oy, dw, dh);
        requestAnimationFrame(draw);
      };
      draw();
    } catch (e) {
      if (photoVideoStatus) photoVideoStatus.textContent = "Video failed. Pick the photo again, then Make Video.";
    }
  });
            }
// Writing Prompts - topic to hook + caption + hashtags + script
const promptTopic = document.getElementById("promptTopic");
const promptPlatform = document.getElementById("promptPlatform");
const generatePromptBtn = document.getElementById("generatePromptBtn");
const promptOutput = document.getElementById("promptOutput");
const copyPromptBtn = document.getElementById("copyPromptBtn");
if (generatePromptBtn && promptTopic && promptOutput) {
  generatePromptBtn.addEventListener("click", () => {
    const topic = promptTopic.value.trim();
    if (!topic) { promptOutput.textContent = "Type a topic first."; return; }
    const plat = promptPlatform?.value || "Reels";
    const Topic = topic.charAt(0).toUpperCase() + topic.slice(1);
    const tag = topic.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(" ").filter(Boolean).map(w => "#" + w).join(" ");
    const text = `🎬 HOOK (say this first, 3 sec):\n"Stop scrolling — you NEED to see this about ${topic}."\n\n✍️ CAPTION for ${plat}:\n${Topic} like you've never seen it. 😱 Watch till the end — the last part is crazy.\n\nDrop a 🔥 if you want part 2.\n\n🎙️ VOICEOVER SCRIPT (read this for Auto-transcribe):\n"Okay, so today I'm showing you ${topic}. First, look at this. Most people do it wrong. Here's how I do it — and wait for the end, because that's the best part. Follow for more."\n\n#️⃣ HASHTAGS:\n${tag} #fyp #viral #${plat.toLowerCase()} #trending #foryou #reels #tiktok #shorts`;
    promptOutput.textContent = text;
    if (copyPromptBtn) copyPromptBtn.style.display = "block";
  });
}
if (copyPromptBtn && promptOutput) {
  copyPromptBtn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(promptOutput.textContent || ""); copyPromptBtn.textContent = "✅ Copied!"; setTimeout(() => copyPromptBtn.textContent = "📋 Copy Script", 2000); } catch {}
  });
}
