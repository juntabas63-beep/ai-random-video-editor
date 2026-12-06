
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawn } = require("child_process");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 50 * 1024 * 1024 }
});

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, app: "AI Random Video Editor" })
);

function runFFmpeg(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args);
    let stderr = "";
    proc.stderr.on("data", d => stderr += d.toString());
    proc.on("error", reject);
    proc.on("close", code =>
      code === 0 ? resolve() : reject(new Error(stderr.slice(-2500)))
    );
  });
}
app.post("/api/image-to-video", upload.fields([{ name: "image", maxCount: 1 }]), async (req, res) => {
  try {
    const img = req.files?.image?.[0];
    if (!img) return res.status(400).json({ error: "No image uploaded." });
    const outPath = path.join(__dirname, "uploads", "img2vid-" + Date.now() + ".mp4");
    const args = ["-nostdin", "-framerate", "30", "-loop", "1", "-i", imgPath, "-vf", "scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2,format=yuv420p", "-frames:v", "90", "-c:v", "libx264", "-preset", "ultrafast", "-threads", "1", "-pix_fmt", "yuv420p", "-y", outPath];
    const proc = spawn("ffmpeg", args);
    proc.on("close", (code) => {
      if (code !== 0) return res.status(500).json({ error: "Image to video failed." });
      res.download(outPath, "text-to-video.mp4", () => { try { fs.unlinkSync(img.path); fs.unlinkSync(outPath); } catch {} });
    });
  } catch (e) { res.status(500).json({ error: "Image to video failed." }); }
});
app.post("/api/image-url-to-video", express.json(), async (req, res) => {
  console.log("image-url-to-video hit, url:", req.body?.imageUrl?.slice(0, 80));
  try {
    const imageUrl = req.body?.imageUrl;
    if (!imageUrl) return res.status(400).json({ error: "No imageUrl." });
    const work = path.join(os.tmpdir(), "img2vid-" + crypto.randomUUID());
    fs.mkdirSync(work, { recursive: true });
    const imgPath = path.join(work, "input.jpg");
    const outPath = path.join(work, "output.mp4");
        await new Promise((resolve, reject) => {
      const https = require("https");
      const getOne = (url, n) => {
        https.get(url, { headers: { "User-Agent": "Mozilla/5.0" } }, (r) => {
          if ([301, 302, 303, 307, 308].includes(r.statusCode) && r.headers.location && n > 0) {
            return getOne(r.headers.location, n - 1);
          }
          if (r.statusCode !== 200) return reject(new Error("Image download status " + r.statusCode));
          const f = fs.createWriteStream(imgPath);
          r.pipe(f); f.on("finish", () => { f.close(); resolve(); });
        }).on("error", reject);
      };
      getOne(imageUrl, 5);
    });
    console.log("image downloaded, size:", fs.statSync(imgPath).size);
    const args = ["-loop", "1", "-i", imgPath, "-vf", "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,format=yuv420p", "-t", "5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-y", outPath];
    const proc = spawn("ffmpeg", args);
    let errLog = "";
    proc.stderr.on("data", d => errLog += d.toString());
    proc.on("close", (code) => {
      console.log("ffmpeg done, code:", code, "err:", errLog.slice(-500));
      if (code !== 0) return res.status(500).json({ error: "Image to video failed." });
      res.download(outPath, "text-to-video.mp4", () => { try { fs.rmSync(work, { recursive: true, force: true }); } catch {} });
    });
  } catch (e) { console.log("image-url-to-video error:", e.message); res.status(500).json({ error: "Image to video failed." }); }
});
app.post(
  "/api/edit",
  upload.fields([
    { name: "video", maxCount: 1 },
    { name: "music", maxCount: 1 }
  ]),
  async (req, res) => {
       const expectedPwd = process.env.EDITOR_PASSWORD || "";
   if (expectedPwd && req.body.editorPassword !== expectedPwd) {
     return res.status(401).json({ error: "Wrong editor password." });
   }
    const video = req.files?.video?.[0];
    const music = req.files?.music?.[0];

    if (!video) {
      return res.status(400).json({ error: "Please upload a video." });
    }

    const work = path.join(os.tmpdir(), "editor-" + crypto.randomUUID());
    fs.mkdirSync(work, { recursive: true });
    const output = path.join(work, "edited-video.mp4");

    try {
      const start = Math.max(0, Number(req.body.start || 0));
      const end = Number(req.body.end || 0);
      const duration = end > start ? end - start : null;

      const ratio = ["9:16", "16:9", "1:1", "original"].includes(req.body.ratio)
        ? req.body.ratio : "9:16";
   const captionsText = (req.body.captions || "").toString().trim().slice(0, 200);
   let srtPath = null;
   if (captionsText) {
     const safeText = captionsText.replace(/\r/g, "").replace(/\n/g, " ");
     const dur = end - start;
     const endStr = new Date(Math.max(1, dur) * 1000).toISOString().slice(11, 19) + ".000";
     srtPath = path.join(work, `captions.srt`)
     fs.writeFileSync(srtPath, `1\n00:00:00,000 --> ${endStr}\n${safeText}\n\n`);
   }
      const mode = req.body.mode === "manual" ? "manual" : "auto";
         const removeSilence = req.body.removeSilence === "1" || req.body.removeSilence === "true";
         const bpm = Math.min(180, Math.max(60, parseFloat(req.body.bpm) || 0));
      const args = ["-y", "-i", video.path];

      if (music) args.push("-i", music.path);

      const filters = [];

      if (ratio === "9:16")
        filters.push("scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280");

      if (ratio === "16:9")
        filters.push("scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720");

      if (ratio === "1:1")
        filters.push("scale=720:720:force_original_aspect_ratio=increase,crop=720:720");

      if (mode === "auto")
        filters.push("eq=contrast=1.04:saturation=1.08");
const fB = Math.min(200, Math.max(0, parseFloat(req.body.filterBrightness) || 100)) / 100;
const fC = Math.min(200, Math.max(0, parseFloat(req.body.filterContrast) || 100)) / 100;
const fS = Math.min(200, Math.max(0, parseFloat(req.body.filterSaturation) || 100)) / 100;
if (fB !== 1 || fC !== 1 || fS !== 1) {
  filters.push(`eq=brightness=${(fB - 1).toFixed(2)}:contrast=${fC.toFixed(2)}:saturation=${fS.toFixed(2)}`);
}
      filters.push("format=yuv420p");
         if (bpm) filters.push(`eq=brightness='0.08*sin(2*PI*${bpm}/60*t)'`);
   const restyle = req.body.restyle || "none";
let restyleAf = null;
if (restyle === "reverse") { filters.push("reverse"); restyleAf = "areverse"; }
if (restyle === "slowmo") { filters.push("setpts=2.0*PTS"); restyleAf = "atempo=0.5"; }
if (restyle === "bw") { filters.push("hue=s=0"); }
if (restyle === "oldfilm") { filters.push("colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131"); }
      const capSizeMap = { small: 28, medium: 36, big: 48 };
const capPosMap = { bottom: 2, middle: 5, top: 8 };
const capSizeVal = capSizeMap[req.body.captionSize] || 36;
const capPosVal = capPosMap[req.body.captionPos] || 2;
let capPrimary = "&H00FFFFFF", capBack = "&H00000000", capBorder = 1;
if (req.body.captionColor === "yellow") capPrimary = "&H0000FFFF";
if (req.body.captionColor === "black") { capPrimary = "&H00000000"; capBack = "&H00FFFFFF"; capBorder = 3; }
const capStyle = `Fontsize=${capSizeVal},Alignment=${capPosVal},PrimaryColour=${capPrimary},OutlineColour=&H00000000,BackColour=${capBack},BorderStyle=${capBorder},Outline=2,Shadow=0,Bold=1`;
if (srtPath) filters.push(`subtitles='${srtPath}':force_style='${capStyle}'`);
      if (start > 0) args.push("-ss", String(start));
      if (duration) args.push("-t", String(duration));

      args.push("-vf", filters.join(","));

      const musicVolVal = Math.min(100, Math.max(0, Number(req.body.musicVolume || 80))) / 100;
const musicFadeOn = req.body.musicFade !== "0";
let musicAfParts = [`volume=${musicVolVal}`];
if (musicFadeOn) musicAfParts.push(`afade=t=in:st=0:d=1`);
if (musicFadeOn && duration) musicAfParts.push(`afade=t=out:st=${Math.max(0, duration - 1)}:d=1`);
const musicAf = musicAfParts.join(",");
      if (music) {
        args.push(
          "-map", "0:v:0", "-map", "1:a:0",
          "-shortest", "-c:a", "aac", "-b:a", "192k", "-af", musicAf
        );
      } else {
        args.push("-map", "0:v:0", "-map", "0:a?");
           args.push("-c:a", "aac", "-b:a", "160k");
   if (restyleAf && !music && !removeSilence) args.push("-af", restyleAf);
        if (removeSilence && !music) args.push("-af", (restyleAf ? restyleAf + "," : "") + "silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.3");
      }

      args.push(
        "-c:v", "libx264", "-preset", "veryfast",
        "-crf", "23", "-movflags", "+faststart", output
      );

      let finalOutput = output;
let boomRev = null, boomFinal = null;
if (restyle === "boomerang") {
  try {
    boomRev = path.join(work, "reversed.mp4");
    boomFinal = path.join(work, "boomerang.mp4");
    await runFFmpeg(["-nostdin", "-y", "-i", output, "-vf", "reverse", "-an", "-c:v", "libx264", "-preset", "veryfast", boomRev]);
    await runFFmpeg(["-nostdin", "-y", "-i", output, "-i", boomRev, "-filter_complex", "[0:v][1:v]concat=n=2:v=1:a=0[v]", "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", boomFinal]);
    finalOutput = boomFinal;
  } catch (e) { finalOutput = output; }
}

      await runFFmpeg(args);
  let finalOutput = output;
  let boomRev = null, boomFinal = null;
  if (restyle === "boomerang") {
    try {
      boomRev = path.join(work, "reversed.mp4");
      boomFinal = path.join(work, "boomerang.mp4");
      await runFFmpeg(["-nostdin", "-y", "-i", output, "-vf", "reverse", "-an", "-c:v", "libx264", "-preset", "veryfast", boomRev]);
      await runFFmpeg(["-nostdin", "-y", "-i", output, "-i", boomRev, "-filter_complex", "[0:v][1:v]concat=n=2:v=1:a=0[v]", "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", boomFinal]);
      finalOutput = boomFinal;
    } catch (e) { finalOutput = output; }
  }
      res.download(finalOutput, "ai-random-edited.mp4", () => {
        for (const f of [video.path, music?.path, output, boomRev, boomFinal, finalOutput].filter(Boolean)) {
          try { fs.unlinkSync(f); } catch {}
        }
        try { fs.rmSync(work, { recursive: true, force: true }); } catch {}
      });
    } catch (err) {
      for (const f of [video.path, music?.path].filter(Boolean)) {
        try { fs.unlinkSync(f); } catch {}
      }
      try { fs.rmSync(work, { recursive: true, force: true }); } catch {}   console.error("FFMPEG ERROR:", err.message);
      res.status(500).json({
        error: "Video processing failed. Check that the file is a supported video.",
        details: err.message
      });
    }
  }
);

app.listen(PORT, () =>
  console.log(`AI Random Video Editor listening on ${PORT}`)
);
