/**
 * Browser-only helper for attaching a screenshot to feedback. There is deliberately no file
 * upload: the only image that can be sent is a frame the browser captures, re-encoded as a
 * JPEG on the device (max 1600 px) so it stays under the server's ~1 MB limit.
 */
import { FEEDBACK_LIMITS } from './validate';

const MAX_SIDE = 1600;

/** Draws any image source onto a canvas and returns a compact JPEG data URL. */
function shrink(src: CanvasImageSource, w: number, h: number): string {
  let scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  for (let attempt = 0; attempt < 5; attempt++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', 0.82);
    if (url.length <= FEEDBACK_LIMITS.maxImageChars) return url;
    scale *= 0.7;
  }
  throw new Error('image-too-big');
}

/** Screen capture needs getDisplayMedia, which desktop browsers have and phones mostly don't. */
export function canCaptureScreen(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * Asks the browser to share a screen or tab (the person picks it; the current tab is
 * suggested), grabs a single frame and stops sharing straight away. `beforeGrab` runs
 * once permission is given, so the caller can hide its dialog from the picture.
 */
export async function captureScreen(beforeGrab: () => Promise<void> | void): Promise<string> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: 'browser' },
    audio: false,
    preferCurrentTab: true,
    selfBrowserSurface: 'include',
  } as DisplayMediaStreamOptions);
  try {
    await beforeGrab();
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    // Let the dialog disappear and the browser's "sharing" bar settle before the frame is taken.
    await new Promise((r) => setTimeout(r, 450));
    return shrink(video, video.videoWidth, video.videoHeight);
  } finally {
    stream.getTracks().forEach((tr) => tr.stop());
  }
}
