import { save, addCar, keep } from '../save.js';
import * as store from '../store.js';
import { measures } from './model.js';
import { stock } from '../car/build.js';
/** How long the full-size car would be, guessed from how flat the toy is: vans and small cars are tall for their length. */
export const likelyLength = (s) => Math.round(Math.min(5.2, Math.max(3.4, 6.1 - (s.high / s.length) * 5.2)) * 10) / 10;
/** The look of a scanned car that drives like the car `drive`. */
export const scanLook = (d, drive, long) => ({ ...stock(drive), rim: 'toy', rimSize: 0.7, spoiler: '', bumperF: '', bumperR: '', skirts: '', arches: '', hood: '', roof: '', cage: '', exhaust: '', long, geo: (({ mid, k, ...g }) => g)(measures(d.size, long)) });
/** Saves a scan and puts it into the garage as a car of its own. */
export async function adopt(d, { name, drive, long, thumb }) { const id = `s${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`; await store.put('scans', id, d); await store.settle?.(); const c = addCar(drive, { name, scan: id, thumb, look: scanLook(d, drive, long) }); save.cur = c.id; keep(); return c; }
