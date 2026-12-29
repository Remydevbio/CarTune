import { grey, findMarkers } from './markers.js';
import { glance } from './camera.js';
/** Looks for the mat in the live picture while the player walks round the car. */
self.onmessage = ({ data: { id, bitmap, focal = 0.8 } }) => { const w = bitmap.width, h = bitmap.height, g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.drawImage(bitmap, 0, 0); bitmap.close(); let at = null, n = 0; try { const m = findMarkers(grey(g.getImageData(0, 0, w, h).data, w, h), w, h); n = m.length; at = glance(m, w, h, focal); } catch { /* the next picture may be better */ } self.postMessage({ id, n, at }); };
