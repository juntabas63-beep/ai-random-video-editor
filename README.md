# AI Random Video Editor — Starter 1.0

A separate Android-installable web app (PWA) with a Node.js + FFmpeg processing backend.

## Current features
- Upload a video from Android or desktop.
- Preview the source clip.
- Automatic mode: simple contrast/saturation enhancement.
- Manual controls: trim start/end and choose 9:16, 16:9, 1:1 or original.
- Optional music track.
- MP4 export.

## Important limitations of this first build
This is a working starter, not yet a full AI editor. Automatic scene selection, silence removal, beat synchronization, speech-to-text captions, AI voiceover and a multi-track timeline are planned for later versions. Uploaded videos are processed temporarily on the server; this starter does not provide permanent storage.

## Run locally
1. Install Node.js 20+ and FFmpeg.
2. Run `npm install`
3. Run `npm start`
4. Open `http://localhost:3000`

## Deploy to Render
1. Create a new GitHub repository and upload these project files.
2. In Render, create a new **Web Service** connected to that repository.
3. Render can use `render.yaml`; confirm the build command installs FFmpeg.
4. Deploy, then open the provided `onrender.com` URL.

## Install on Android
Open the deployed HTTPS URL in Chrome → browser menu (⋮) → **Install app** or **Add to Home screen**.

## Notes
- Large video processing may exceed free hosting memory, CPU or request-time limits.
- Never commit API keys or secrets to GitHub.
- Add authentication, upload quotas, file cleanup and stronger validation before public launch.
