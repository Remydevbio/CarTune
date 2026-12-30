import { save, addCar, keep } from '../save.js';
import { addToy } from '../data/toys.js';
import { PARTS } from '../data/parts.js';
import * as store from '../store.js';
import { lookOf } from '../import/model.js';
const name_ = (k) => `${k}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
/** Puts a redrawn toy into the garage: a car like all others, with its own entry in the car table. The pattern is too big for the save and goes into the database. */
export async function adopt({ print, v, ...t }, { name, drive, thumb, paid = 0 }) { void v; const id = `toy:${name_('')}`; await store.put('scans', id, { v: 2, print }); await store.settle?.(); (save.toys ??= {})[id] = { ...t, name, drive, thumb }; addToy(id, save.toys[id]); const c = addCar(id, { name, paid, got: [`rim:${t.look.rim}`, ...Object.keys(PARTS).filter((k) => t.look[k]).map((k) => `${k}:${t.look[k]}`)] }); keep(true); return c; }
/** The same for cars that bring their own body: an imported 3D model, or a scan from an earlier version with its photographed skin. */
export async function adoptOwn(d, { name, drive, long, thumb, paid = 0 }) { const id = name_('s'); await store.put('scans', id, d); await store.settle?.(); return addCar(drive, { name, scan: id, thumb, paid, got: d.look?.finish ? [`finish:${d.look.finish}`] : [], look: lookOf(d, drive, long) }); }
