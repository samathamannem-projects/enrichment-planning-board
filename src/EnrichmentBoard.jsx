import { useState, useEffect, useRef, Fragment } from "react";
import {
  LayoutGrid, Store, CheckCircle2, Share2, Plus, Pencil, Trash2, X, Check, Clock,
  MapPin, AlertTriangle, ArrowUp, Printer, Copy, Star, ChevronRight, History, User,
  Lock, LogOut, Cloud, Music, DoorOpen, GraduationCap, Scale, MessageSquare, Search, ChevronDown,
  CalendarDays, Flag, Mail, Users, Phone, Download, Globe,
} from "lucide-react";
import { HISTORICAL_RAW } from "./historicalSeasons.js";
import { SEASON_DATES } from "./seasonDates.js";
import { supabase, supabaseEnabled } from "./supabaseClient.js";

/* ---------------- constants ---------------- */

const LKEY = "enrichment-board-v3";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const CATS = ["STEM", "Art", "Movement", "Music", "Academic"];
const CAT_LABEL = { STEM: "STEM / Chess", Art: "Art", Movement: "Movement", Music: "Music", Academic: "Academic" };
const BALANCE = ["Art", "STEM", "Movement"];
const GRADES = ["K", "1", "2", "3", "4", "5"];

const CARD = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const INPUT = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100";
const BTN = "inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-40";
const BTN_GHOST = "inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50";

const CAT_STYLE = {
  STEM:     { bar: "bg-blue-500",    dot: "bg-blue-500" },
  Art:      { bar: "bg-rose-500",    dot: "bg-rose-500" },
  Movement: { bar: "bg-emerald-500", dot: "bg-emerald-500" },
  Music:    { bar: "bg-amber-500",   dot: "bg-amber-500" },
  Academic: { bar: "bg-violet-500",  dot: "bg-violet-500" },
};
const cs = (t) => CAT_STYLE[t] ?? CAT_STYLE.Academic;

const STATUS = {
  idea:      { label: "Idea",      cls: "bg-slate-100 text-slate-500 border-slate-200" },
  proposed:  { label: "Proposed",  cls: "bg-amber-100 text-amber-700 border-amber-200" },
  confirmed: { label: "Confirmed", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
};
const V_STATUS = {
  to_contact: { label: "To contact", cls: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
  contacted:  { label: "Contacted",  cls: "bg-blue-100 text-blue-700",   dot: "bg-blue-500" },
  responded:  { label: "Responded",  cls: "bg-violet-100 text-violet-700", dot: "bg-violet-500" },
  agreed:     { label: "Agreed",     cls: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500" },
  declined:   { label: "Declined",   cls: "bg-red-100 text-red-600",     dot: "bg-red-500" },
};
const V_ORDER = ["to_contact", "contacted", "responded", "agreed", "declined"];

const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtTime = (t) => {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
const firstChoice = (c) => {
  const v = c.vendors || [];
  return v.filter((x) => x.status !== "declined")[0] || v[0] || null;
};

/* grades */
function parseBand(b) {
  if (!b) return [null, null];
  const g = (x) => {
    x = x.trim().toLowerCase();
    if (x.startsWith("k")) return 0;                 // K, Kinder, Kindergarten
    const m = x.match(/[0-5]/); return m ? Number(m[0]) : null;  // 1, 2nd, "grade 3"
  };
  const parts = String(b).replace(/[–—]/g, "-").split(/\s*(?:-|to|through|thru|&)\s*/i).filter(Boolean);
  if (parts.length >= 2) {
    const a = g(parts[0]), z = g(parts[parts.length - 1]);
    if (a != null && z != null) return [Math.min(a, z), Math.max(a, z)];
  }
  const one = g(String(b));
  return one == null ? [null, null] : [one, one];
}
// Effective grade span for a class: prefer explicit fields, else re-derive from the band.
// This is why a K–2 class always covers Kindergarten even if older records never stored gradeFrom.
function gradeRange(c) {
  if (c.gradeFrom != null && c.gradeTo != null) return [c.gradeFrom, c.gradeTo];
  return parseBand(c.band);
}
function gradeText(c) {
  const [f, t] = gradeRange(c);
  if (f == null || t == null) return c.band || "—";
  return f === t ? GRADES[f] : `${GRADES[f]}–${GRADES[t]}`;
}

/* fuzzy vendor matching */
const KNOWN_VENDORS = [...new Set(HISTORICAL_RAW.flatMap((s) => s.classes.map((c) => c.provider)).filter(Boolean))];
const normV = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function lev(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
function suggestVendor(name) {
  const raw = (name || "").trim();
  const n = normV(raw);
  if (n.length < 3) return null;
  let best = null, score = 0;
  for (const k of KNOWN_VENDORS) {
    if (k === raw) return null;
    const kn = normV(k);
    let sc;
    if (kn === n) sc = 1;
    else if (kn.includes(n) || n.includes(kn)) sc = 0.88;
    else sc = 1 - lev(n, kn) / Math.max(n.length, kn.length);
    if (sc > score) { score = sc; best = k; }
  }
  return score >= 0.72 ? best : null;
}


/* ---------------- potential vendors ---------------- */
// Public info only (names + websites + what the vendor offered on their application). Contact people, emails and
// phone numbers are NOT stored in source (this repo is public) — add them in the app, where they live in the database.
const P_STATUS = {
  prospect:   { label: "Not contacted", cls: "bg-slate-100 text-slate-600",     dot: "bg-slate-400" },
  contacted:  { label: "Contacted",     cls: "bg-blue-100 text-blue-700",       dot: "bg-blue-500" },
  applied:    { label: "Applied",       cls: "bg-violet-100 text-violet-700",   dot: "bg-violet-500" },
  shortlist:  { label: "Shortlisted",   cls: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500" },
  declined:   { label: "Not a fit",     cls: "bg-red-100 text-red-600",         dot: "bg-red-500" },
};
const P_ORDER = ["prospect", "contacted", "applied", "shortlist", "declined"];
const POTENTIAL_SEED = [
  { name: "ThinkAhead Lab", website: "https://www.thinkaheadlab.com", status: "applied", source: "Vendor application, Nov 18 2026",
    offering: "“Make It Real” 3D Design & Printing (K–5): students design in TinkerCAD and run Bambu Lab A1 Mini printers; 3–4 objects go home. No experience needed.",
    pricing: "$33 per student per session", format: "60 min · min 10, max 24 students", days: "Any weekday (prefers ~10 classes per session)",
    notes: "Needs a classroom with a screen, tables and chairs, and 4 power outlets." },
  { name: "Everlove Academy", website: "https://www.everloveacademy.com", status: "applied", source: "Vendor application, Nov 19 2026",
    offering: "Public Speaking & Communication (K–2) and Introduction to Debate (3–5); beginner-friendly. Can tailor storytelling / impromptu modules.",
    pricing: "$28 per student per 60-min session; $35 per 90-min session (final pricing and fees to be agreed)", format: "60 or 90 min · typically 5–15 students", days: "Flexible, any weekday (not confirmed)",
    notes: "Interested in Winter 2027 if there is availability, otherwise Spring 2027. Final showcase possible. Overlaps with Debate (Best Brains) and public speaking." },
  { name: "Kodely LLC", website: "https://www.kodely.io", status: "applied", source: "Vendor application, Nov 12 2026",
    offering: "Little LEGO Inventors (K–2), Rube Goldberg Engineering Lab (1–5), Mini Med School (1–5). Fingerprinted, TB-cleared instructor; materials included; a different class can run each day.",
    pricing: "$30 per student per hour, materials included", format: "60 or 90 min · min 8, max 20", days: "Mon–Fri",
    notes: "Offers a parent showcase in the final class and gives a percentage of each program back to the school (scholarships or PTSA choice). Discussed Winter session with Samatha in October." },
  { name: "Sit and Kit", website: "https://sitandkit.com", status: "applied", source: "Vendor application, Aug 23 2026",
    offering: "Art class, all grades.", pricing: "$20 + tax", format: "60 min · class size shown as “20-Oct” on the form (likely 10–20)", days: "Mon or Fri (flexible, depends on other schools)", notes: "" },
  { name: "CreArt Studioz", website: "https://www.creartstudioz.com" },
  { name: "Coding with Kids", website: "https://www.codingwithkids.com" },
  { name: "Challenge Island", website: "https://www.challenge-island.com" },
  { name: "Jim Cogan Storyteller", website: "https://www.jimcoganstoryteller.com" },
  { name: "Coding Bunnies", website: "https://www.codingbunnies.com" },
  { name: "The Situation Room", website: "https://thesituationroomwa.com" },
  { name: "Code Wiz Kirkland", website: "https://www.thecodewiz.com" },
  { name: "Sticky Fingers Cooking", website: "https://stickyfingerscooking.com/franchise/sammamish" },
  { name: "CTB Basketball", website: "https://www.ctbbasketball.com" },
  { name: "Studio East", website: "https://www.studio-east.org" },
  { name: "DigiPen / Open World", website: "https://www.digipen.edu" },
  { name: "Source to Sound", website: "https://sourcetosound.org" },
  { name: "iCode Redmond", website: "https://www.icodeschool.com" },
  { name: "Noetic Learning", website: "https://www.noetic-learning.com" },
  { name: "Broadway Bound Kids", website: "https://www.broadwayboundkids.org" },
];
const seedPotentialVendors = () => POTENTIAL_SEED.map((v, i) => ({
  id: "pv" + i, name: v.name, website: v.website || "", status: v.status || "prospect", source: v.source || "Candidate list",
  offering: v.offering || "", pricing: v.pricing || "", format: v.format || "", days: v.days || "", contact: "", notes: v.notes || "",
}));
// Loose name match: same vendor even if spelled a little differently (e.g. "Challenge Island of Greater Seattle").
function sameVendor(a, b) {
  const x = normV(a || ""), y = normV(b || "");
  if (!x || !y) return false;
  if (x === y) return true;
  const sx = x.replace(/ /g, ""), sy = y.replace(/ /g, "");
  if (sx === sy) return true;
  if (Math.min(sx.length, sy.length) >= 6 && (sx.includes(sy) || sy.includes(sx))) return true;
  return lev(sx, sy) / Math.max(sx.length, sy.length) <= 0.2;
}

/* rooms + conflicts + preference tiers */
const toMin = (t) => { if (!t) return null; const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const normRoom = (s) => (s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const sameRoom = (x, y) => !!x && !!y && normRoom(x) === normRoom(y);
function timesOverlap(a, b) {
  const as = toMin(a.start), ae = toMin(a.end), bs = toMin(b.start), be = toMin(b.end);
  if (as == null || ae == null || bs == null || be == null) return true;
  return as < be && bs < ae;
}
function roomConflicts(classes) {
  const list = []; const withRoom = classes.filter((c) => c.room && c.day);
  for (let i = 0; i < withRoom.length; i++) for (let j = i + 1; j < withRoom.length; j++) {
    const a = withRoom[i], b = withRoom[j];
    if (a.day === b.day && sameRoom(a.room, b.room) && timesOverlap(a, b)) list.push([a, b]);
  }
  return list;
}
const KNOWN_ROOMS = [...new Set(HISTORICAL_RAW.flatMap((s) => s.classes.map((c) => c.room)).map((r) => (r || "").trim()).filter(Boolean))].sort();
const PREFERRED_ROOMS = ["118", "Art Room", "Gym", "Library", "Portable Class", "Field"];
const FALL2026_ROOMS = ["Art and Science Room", "Gym", "Music Room", "124", "126", "213", "Portable Classroom 376"];
const TIER_LABELS = ["Preferred", "Second choice", "Last resort", "Other"];
function roomTier(name) {
  const n = (name || "").toLowerCase();
  if (n.includes("118") || n.includes("art room") || n.includes("gym")) return 0;
  if (n.includes("library") || n.includes("portable") || n.includes("field")) return 1;
  if (n.includes("pod")) return 2;
  return 3;
}
const byTier = (a, b) => roomTier(a) - roomTier(b) || a.localeCompare(b);

/* ---------------- data sources ---------------- */

function historicalSeasons() {
  return HISTORICAL_RAW.map((s) => ({
    id: genId(), name: s.name, editable: false, yearLong: !!s.yearLong,
    classes: s.classes.map((c) => {
      const [gf, gt] = parseBand(c.band);
      return {
        id: genId(), ...c, gradeFrom: gf, gradeTo: gt, status: "confirmed",
        vendors: c.provider ? [{ id: genId(), name: c.provider, status: "agreed", preferredDays: c.day ? [c.day] : [], contact: "", notes: "" }] : [],
      };
    }),
  }));
}
const newEnrichmentSeason = () => ({ id: genId(), name: "Fall 2026", editable: true, kind: "enrichment", classes: [] });
const newMusicSeason = () => ({ id: genId(), name: "Music 2026–27", editable: true, kind: "music", classes: [] });
const newEditableSeasons = () => [newEnrichmentSeason(), newMusicSeason()];
const editableOf = (d) => d.seasons.filter((s) => s.editable);
// Editable seasons are either "active" (running now) or "planning" (being built). Older saved data has no phase = planning.
const phaseOf = (s) => (s.phase === "active" ? "active" : "planning");
// A brand-new empty enrichment season. Rooms stay shared school-wide; the "relevant rooms" start as a copy of
// the season it is based on (editable per season) and the one-time migrations are pre-marked so nothing re-seeds.
const makeSeason = (name, base) => ({
  id: genId(), name, editable: true, kind: "enrichment", phase: "planning", classes: [],
  rooms: (base && base.rooms) || undefined, relevantRooms: [...((base && base.relevantRooms) || [])],
  musicMovedOut: true, relevantSeeded: true, relevantFixed: true, roomsMigrated: true,
});

// Music classes seed once into the music-planning season (editable, so days/times can change).
function seedMusic(season) {
  if (season.kind !== "music" || season.musicSeeded) return season;
  const raw = HISTORICAL_RAW.find((s) => s.yearLong);
  const musicClasses = (raw ? raw.classes : []).map((c) => {
    const [gf, gt] = parseBand(c.band);
    const vName = c.provider || c.instructor || "";
    return {
      id: genId(), name: c.name, type: c.type, gradeFrom: gf, gradeTo: gt,
      day: c.day, start: c.start, end: c.end, room: c.room, status: "confirmed",
      vendors: vName ? [{ id: genId(), name: vName, status: "agreed", preferredDays: c.day ? [c.day] : [], contact: "", notes: "" }] : [],
    };
  });
  return { ...season, musicSeeded: true, classes: [...musicClasses, ...(season.classes || [])] };
}
const uniq = (a) => [...new Set(a)];
// De-dupe rooms the way sameRoom compares them (case/space-insensitive), keeping the first spelling.
const uniqRooms = (list) => {
  const seen = new Set(); const out = [];
  for (const r of list || []) { if (!r) continue; const k = normRoom(r); if (!seen.has(k)) { seen.add(k); out.push(r.trim()); } }
  return out;
};
// Resolve a loosely-typed room name to an actual room: exact, else by shared number, else by token subset.
function matchRoom(target, rooms) {
  const nt = normRoom(target); const list = rooms || [];
  let hit = list.find((r) => normRoom(r) === nt);
  if (hit) return hit;
  const num = (nt.match(/\d+/) || [])[0];
  if (num) { hit = list.find((r) => (normRoom(r).match(/\d+/g) || []).includes(num)); if (hit) return hit; }
  const tt = nt.split(" ").filter(Boolean);
  hit = list.find((r) => { const rt = normRoom(r).split(" ").filter(Boolean); return tt.length && tt.every((t) => rt.includes(t)); });
  return hit || null;
}
const MUSIC_NAMES = new Set((HISTORICAL_RAW.find((s) => s.yearLong)?.classes || []).map((c) => c.name));
function prepareSeason(season) {
  let s = seedMusic(season);
  // Migration: music now has its own type + its own season (single source of truth).
  if (s.kind === "music" && !s.musicRetyped) {
    s = { ...s, musicRetyped: true, classes: s.classes.map((c) => (MUSIC_NAMES.has(c.name) && c.type !== "Music" ? { ...c, type: "Music" } : c)) };
  }
  if (s.kind !== "music" && !s.musicMovedOut) {
    // Drop stale auto-seeded music copies from the enrichment season; the Music season now supplies them.
    s = { ...s, musicMovedOut: true, classes: (s.classes || []).filter((c) => !MUSIC_NAMES.has(c.name)) };
  }
  if (!s.rooms) s = { ...s, rooms: uniq([...PREFERRED_ROOMS, ...KNOWN_ROOMS]) };
  if (!s.roomsMigrated) s = { ...s, roomsMigrated: true, rooms: uniq([...(s.rooms || []), ...PREFERRED_ROOMS]) };
  if (s.kind !== "music" && !s.relevantSeeded) {
    s = { ...s, relevantSeeded: true, rooms: uniq([...(s.rooms || []), ...FALL2026_ROOMS]), relevantRooms: (s.relevantRooms && s.relevantRooms.length) ? s.relevantRooms : FALL2026_ROOMS };
  }
  if (s.kind !== "music" && !s.relevantFixed && s.relevantRooms) {
    s = { ...s, relevantFixed: true, relevantRooms: uniqRooms(s.relevantRooms.map((t) => matchRoom(t, s.rooms || []) || t)) };
  }
  return s;
}

function combine(editableSeasons, activeSeasonId, potentialVendors) {
  let seeded = editableSeasons.map(prepareSeason);
  if (!seeded.some((s) => s.kind === "music")) seeded = [...seeded, prepareSeason(newMusicSeason())];
  if (!seeded.some((s) => s.kind === "enrichment" || !s.kind)) seeded = [prepareSeason(newEnrichmentSeason()), ...seeded];
  // Rooms are a shared, school-wide list: mirror the union across every editable season so a
  // room added or removed once applies everywhere (and still persists inside each season).
  const sharedRooms = uniqRooms(seeded.flatMap((s) => s.rooms || []));
  seeded = seeded.map((s) => ({ ...s, rooms: sharedRooms }));
  const seasons = [...historicalSeasons(), ...seeded];
  if (!seasons.find((s) => s.id === activeSeasonId)) activeSeasonId = seeded[0]?.id || seasons[0].id;
  return { seasons, activeSeasonId, potentialVendors: Array.isArray(potentialVendors) ? potentialVendors : seedPotentialVendors() };
}
function loadLocal() {
  try {
    const raw = localStorage.getItem(LKEY);
    if (raw) {
      const p = JSON.parse(raw);
      const editable = p.editableSeasons || (p.seasons ? p.seasons.filter((s) => s.editable) : null);
      if (editable && editable.length) return combine(editable, p.activeSeasonId, p.potentialVendors);
    }
  } catch (_) {}
  return combine(newEditableSeasons(), null);
}
function persistLocal(d) {
  try { localStorage.setItem(LKEY, JSON.stringify({ editableSeasons: editableOf(d), activeSeasonId: d.activeSeasonId, potentialVendors: d.potentialVendors })); } catch (_) {}
}
async function cloudLoad(canWrite) {
  const { data: row } = await supabase.from("board_state").select("data").eq("id", "main").maybeSingle();
  if (row && row.data && Array.isArray(row.data.editableSeasons) && row.data.editableSeasons.length) {
    const d = combine(row.data.editableSeasons, row.data.activeSeasonId, row.data.potentialVendors);
    if (!canWrite) { // signed-out visitors open on the season that is running now
      const act = d.seasons.find((s) => s.editable && s.kind !== "music" && phaseOf(s) === "active");
      if (act) d.activeSeasonId = act.id;
    }
    return d;
  }
  const eds = newEditableSeasons();
  if (canWrite) await supabase.from("board_state").upsert({ id: "main", data: { editableSeasons: eds, activeSeasonId: eds[0].id } });
  return combine(eds, eds[0].id);
}
async function cloudSave(d) {
  await supabase.from("board_state").upsert({ id: "main", data: { editableSeasons: editableOf(d), activeSeasonId: d.activeSeasonId, potentialVendors: d.potentialVendors }, updated_at: new Date().toISOString() });
}

/* ---------------- atoms ---------------- */

const Field = ({ label, children }) => (
  <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>{children}</label>
);
const StatusBadge = ({ status }) => {
  const s = STATUS[status] ?? STATUS.idea;
  return <span className={`rounded-md border px-1.5 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>;
};
function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4" style={{ backgroundColor: "rgba(15,23,42,0.5)" }} onClick={onClose}>
      <div className={`mt-8 w-full ${wide ? "max-w-2xl" : "max-w-lg"} rounded-2xl bg-white shadow-2xl`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
function SectionHead({ icon: Icon, title, hint }) {
  return (
    <div className="mb-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Icon size={15} className="text-indigo-500" /> {title}</h3>
      {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

/* ---------------- catalog + class form ---------------- */

function buildCatalog() {
  const map = new Map();
  for (const s of HISTORICAL_RAW) for (const c of s.classes) {
    const key = `${c.name}||${c.type}||${c.band}`;
    if (!map.has(key)) {
      const [gf, gt] = parseBand(c.band);
      map.set(key, { key, name: c.name, type: c.type, band: c.band, gradeFrom: gf, gradeTo: gt, vendors: new Set() });
    }
    if (c.provider) map.get(key).vendors.add(c.provider);
  }
  return [...map.values()].map((e) => ({ ...e, vendors: [...e.vendors] }))
    .sort((a, b) => CATS.indexOf(a.type) - CATS.indexOf(b.type) || a.name.localeCompare(b.name));
}
const CATALOG = buildCatalog();

function CatalogPicker({ onPick }) {
  const [q, setQ] = useState("");
  const ql = q.trim().toLowerCase();
  const rows = CATALOG.filter((e) => !ql || e.name.toLowerCase().includes(ql) || e.vendors.join(" ").toLowerCase().includes(ql) || CAT_LABEL[e.type].toLowerCase().includes(ql));
  return (
    <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reuse from past seasons</span>
        <span className="text-xs text-slate-400">{rows.length} classes</span>
      </div>
      <input className={INPUT} placeholder="Search past classes or vendors…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
        {rows.map((e) => (
          <button key={e.key} onClick={() => onPick(e)} className="flex w-full items-center gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5 text-left hover:border-indigo-300 hover:bg-indigo-50">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${cs(e.type).dot}`} title={CAT_LABEL[e.type]} />
            <span className="text-sm font-medium text-slate-800">{e.name}</span>
            <span className="text-xs text-slate-400">{gradeText(e)}</span>
            <span className="ml-auto truncate pl-2 text-xs text-slate-400">{e.vendors.length ? e.vendors.join(", ") : "no vendor"}</span>
          </button>
        ))}
        {rows.length === 0 && <p className="px-1 py-2 text-sm text-slate-400">No matches.</p>}
      </div>
    </div>
  );
}

function RoomSelect({ value, rooms, onChange }) {
  return (
    <select className={INPUT} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">— none —</option>
      {value && !(rooms || []).some((r) => sameRoom(r, value)) && <option value={value}>{value}</option>}
      {TIER_LABELS.map((label, ti) => {
        const group = (rooms || []).filter((r) => roomTier(r) === ti).sort((a, b) => a.localeCompare(b));
        return group.length ? <optgroup key={label} label={label}>{group.map((r) => <option key={r} value={r}>{r}</option>)}</optgroup> : null;
      })}
    </select>
  );
}

function ClassForm({ initial, onSave, onClose, rooms }) {
  const [f, setF] = useState(initial);
  const [note, setNote] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const valid = f.name.trim() && f.gradeTo >= f.gradeFrom && (!f.end || !f.start || f.end > f.start);
  const pick = (e) => {
    setF((p) => ({ ...p, name: e.name, type: e.type, gradeFrom: e.gradeFrom ?? 0, gradeTo: e.gradeTo ?? 5,
      vendors: e.vendors.map((n) => ({ id: genId(), name: n, status: "to_contact", preferredDays: [], contact: "", notes: "" })) }));
    setNote(e.vendors.length
      ? `Loaded “${e.name}” — ${e.vendors.length} past vendor${e.vendors.length > 1 ? "s" : ""} added to contact. Set the day, time, and room below.`
      : `Loaded “${e.name}”. Set the day, time, and room below.`);
  };
  const vSet = (vs) => setF((p) => ({ ...p, vendors: vs }));
  const vUpd = (id, next) => vSet((f.vendors || []).map((v) => (v.id === id ? next : v)));
  const vAdd = () => vSet([...(f.vendors || []), { id: genId(), name: "", status: "to_contact", preferredDays: [], contact: "", notes: "" }]);
  const vRm = (id) => vSet((f.vendors || []).filter((v) => v.id !== id));
  const vPromote = (id) => { const v = (f.vendors || []).find((x) => x.id === id); vSet([v, ...(f.vendors || []).filter((x) => x.id !== id)]); };

  return (
    <Modal title={f.id ? "Edit class" : "Add class"} onClose={onClose} wide>
      {!f.id && <CatalogPicker onPick={pick} />}
      {note && <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{note}</div>}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Field label="Class name"><input className={INPUT} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Watercolor Painting" /></Field></div>
        <Field label="Activity type"><select className={INPUT} value={f.type} onChange={(e) => set("type", e.target.value)}>{CATS.map((t) => <option key={t} value={t}>{CAT_LABEL[t]}</option>)}</select></Field>
        <Field label="Day"><select className={INPUT} value={f.day} onChange={(e) => set("day", e.target.value)}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select></Field>
        <Field label="Grade from"><select className={INPUT} value={f.gradeFrom} onChange={(e) => set("gradeFrom", Number(e.target.value))}>{GRADES.map((g, i) => <option key={g} value={i}>{g}</option>)}</select></Field>
        <Field label="Grade to"><select className={INPUT} value={f.gradeTo} onChange={(e) => set("gradeTo", Number(e.target.value))}>{GRADES.map((g, i) => <option key={g} value={i}>{g}</option>)}</select></Field>
        <Field label="Start time"><input type="time" className={INPUT} value={f.start} onChange={(e) => set("start", e.target.value)} /></Field>
        <Field label="End time"><input type="time" className={INPUT} value={f.end} onChange={(e) => set("end", e.target.value)} /></Field>
        <Field label="Room"><RoomSelect value={f.room} rooms={rooms} onChange={(v) => set("room", v)} /></Field>
        <Field label="Status"><select className={INPUT} value={f.status} onChange={(e) => set("status", e.target.value)}>{Object.keys(STATUS).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}</select></Field>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">Vendors</span>
          <button onClick={vAdd} className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"><Plus size={12} /> Add vendor</button>
        </div>
        {(f.vendors || []).length === 0 && <p className="text-xs text-slate-400">No vendor yet — add one here, or manage candidates later in the Vendors tab.</p>}
        <div className="space-y-1.5">
          {(f.vendors || []).map((v, i) => {
            const sugg = suggestVendor(v.name);
            return (
              <div key={v.id}>
                <div className="flex items-center gap-2">
                  {i === 0
                    ? <Star size={13} className="shrink-0 fill-amber-400 text-amber-400" title="First choice" />
                    : <button onClick={() => vPromote(v.id)} title="Make first choice" className="shrink-0 rounded p-0.5 text-slate-300 hover:text-amber-500"><ArrowUp size={13} /></button>}
                  <input className={INPUT + " flex-1"} placeholder="Vendor name" value={v.name} onChange={(e) => vUpd(v.id, { ...v, name: e.target.value })} />
                  <select value={v.status} onChange={(e) => vUpd(v.id, { ...v, status: e.target.value })} className={`shrink-0 rounded-xl border border-slate-200 px-2 py-2 text-xs font-medium ${V_STATUS[v.status].cls}`}>{V_ORDER.map((s) => <option key={s} value={s}>{V_STATUS[s].label}</option>)}</select>
                  <button onClick={() => vRm(v.id)} className="shrink-0 rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"><Trash2 size={14} /></button>
                </div>
                {sugg && <div className="mt-0.5 pl-6 text-xs text-slate-500">Did you mean <button onClick={() => vUpd(v.id, { ...v, name: sugg })} className="font-medium text-indigo-600 underline">{sugg}</button>?</div>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
        <button disabled={!valid} onClick={() => onSave({ ...f, name: f.name.trim() })} className={BTN + " px-4"}>{f.id ? "Save changes" : "Add class"}</button>
      </div>
    </Modal>
  );
}

/* ---------------- cards ---------------- */

function EditableCard({ cls, onEdit, onDelete, onToggleConfirm, onDrag, conflict }) {
  const fc = firstChoice(cls);
  return (
    <div draggable onDragStart={() => onDrag(cls.id)} className={`group cursor-grab rounded-xl border bg-white p-2.5 shadow-sm transition active:cursor-grabbing ${conflict ? "border-red-300 ring-1 ring-red-200" : "border-slate-200 hover:border-indigo-200 hover:shadow"}`}>
      <div className="flex items-start justify-between gap-1">
        <span className="text-sm font-semibold leading-tight text-slate-800">{cls.name}</span>
        <div className="flex shrink-0 items-center gap-0.5">
          <button onClick={() => onToggleConfirm(cls.id)} title={cls.status === "confirmed" ? "Un-confirm" : "Confirm for season"} className="rounded p-1 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"><Check size={13} /></button>
          <button onClick={() => onEdit(cls)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><Pencil size={13} /></button>
          <button onClick={() => onDelete(cls.id)} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500"><Trash2 size={13} /></button>
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600">{gradeText(cls)}</span>
        <StatusBadge status={cls.status} />
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-400">
        <span className="flex items-center gap-1"><Clock size={11} />{fmtTime(cls.start)}</span>
        {cls.room && <span className={`flex items-center gap-1 ${conflict ? "font-medium text-red-500" : ""}`}><MapPin size={11} />{cls.room}</span>}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 border-t border-slate-50 pt-1.5 text-xs">
        {fc ? (
          <><span className={`h-2 w-2 shrink-0 rounded-full ${V_STATUS[fc.status].dot}`} /><span className="truncate text-slate-600">{fc.name}</span><span className="ml-auto shrink-0 text-slate-400">{V_STATUS[fc.status].label}</span></>
        ) : <span className="flex items-center gap-1 text-amber-600"><AlertTriangle size={11} /> Needs a vendor</span>}
      </div>
    </div>
  );
}

function ReadOnlyCard({ cls, showStatus }) {
  const fc = firstChoice(cls);
  const cancelled = cls.outcome === "Cancelled";
  return (
    <div className={`rounded-xl border p-2.5 ${cancelled ? "border-slate-200 bg-slate-50" : "border-slate-200 bg-white"}`} style={cancelled ? { opacity: 0.65 } : undefined}>
      <div className="flex items-start justify-between gap-1">
        <span className={`text-sm font-semibold leading-tight text-slate-800 ${cancelled ? "line-through" : ""}`}>{cls.name}</span>
        {cancelled && <span className="shrink-0 rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-600">Cancelled</span>}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-400">
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">{gradeText(cls)}</span>
        {showStatus && !cancelled && <StatusBadge status={cls.status} />}
        <span className="flex items-center gap-1"><Clock size={11} />{fmtTime(cls.start)}</span>
        {cls.room && <span className="flex items-center gap-1"><MapPin size={11} />{cls.room}</span>}
      </div>
      {cls.instructor && <div className="mt-1 flex items-center gap-1 text-xs text-slate-400"><User size={11} />{cls.instructor}</div>}
      <div className="mt-1.5 flex items-center gap-1.5 border-t border-slate-50 pt-1.5 text-xs">
        <span className="truncate text-slate-600">{fc ? fc.name : "—"}</span>
        {!cancelled && cls.capacity > 0 && <span className="ml-auto shrink-0 text-slate-400">{cls.enrolled}/{cls.capacity} enrolled</span>}
      </div>
      {cls.feedback && <div className="mt-1.5 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">{cls.feedback}</div>}
    </div>
  );
}

/* ---------------- plan board (single grid = aligned columns) ---------------- */

function PlanBoard({ classes, readOnly, showStatus, setDragId, onDropCell, onAdd, onEdit, onDelete, onToggleConfirm, conflictIds }) {
  const [over, setOver] = useState(null);
  const cids = conflictIds || new Set();
  return (
    <div className="overflow-x-auto">
      <div className="grid" style={{ gridTemplateColumns: "132px repeat(5, minmax(148px, 1fr))" }}>
        <div className="sticky left-0 z-10 bg-white" />
        {DAYS.map((d) => {
          const have = new Set(classes.filter((c) => c.day === d).map((c) => c.type));
          return (
            <div key={d} className="border-b border-slate-100 px-2 pb-2 text-center">
              <div className="text-sm font-semibold text-slate-700">{d}</div>
              <div className="mt-1 flex justify-center gap-1">
                {BALANCE.map((t) => <span key={t} title={CAT_LABEL[t]} className={`h-1.5 w-1.5 rounded-full ${have.has(t) ? cs(t).bar : "bg-slate-200"}`} />)}
              </div>
            </div>
          );
        })}
        {CATS.map((type) => (
          <Fragment key={type}>
            <div className="sticky left-0 z-10 flex items-center gap-2 border-t border-slate-100 bg-white py-3 pr-2">
              <span className={`h-7 w-1.5 rounded-full ${cs(type).bar}`} />
              <span className="text-sm font-semibold text-slate-700">{CAT_LABEL[type]}</span>
            </div>
            {DAYS.map((day) => {
              const items = classes.filter((c) => c.day === day && c.type === type);
              const isOver = over === `${day}-${type}`;
              const dnd = readOnly ? {} : {
                onDragOver: (e) => { e.preventDefault(); setOver(`${day}-${type}`); },
                onDragLeave: () => setOver(null),
                onDrop: () => { onDropCell(day, type); setOver(null); },
              };
              return (
                <div key={day} {...dnd} className={`space-y-1.5 border-l border-t border-slate-100 p-1.5 transition-colors ${isOver ? "bg-indigo-50" : ""}`} style={{ minHeight: 92 }}>
                  {items.map((c) => readOnly
                    ? <ReadOnlyCard key={c.id} cls={c} showStatus={showStatus} />
                    : <EditableCard key={c.id} cls={c} conflict={cids.has(c.id)} onEdit={onEdit} onDelete={onDelete} onToggleConfirm={onToggleConfirm} onDrag={setDragId} />)}
                  {!readOnly && (
                    <button onClick={() => onAdd(day, type)} className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-200 py-1.5 text-xs text-slate-400 hover:border-indigo-300 hover:text-indigo-500"><Plus size={12} /> Add</button>
                  )}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
      {!readOnly && <p className="mt-3 text-xs text-slate-400">Drag a card to another day or activity to rebalance. The dots under each day show whether Art, STEM, and Movement are covered.</p>}
    </div>
  );
}

/* ---------------- insights (room availability, coverage, balance) ---------------- */

function RoomRow({ name, onRename, onRemove }) {
  const [val, setVal] = useState(name);
  useEffect(() => setVal(name), [name]);
  const commit = () => { const v = val.trim(); if (v && v !== name) onRename(name, v); else setVal(name); };
  return (
    <div className="flex items-center gap-2">
      <input className={INPUT + " flex-1"} value={val} onChange={(e) => setVal(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
      <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">{TIER_LABELS[roomTier(name)]}</span>
      <button onClick={onRemove} className="shrink-0 rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"><Trash2 size={14} /></button>
    </div>
  );
}

const DayHead = ({ extra }) => (
  <div className="grid" style={{ gridTemplateColumns: `150px repeat(5, minmax(0, 1fr))${extra || ""}` }}>
    <div />{DAYS.map((d) => <div key={d} className="pb-2 text-center text-sm font-semibold text-slate-600">{d}</div>)}
    {extra && <div className="pb-2 text-center text-xs font-semibold text-slate-400">Week</div>}
  </div>
);

/* Rooms tab: availability grid for this season's relevant rooms + the full editable room list. */
function RoomsView({ classes, rooms, relevantRooms, onRooms, onRename, onRelevant, seasonName, canEdit }) {
  const [newRoom, setNewRoom] = useState("");
  const used = [...new Set(classes.map((c) => c.room).filter(Boolean))];
  const allRooms = uniqRooms([...(rooms || []), ...used]).sort(byTier);
  const relevant = (relevantRooms && relevantRooms.length) ? uniqRooms(relevantRooms.map((r) => allRooms.find((x) => sameRoom(x, r)) || r)).sort((a, b) => a.localeCompare(b)) : allRooms;
  const isRel = (r) => (relevantRooms || []).some((x) => sameRoom(x, r));
  const toggleRel = (r) => { const cur = relevantRooms || []; onRelevant(cur.some((x) => sameRoom(x, r)) ? cur.filter((x) => !sameRoom(x, r)) : [...cur, r]); };
  const conflicts = roomConflicts(classes);
  const conflictIds = new Set();
  conflicts.forEach(([a, b]) => { conflictIds.add(a.id); conflictIds.add(b.id); });
  const addRoom = () => { const r = newRoom.trim(); if (r && !(rooms || []).some((x) => sameRoom(x, r))) onRooms([...(rooms || []), r]); setNewRoom(""); };
  const removeRoom = (i) => onRooms(rooms.filter((_, x) => x !== i));

  return (
    <div className="space-y-4">
      <div className={CARD + " p-4"}>
        <SectionHead icon={DoorOpen} title={`Room availability — ${seasonName}`} hint="Only the rooms relevant to this season. Green means free that day; red is a double-booking." />
        {conflicts.length > 0 && (
          <ul className="mb-3 space-y-0.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600">
            {conflicts.map(([a, b], i) => <li key={i}>“{a.name}” &amp; “{b.name}” — {a.room}, {a.day} ({fmtTime(a.start)}–{fmtTime(a.end)} vs {fmtTime(b.start)}–{fmtTime(b.end)})</li>)}
          </ul>
        )}
        <div className="overflow-x-auto"><div style={{ minWidth: 720 }}>
          <DayHead />
          {relevant.length === 0 && <p className="py-2 text-sm text-slate-400">No relevant rooms selected yet.</p>}
          {relevant.map((room) => (
            <div key={room} className="grid border-t border-slate-50" style={{ gridTemplateColumns: "150px repeat(5, minmax(0, 1fr))" }}>
              <div className="flex items-center py-2 pr-2 text-sm font-medium text-slate-600">{room}</div>
              {DAYS.map((day) => {
                const inCell = classes.filter((c) => sameRoom(c.room, room) && c.day === day);
                const conflict = inCell.some((c) => conflictIds.has(c.id));
                return (
                  <div key={day} className={`space-y-0.5 border-l border-slate-50 p-1.5 ${conflict ? "bg-red-50" : ""}`}>
                    {inCell.length === 0
                      ? <span className="text-xs font-medium text-emerald-500">free</span>
                      : inCell.map((c) => <div key={c.id} className={`truncate text-xs ${conflict ? "font-medium text-red-600" : "text-slate-600"}`}>{c.name} · {fmtTime(c.start)}</div>)}
                  </div>
                );
              })}
            </div>
          ))}
        </div></div>
        {canEdit && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">{seasonName} rooms — tap to include or exclude from availability</p>
            <div className="flex flex-wrap gap-1.5">
              {allRooms.map((r) => {
                const on = isRel(r);
                return <button key={r} onClick={() => toggleRel(r)} className={`rounded-lg border px-2.5 py-1 text-sm ${on ? "border-indigo-300 bg-indigo-50 font-medium text-indigo-700" : "border-slate-200 bg-white text-slate-400"}`}>{on ? "✓ " : ""}{r}</button>;
              })}
            </div>
          </div>
        )}
      </div>

      <div className={CARD + " p-4"}>
        <SectionHead icon={LayoutGrid} title="All rooms" hint={canEdit ? "Every room you can assign, shared across all seasons. Add or remove here; renaming one updates every class using it." : "Every room, grouped by preference tier."} />
        {canEdit ? (
          <>
            <div className="grid max-w-2xl gap-1.5 sm:grid-cols-2">
              {(rooms || []).slice().sort(byTier).map((r) => {
                const i = rooms.indexOf(r);
                return <RoomRow key={r + i} name={r} onRename={onRename} onRemove={() => removeRoom(i)} />;
              })}
              {(rooms || []).length === 0 && <p className="text-sm text-slate-400">No rooms yet.</p>}
            </div>
            <div className="mt-3 flex max-w-sm gap-2">
              <input className={INPUT} placeholder="Add a room…" value={newRoom} onChange={(e) => setNewRoom(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addRoom()} />
              <button onClick={addRoom} className={BTN}>Add</button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {allRooms.map((r) => <span key={r} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-sm text-slate-600"><span className="rounded bg-slate-100 px-1 text-xs text-slate-400">{TIER_LABELS[roomTier(r)]}</span>{r}</span>)}
          </div>
        )}
      </div>
    </div>
  );
}

/* Insights tab: grade coverage + category balance. */
function CoveragePanel({ classes }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={CARD + " p-4"}>
        <SectionHead icon={GraduationCap} title="Classes per grade / day" hint="How many classes each grade can enroll in on each day. Red 0 means no option that day." />
        <div className="overflow-x-auto"><div style={{ minWidth: 380 }}>
          <DayHead />
          {GRADES.map((g, gi) => (
            <div key={g} className="grid border-t border-slate-100" style={{ gridTemplateColumns: "150px repeat(5, minmax(0, 1fr))" }}>
              <div className="flex items-center py-2 pr-2 text-sm font-medium text-slate-600">Grade {g}</div>
              {DAYS.map((day) => {
                const n = classes.filter((c) => { const [gf, gt] = gradeRange(c); return c.day === day && gf != null && gt != null && gi >= gf && gi <= gt; }).length;
                return (
                  <div key={day} className="flex items-center justify-center border-l border-slate-100 py-2 text-sm">
                    {n > 0 ? <span className="font-semibold text-slate-700">{n}</span>
                           : <span className="grid h-5 w-5 place-items-center rounded-full bg-red-50 text-xs text-red-300">0</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div></div>
      </div>

      <div className={CARD + " p-4"}>
        <SectionHead icon={Scale} title="Category balance" hint="Classes per category each day, with the week's total. Zeros flag thin spots." />
        <div className="overflow-x-auto"><div style={{ minWidth: 420 }}>
          <DayHead extra=" 64px" />
          {CATS.map((cat) => {
            const total = classes.filter((c) => c.type === cat).length;
            return (
              <div key={cat} className="grid border-t border-slate-100" style={{ gridTemplateColumns: "150px repeat(5, minmax(0, 1fr)) 64px" }}>
                <div className="flex items-center gap-2 py-2 pr-2"><span className={`h-2.5 w-2.5 rounded-full ${cs(cat).dot}`} /><span className="text-sm font-medium text-slate-600">{CAT_LABEL[cat]}</span></div>
                {DAYS.map((day) => {
                  const n = classes.filter((c) => c.type === cat && c.day === day).length;
                  return <div key={day} className="flex items-center justify-center border-l border-slate-100 py-2 text-sm">{n > 0 ? <span className="font-medium text-slate-700">{n}</span> : <span className="text-slate-300">0</span>}</div>;
                })}
                <div className="flex items-center justify-center py-2 text-sm font-semibold text-slate-500">{total}</div>
              </div>
            );
          })}
        </div></div>
      </div>
    </div>
  );
}

/* Feedback tab (signed-in only): parent feedback per class — vendor, season, rating, comments. */
function Stars({ rating }) {
  if (rating == null) return <span className="text-xs text-slate-400">no rating</span>;
  return (
    <span className="inline-flex items-center gap-0.5" title={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={13} className={i <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-slate-200"} />)}
      <span className="ml-1 text-xs font-semibold text-slate-600">{rating.toFixed(1)}</span>
    </span>
  );
}
function FeedbackCard({ f }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={CARD + " p-4"}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-sm font-semibold text-slate-800">{f.name}</span>
        <Stars rating={f.rating} />
        <span className="text-xs text-slate-400">{f.responses} response{f.responses === 1 ? "" : "s"}</span>
        {f.wouldRepeat != null && <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">{f.wouldRepeat}% would repeat</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-1"><Store size={12} /> {f.vendor || "vendor not recorded"}</span>
        <span className="flex items-center gap-1"><History size={12} /> {f.seasons.join(", ")}</span>
      </div>
      {f.comments.length > 0 && (
        <>
          <button onClick={() => setOpen((o) => !o)} className="mt-2 flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700">
            <MessageSquare size={12} /> {f.comments.length} comment{f.comments.length === 1 ? "" : "s"} <ChevronDown size={12} className={open ? "rotate-180 transition" : "transition"} />
          </button>
          {open && (
            <ul className="mt-2 space-y-2 border-t border-slate-100 pt-2">
              {f.comments.map((c, i) => (
                <li key={i} className="text-sm text-slate-600">
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">{c.season}{c.rating ? ` · ★${c.rating}` : ""}</span>
                  “{c.text}”
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
const COMMIT_LABEL = { one: "One class", half: "Half the classes", all: "All classes (season)" };
const BENCH_ID = "__bench__";
function ChaperonesView({ classes, seasonName, readOnly = false, initialRows = null }) {
  const [rows, setRows] = useState(initialRows); // null = loading
  const [err, setErr] = useState("");
  const [form, setForm] = useState(null); // { kind, classId, className, name, commitment, email, phone, status, notes }
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState(null);   // staff-managed public view-only PIN
  const [pinMsg, setPinMsg] = useState("");

  useEffect(() => {
    if (initialRows !== null) return; // read-only view is handed its rows
    let alive = true;
    (async () => {
      if (!supabaseEnabled) { setRows([]); return; }
      const { data, error } = await supabase.from("class_chaperones").select("*").order("updated_at", { ascending: true });
      if (!alive) return;
      if (error) { setErr(error.message); setRows([]); } else setRows(data || []);
      const cfg = await supabase.from("app_config").select("value").eq("key", "chaperone_pin").maybeSingle();
      if (alive && !cfg.error && cfg.data) setPin(cfg.data.value || "");
    })();
    return () => { alive = false; };
  }, []);

  const savePin = async () => {
    setPinMsg("");
    const { error } = await supabase.from("app_config").update({ value: (pin || "").trim() }).eq("key", "chaperone_pin");
    setPinMsg(error ? "Couldn't save PIN." : "Saved.");
  };

  const byClass = {};
  (rows || []).forEach((r) => { (byClass[r.class_id] = byClass[r.class_id] || []).push(r); });
  const bench = (byClass[BENCH_ID] || []).filter((r) => !r.season || r.season === seasonName); // bench is per season

  const openAdd = (c) => setForm({ kind: "class", classId: c.id, className: c.name, name: "", commitment: "one", email: "", phone: "", status: "finalizing", notes: "" });
  const openBench = () => setForm({ kind: "bench", classId: BENCH_ID, className: "On-call bench", name: "", commitment: "all", email: "", phone: "", status: "agreed", notes: "" });
  const openEdit = (r) => setForm({ kind: r.class_id === BENCH_ID ? "bench" : "class", editId: r.id, classId: r.class_id, className: r.class_name, name: r.name || "", commitment: r.commitment || "one", email: r.email || "", phone: r.phone || "", status: r.status || "finalizing", notes: r.notes || "" });

  const save = async () => {
    if (!form || busy) return;
    setBusy(true);
    const row = { season: seasonName, class_id: form.classId, class_name: form.className, name: form.name.trim(), commitment: form.commitment, email: form.email.trim(), phone: form.phone.trim(), status: form.status, notes: (form.notes || "").trim(), updated_at: new Date().toISOString() };
    if (form.editId) {
      const { data, error } = await supabase.from("class_chaperones").update(row).eq("id", form.editId).select().single();
      setBusy(false);
      if (error) { setErr(error.message); return; }
      setRows((rs) => rs.map((x) => (x.id === form.editId ? data : x)));
    } else {
      const { data, error } = await supabase.from("class_chaperones").insert(row).select().single();
      setBusy(false);
      if (error) { setErr(error.message); return; }
      setRows((rs) => [...(rs || []), data]);
    }
    setForm(null);
  };
  const toggleStatus = async (r) => {
    const next = r.status === "agreed" ? "finalizing" : "agreed";
    const { data, error } = await supabase.from("class_chaperones").update({ status: next, updated_at: new Date().toISOString() }).eq("id", r.id).select().single();
    if (!error && data) setRows((rs) => rs.map((x) => (x.id === r.id ? data : x)));
  };
  const del = async (r) => {
    const { error } = await supabase.from("class_chaperones").delete().eq("id", r.id);
    if (!error) setRows((rs) => rs.filter((x) => x.id !== r.id));
  };

  const covered = classes.filter((c) => (byClass[c.id] || []).length > 0).length;
  const isBench = (r) => r.class_id === BENCH_ID;
  const statusText = (r) => (r.status === "agreed" ? (isBench(r) ? "✓ Available" : "✓ Agreed") : (isBench(r) ? "Confirming" : "Finalizing"));

  const renderRow = (r) => (
    <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
      <span className="font-medium text-slate-800">{r.name || "—"}</span>
      {!isBench(r) && <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600">{COMMIT_LABEL[r.commitment] || r.commitment}</span>}
      {r.notes && <span className="text-xs text-slate-500">{r.notes}</span>}
      {r.email && <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600"><Mail size={12} />{r.email}</a>}
      {r.phone && <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600"><Phone size={12} />{r.phone}</a>}
      {readOnly
        ? <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === "agreed" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{statusText(r)}</span>
        : <>
            <button onClick={() => toggleStatus(r)} title="Click to toggle" className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === "agreed" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{statusText(r)}</button>
            <button onClick={() => openEdit(r)} title="Edit" className="text-slate-300 hover:text-indigo-600"><Pencil size={13} /></button>
            <button onClick={() => del(r)} title="Remove" className="text-slate-300 hover:text-red-500"><Trash2 size={14} /></button>
          </>}
    </div>
  );

  const renderForm = (matchClassId) => (!readOnly && form && form.classId === matchClassId ? (
    <div className="mt-3 grid gap-2 rounded-xl border border-indigo-100 bg-indigo-50 p-3 sm:grid-cols-2">
      <div className="text-xs font-semibold text-slate-500 sm:col-span-2">{form.editId ? "Edit details" : "New chaperone"}</div>
      <input className={INPUT} placeholder="Parent / volunteer name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      {form.kind === "class"
        ? <select className={INPUT} value={form.commitment} onChange={(e) => setForm({ ...form, commitment: e.target.value })}><option value="one">One class</option><option value="half">Half the classes</option><option value="all">All classes (whole season)</option></select>
        : <input className={INPUT} placeholder="Availability — e.g. Mon/Tue, 1 day notice" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />}
      <input className={INPUT} placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input className={INPUT} placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      <select className={INPUT + " sm:col-span-2"} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
        {form.kind === "bench"
          ? <><option value="agreed">Approved &amp; available</option><option value="finalizing">Still confirming</option></>
          : <><option value="finalizing">Still finalizing / in contact</option><option value="agreed">Agreed / confirmed</option></>}
      </select>
      <div className="flex items-center gap-2 sm:col-span-2">
        <button onClick={save} disabled={busy || !form.name.trim()} className={BTN}><Check size={14} /> Save</button>
        <button onClick={() => setForm(null)} className={BTN_GHOST}><X size={14} /> Cancel</button>
      </div>
    </div>
  ) : null);

  return (
    <div className="space-y-4">
      <div className={CARD + " p-4"}>
        <SectionHead icon={Users} title={`Chaperones — ${seasonName}`} hint={readOnly ? "View-only. Please keep parent contact details within the PTSA." : "Parent emails and phone numbers live in a separate sign-in-only table. Signed-out visitors can see this list only with the view-only PIN below."} />
        {rows !== null && !err && <p className="mt-1 text-sm text-slate-500">{covered} of {classes.length} classes have a chaperone listed. A class needs at least one to run.</p>}
        {!readOnly && pin !== null && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="text-sm font-medium text-slate-600">View-only PIN for non-staff:</span>
            <input className={INPUT + " w-28"} value={pin} onChange={(e) => setPin(e.target.value)} />
            <button onClick={savePin} className={BTN_GHOST}><Check size={14} /> Save PIN</button>
            {pinMsg && <span className="text-xs text-slate-500">{pinMsg}</span>}
          </div>
        )}
      </div>

      {rows === null && <p className="py-10 text-center text-slate-400">Loading chaperones…</p>}
      {err && <div className={CARD + " p-4 text-sm text-red-600"}>Couldn't load chaperones: {err}</div>}

      {rows !== null && !err && (
        <div className={CARD + " border-indigo-200 p-4"}>
          <div className="flex items-start justify-between gap-2">
            <SectionHead icon={Users} title="On-call bench" hint="General backup chaperones available at short notice — not tied to any class. Pull from here when a class is short a parent." />
            {!readOnly && <button onClick={openBench} className={BTN_GHOST + " shrink-0"}><Plus size={14} /> Add</button>}
          </div>
          {bench.length > 0 && <div className="mt-3 space-y-2">{bench.map(renderRow)}</div>}
          {renderForm(BENCH_ID)}
          {bench.length === 0 && !(form && form.classId === BENCH_ID) && <p className="mt-2 text-xs text-slate-400">No backup chaperones yet — add people who can step in on short notice.</p>}
        </div>
      )}

      {rows !== null && !err && classes.map((c) => {
        const list = byClass[c.id] || [];
        return (
          <div key={c.id} className={CARD + " p-4"}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-800">{c.name}</div>
                <div className="text-xs text-slate-500">{c.day} · {fmtTime(c.start)}{c.room ? ` · ${c.room}` : ""} · {gradeText(c)}</div>
              </div>
              {!readOnly && <button onClick={() => openAdd(c)} className={BTN_GHOST + " shrink-0"}><Plus size={14} /> Chaperone</button>}
            </div>
            {list.length > 0 && <div className="mt-3 space-y-2">{list.map(renderRow)}</div>}
            {renderForm(c.id)}
            {list.length === 0 && !(form && form.classId === c.id) && <p className="mt-2 text-xs text-amber-600">No chaperone yet — this class needs one to run.</p>}
          </div>
        );
      })}
      {rows !== null && !err && classes.length === 0 && <p className="py-10 text-center text-slate-400">No classes in this season yet.</p>}
    </div>
  );
}

function ChaperonesGate({ classes, seasonName }) {
  const [pin, setPin] = useState("");
  const [rows, setRows] = useState(null); // null = locked
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!pin.trim() || busy) return;
    setBusy(true); setErr("");
    if (!supabaseEnabled) { setBusy(false); setErr("Not available."); return; }
    const { data, error } = await supabase.rpc("get_chaperones", { p_pin: pin.trim() });
    setBusy(false);
    if (error) { setErr("That PIN didn't work. Ask the enrichment coordinator for the view-only PIN."); return; }
    setRows(data || []);
  };
  if (rows !== null) return <ChaperonesView classes={classes} seasonName={seasonName} readOnly initialRows={rows} />;
  return (
    <div className={CARD + " mx-auto max-w-sm p-6 text-center"}>
      <Lock size={22} className="mx-auto mb-2 text-slate-400" />
      <h3 className="text-lg font-semibold text-slate-800">Chaperones — enter PIN</h3>
      <p className="mt-1 text-sm text-slate-500">This view is for PTSA volunteers. Ask the enrichment coordinator for the view-only PIN.</p>
      <input className={INPUT + " mt-4 text-center"} type="password" inputMode="numeric" placeholder="PIN" value={pin} onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      <button onClick={submit} disabled={busy || !pin.trim()} className={BTN + " mt-3 w-full"}>{busy ? "Checking…" : "View chaperones"}</button>
    </div>
  );
}

function FeedbackView() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);   // null = loading
  const [err, setErr] = useState("");
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!supabaseEnabled) { setRows([]); return; }
      const { data, error } = await supabase.from("class_feedback").select("*").order("rating", { ascending: false });
      if (!alive) return;
      if (error) { setErr(error.message); setRows([]); }
      else setRows((data || []).map((r) => ({ ...r, wouldRepeat: r.would_repeat, comments: r.comments || [] })));
    })();
    return () => { alive = false; };
  }, []);

  const ql = q.trim().toLowerCase();
  const list = rows || [];
  const shown = list.filter((f) => !ql || f.name.toLowerCase().includes(ql) || (f.vendor || "").toLowerCase().includes(ql) || (f.comments || []).some((c) => (c.text || "").toLowerCase().includes(ql)));

  return (
    <div className="space-y-4">
      <div className={CARD + " p-4"}>
        <SectionHead icon={MessageSquare} title="Parent feedback by class" hint="From the Fall 2025 and Winter 2026 family surveys. Private to signed-in staff; parent names and contact details removed." />
        <div className="relative max-w-md">
          <Search size={15} className="pointer-events-none absolute left-3 top-2.5 text-slate-400" />
          <input className={INPUT + " pl-9"} placeholder="Search class, vendor, or a comment…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {rows === null && <p className="py-10 text-center text-slate-400">Loading feedback…</p>}
      {err && <div className={CARD + " p-4 text-sm text-red-600"}>Couldn't load feedback: {err}</div>}
      {rows !== null && !err && list.length === 0 && (
        <div className={CARD + " p-4 text-sm text-slate-500"}>
          No feedback loaded yet. Run the one-time <code className="rounded bg-slate-100 px-1">feedback_seed.sql</code> in your Supabase SQL editor to populate the private staff-only table.
        </div>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {shown.map((f) => <FeedbackCard key={f.id ?? f.name} f={f} />)}
      </div>
      {rows !== null && list.length > 0 && shown.length === 0 && <p className="py-10 text-center text-slate-400">No feedback matches “{q}”.</p>}
    </div>
  );
}

/* ---------------- dates ---------------- */
const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const isoOf = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
const spanDates = (e) => { if (!e.end) return [e.start]; const out = []; let d = parseISO(e.start); const end = parseISO(e.end); while (d <= end) { out.push(isoOf(d)); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); } return out; };
const fmtDate = (s) => parseISO(s).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const todayMid = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
const daysUntil = (s) => Math.round((parseISO(s) - todayMid()) / 86400000);
const relText = (s) => { const n = daysUntil(s); return n === 0 ? "today" : n > 0 ? `in ${n} day${n === 1 ? "" : "s"}` : `${-n} day${n === -1 ? "" : "s"} ago`; };
const relStyle = (s) => { const n = daysUntil(s); return n < 0 ? "bg-slate-100 text-slate-400" : n === 0 ? "bg-indigo-100 text-indigo-700" : n <= 14 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"; };
function datesForSeason(season) {
  if (!season) return null;
  if (season.kind === "music") return { ...SEASON_DATES.music, kind: "music" };
  const w = (season.name || "").split(" ")[0].toLowerCase(); // Fall / Winter / Spring
  return SEASON_DATES.enrichment.find((s) => s.name.toLowerCase().includes(w)) || SEASON_DATES.enrichment[0];
}

// Enrichment classes meet 4–5pm (16:00–17:00). Decide if a PTSA time string overlaps that window.
function clashClock(t) {
  const m = /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i.exec(t || "");
  if (!m) return null;
  let h = +m[1]; const mi = +(m[2] || 0); const ap = (m[3] || "").toUpperCase();
  if (ap === "PM" && h < 12) h += 12; if (ap === "AM" && h === 12) h = 0;
  return h * 60 + mi;
}
function touches45(time) {
  if (!time) return "unknown";
  const W0 = 960, W1 = 1020;
  const parts = String(time).split(/[–—-]/);
  const ap = (/(AM|PM)/i.exec(time) || [])[0] || "";
  const st = clashClock(/(AM|PM)/i.test(parts[0]) ? parts[0] : parts[0] + " " + ap);
  const en = parts[1] ? clashClock(parts[1]) : null;
  if (st == null) return "unknown";
  if (en == null) return (st >= W0 && st <= W1) ? "yes" : "no";
  return (st < W1 && en > W0) ? "yes" : "no";
}

function DatesView({ season }) {
  const list = [
    ...SEASON_DATES.enrichment.map((s) => ({ ...s, kind: "enrichment" })),
    { ...SEASON_DATES.music, kind: "music" },
  ];
  const start = (() => {
    if (season?.kind === "music") return list.length - 1;
    const w = (season?.name || "").split(" ")[0].toLowerCase();
    const i = list.findIndex((s) => s.name.toLowerCase().includes(w));
    return i >= 0 ? i : 0;
  })();
  const [idx, setIdx] = useState(start);
  const s = list[idx];
  const cal = SEASON_DATES.calendar;
  const isMusic = s.kind === "music";
  const actDates = isMusic ? [] : (cal.activity[s.name.replace(/^Enrichment /, "")] || []);
  const actSet = new Set(actDates);
  const range = isMusic ? ["2026-09-01", "2027-06-30"] : (actDates.length ? [actDates[0], actDates[actDates.length - 1]] : ["", ""]);
  const inRange = (d) => d >= range[0] && d <= range[1];
  const ptsa = (cal.ptsa || []).filter((e) => inRange(e.start) || (e.end && inRange(e.end))).sort((a, b) => a.start.localeCompare(b.start));
  const clashOf = (e) => touches45(e.time) === "yes" && spanDates(e).some((d) => actSet.has(d));
  const noClass = (cal.noSchool || []).filter(inRange).sort();
  const halfDays = Object.entries(cal.halfDays || {}).filter(([d]) => actSet.has(d)).map(([d, label]) => ({ date: d, label })).sort((a, b) => a.date.localeCompare(b.date));
  const makeupDays = ((cal.makeup && cal.makeup[s.name.replace(/^Enrichment /, "")]) || []).slice().sort();
  const typeBadge = { family: "bg-fuchsia-100 text-fuchsia-700", meeting: "bg-slate-100 text-slate-600", coffee: "bg-amber-100 text-amber-700", school: "bg-sky-100 text-sky-700", week: "bg-indigo-100 text-indigo-700" };
  const evDate = (e) => (e.end ? `${fmtDate(e.start)} – ${fmtDate(e.end)}` : fmtDate(e.start));
  const clashCount = ptsa.filter(clashOf).length;

  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        {list.map((x, i) => (
          <button key={x.name} onClick={() => setIdx(i)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${i === idx ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
            {x.name.replace("Enrichment ", "")}
          </button>
        ))}
      </div>

      <div className={CARD + " p-4"}>
        <SectionHead icon={CalendarDays} title="Planning milestones" hint="Key prep dates for this season. Times shown relative to today." />
        <ul className="divide-y divide-slate-100">
          {(s.milestones || []).map((m, i) => (
            <li key={i} className="flex items-center gap-3 py-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-50 text-indigo-600"><Flag size={14} /></span>
              <span className="text-sm font-medium text-slate-700">{m.label}</span>
              <span className="text-sm text-slate-500">{fmtDate(m.date)}</span>
              <span className={`ml-auto rounded-md px-2 py-0.5 text-xs font-semibold ${relStyle(m.date)}`}>{relText(m.date)}</span>
            </li>
          ))}
          {(s.milestones || []).length === 0 && <li className="py-2 text-sm text-slate-400">No milestones recorded.</li>}
        </ul>
        {s.start && <p className="mt-2 text-xs text-slate-400">Calendar starts {fmtDate(s.start)}.</p>}
      </div>

      {s.sessionsPerDay && Object.keys(s.sessionsPerDay).length > 0 && (
        <div className={CARD + " p-4"}>
          <SectionHead icon={Clock} title="Sessions per day" hint={`How many times each weekday meets across the ${s.weeks || ""}-week session. Enrichment runs Mon/Tue/Thu/Fri — no Wednesday.`} />
          <div className="flex flex-wrap gap-2">
            {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
              <span key={d} className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600"><span className="font-semibold text-slate-800">{d}</span> · {s.sessionsPerDay[d] ?? "—"} wk</span>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={CARD + " p-4"}>
          <SectionHead icon={AlertTriangle} title="PTSA events" hint={clashCount > 0 ? `${clashCount} overlap the 4–5pm class window (highlighted).` : "From the Horace Mann PTSA calendar, within this season."} />
          {ptsa.length === 0 ? <p className="text-sm text-slate-400">No PTSA events in this window.</p> : (
            <ul className="space-y-1.5">
              {ptsa.map((e, i) => {
                const clash = clashOf(e);
                return (
                  <li key={i} className={`rounded-xl border px-3 py-2 text-sm ${clash ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"}`}>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium text-slate-800">{e.label}</span>
                      <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${typeBadge[e.type] || "bg-slate-100 text-slate-600"}`}>{e.type}</span>
                      {clash && <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-700">overlaps 4–5pm class</span>}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">{evDate(e)}{e.time ? ` · ${e.time}` : ""}</div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className={CARD + " p-4"}>
          <SectionHead icon={CalendarDays} title="No-class days" hint="District no-school days that fall within this season." />
          {noClass.length === 0 ? <p className="text-sm text-slate-400">None in this window.</p> : (
            <ul className="space-y-1.5">
              {noClass.map((d, i) => (
                <li key={i} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  <X size={14} className="shrink-0 text-slate-400" /><span className="font-medium text-slate-700">{(cal.noSchoolLabels && cal.noSchoolLabels[d]) || "No school"}</span><span className="text-slate-400">— {fmtDate(d)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {halfDays.length > 0 && (
          <div className={CARD + " p-4"}>
            <SectionHead icon={AlertTriangle} title="Half days (early release)" hint="Early-release days that land on a class day — enrichment may be affected." />
            <ul className="space-y-1.5">
              {halfDays.map((h, i) => (
                <li key={i} className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm">
                  <AlertTriangle size={14} className="shrink-0 text-red-500" /><span className="font-medium text-slate-800">{h.label}</span><span className="text-slate-500">— {fmtDate(h.date)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {makeupDays.length > 0 && (
          <div className={CARD + " p-4"}>
            <SectionHead icon={CalendarDays} title="Makeup days (if needed)" hint="Reserved days to make up any class cancelled during the season — not regular class days." />
            <ul className="space-y-1.5">
              {makeupDays.map((dd, i) => (
                <li key={i} className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
                  <CalendarDays size={14} className="shrink-0 text-amber-500" /><span className="font-medium text-slate-800">Makeup day</span><span className="text-slate-500">— {fmtDate(dd)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function VendorRow({ v, first, onUpdate, onRemove, onPromote }) {
  const toggleDay = (d) => {
    const has = v.preferredDays.includes(d);
    onUpdate({ ...v, preferredDays: has ? v.preferredDays.filter((x) => x !== d) : [...v.preferredDays, d] });
  };
  const sugg = suggestVendor(v.name);
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-center gap-2">
        {first ? <Star size={14} className="shrink-0 fill-amber-400 text-amber-400" title="First choice" />
          : <button onClick={onPromote} title="Make first choice" className="shrink-0 rounded p-0.5 text-slate-300 hover:text-amber-500"><ArrowUp size={14} /></button>}
        <input className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-sm font-medium text-slate-800 focus:border-indigo-300 focus:outline-none" value={v.name} onChange={(e) => onUpdate({ ...v, name: e.target.value })} />
        <select value={v.status} onChange={(e) => onUpdate({ ...v, status: e.target.value })} className={`rounded-lg px-2 py-1 text-xs font-medium ${V_STATUS[v.status].cls}`}>{V_ORDER.map((s) => <option key={s} value={s}>{V_STATUS[s].label}</option>)}</select>
        <button onClick={onRemove} className="shrink-0 rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"><Trash2 size={13} /></button>
      </div>
      {sugg && <div className="mt-1 pl-6 text-xs text-slate-500">Did you mean <button onClick={() => onUpdate({ ...v, name: sugg })} className="font-medium text-indigo-600 underline">{sugg}</button>?</div>}
      <div className="mt-2 flex flex-wrap items-center gap-1 pl-6">
        <span className="text-xs text-slate-400">Prefers:</span>
        {DAYS.map((d) => <button key={d} onClick={() => toggleDay(d)} className={`rounded px-1.5 py-0.5 text-xs ${v.preferredDays.includes(d) ? "bg-indigo-100 text-indigo-700" : "bg-slate-50 text-slate-400 hover:bg-slate-100"}`}>{d}</button>)}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 pl-6">
        <input className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 focus:outline-none" placeholder="Contact (email / phone)" value={v.contact} onChange={(e) => onUpdate({ ...v, contact: e.target.value })} />
        <input className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 focus:outline-none" placeholder="Notes" value={v.notes} onChange={(e) => onUpdate({ ...v, notes: e.target.value })} />
      </div>
    </div>
  );
}

function VendorClassBlock({ c, onClassVendors, show }) {
  const upd = (vid, next) => onClassVendors(c.id, c.vendors.map((v) => (v.id === vid ? next : v)));
  const rm = (vid) => onClassVendors(c.id, c.vendors.filter((v) => v.id !== vid));
  const add = () => onClassVendors(c.id, [...(c.vendors || []), { id: genId(), name: "", status: "to_contact", preferredDays: [], contact: "", notes: "" }]);
  const promote = (vid) => { const v = c.vendors.find((x) => x.id === vid); onClassVendors(c.id, [v, ...c.vendors.filter((x) => x.id !== vid)]); };
  const fc = firstChoice(c);
  const firstId = (c.vendors || [])[0]?.id;
  const shown = (c.vendors || []).filter((v) => show.has(v.status));
  return (
    <div className={CARD + " p-4"}>
      <div className="flex items-center gap-2">
        <span className={`h-3 w-3 rounded-full ${cs(c.type).dot}`} />
        <span className="font-semibold text-slate-800">{c.name}</span>
        <span className="text-xs text-slate-400">{CAT_LABEL[c.type]} · {gradeText(c)} · {c.day}</span>
        <StatusBadge status={c.status} />
        {fc && <span className="ml-auto text-xs text-slate-500">1st choice: <span className="font-medium text-slate-700">{fc.name}</span></span>}
      </div>
      <div className="mt-3 space-y-2">
        {shown.map((v) => <VendorRow key={v.id} v={v} first={v.id === firstId} onUpdate={(n) => upd(v.id, n)} onRemove={() => rm(v.id)} onPromote={() => promote(v.id)} />)}
        {shown.length === 0 && <p className="text-xs text-slate-400">{(c.vendors || []).length ? "No vendors match the filter." : "No vendors yet."}</p>}
      </div>
      <button onClick={add} className="mt-2 flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"><Plus size={13} /> Add candidate vendor</button>
    </div>
  );
}

/* ---------------- school-year calendar ---------------- */
const CalSwatch = ({ swatch, label }) => (<span className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded border border-slate-300 ${swatch}`} />{label}</span>);
const CalDot = ({ c, label }) => (<span className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${c}`} />{label}</span>);

function CalendarView() {
  const cal = SEASON_DATES.calendar;
  const [showOther, setShowOther] = useState(false);
  const seasonColor = { "Fall 2026": "bg-amber-300 text-amber-900", "Winter 2027": "bg-yellow-100 text-yellow-800", "Spring 2027": "bg-green-200 text-green-900" };
  const mkColor = { principal: "bg-rose-500", facilitron: "bg-sky-500", rosters: "bg-red-600", open: "bg-emerald-500", close: "bg-emerald-600" };
  const typeBadge = { family: "bg-fuchsia-100 text-fuchsia-700", meeting: "bg-slate-100 text-slate-600", coffee: "bg-amber-100 text-amber-700", school: "bg-sky-100 text-sky-700", week: "bg-indigo-100 text-indigo-700" };
  const seasonOf = {}; cal.seasons.forEach((s) => (cal.activity[s] || []).forEach((d) => { seasonOf[d] = s; }));
  const noSchool = new Set(cal.noSchool);
  const mkByDate = {}; cal.markers.forEach((m) => { (mkByDate[m.date] = mkByDate[m.date] || []).push(m); });
  const ptsaByDate = {}; (cal.ptsa || []).forEach((e) => spanDates(e).forEach((d) => { (ptsaByDate[d] = ptsaByDate[d] || []).push(e); }));
  const halfDay = cal.halfDays || {};
  const isHalf = (d) => Object.prototype.hasOwnProperty.call(halfDay, d);
  const makeupSet = new Set(Object.values(cal.makeup || {}).flat());
  const isMakeup = (d) => makeupSet.has(d);
  const dow = (iso) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][parseISO(iso).getDay()];
  const evSeasons = (e) => [...new Set(spanDates(e).map((d) => seasonOf[d]).filter(Boolean))].join(", ");
  const allPtsa = (cal.ptsa || []).slice().sort((a, b) => a.start.localeCompare(b.start));
  const relevantSet = new Set(["family", "week"]);
  const ptsaRelevant = allPtsa.filter((e) => relevantSet.has(e.type));
  const ptsaOther = allPtsa.filter((e) => !relevantSet.has(e.type));
  const ptsaLi = (e, i) => {
    const seasons = evSeasons(e);
    const clash = touches45(e.time) === "yes" && spanDates(e).some((d) => seasonOf[d]);
    return (
      <li key={i} className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border px-3 py-2 text-sm ${clash ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"}`}>
        <span className="font-medium text-slate-800">{e.label}</span>
        <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${typeBadge[e.type] || "bg-slate-100 text-slate-600"}`}>{e.type}</span>
        {clash && <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-700">overlaps 4–5pm</span>}
        <span className="text-slate-500">{e.end ? `${fmtDate(e.start)} – ${fmtDate(e.end)}` : `${dow(e.start)} ${fmtDate(e.start)}`}{e.time ? ` · ${e.time}` : " · time TBD"}</span>
        {seasons && <span className="ml-auto rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500">{seasons}</span>}
      </li>
    );
  };
  const dayClash = (iso) => !!seasonOf[iso] && ((ptsaByDate[iso] || []).some((e) => touches45(e.time) === "yes") || isHalf(iso));
  const clashList = [];
  (cal.ptsa || []).forEach((e) => {
    if (touches45(e.time) !== "yes") return;
    const days = spanDates(e).filter((d) => seasonOf[d]);
    if (days.length) clashList.push({ iso: e.start, tag: "4–5pm PTSA", label: e.label, when: e.end ? `${fmtDate(e.start)} – ${fmtDate(e.end)}` : `${dow(e.start)} ${fmtDate(e.start)}`, time: e.time, season: [...new Set(days.map((d) => seasonOf[d]))].join(", ") });
  });
  Object.keys(halfDay).forEach((d) => { if (seasonOf[d]) clashList.push({ iso: d, tag: "Half day", label: halfDay[d], when: `${dow(d)} ${fmtDate(d)}`, time: "", season: seasonOf[d] }); });
  clashList.sort((a, b) => a.iso.localeCompare(b.iso));
  const noSchoolLabels = cal.noSchoolLabels || {};
  const stats = [
    { n: cal.seasons.reduce((t, s) => t + (cal.activity[s] || []).length, 0), label: "activity days", c: "text-amber-700" },
    { n: (cal.markers || []).length, label: "milestones", c: "text-rose-700" },
    { n: allPtsa.length, label: "PTSA events", c: "text-fuchsia-700" },
    { n: cal.noSchool.length, label: "no-school days", c: "text-slate-600" },
    { n: Object.keys(halfDay).length, label: "half days", c: "text-orange-700" },
    { n: makeupSet.size, label: "makeup days", c: "text-amber-600" },
  ];

  const [fy, fm] = cal.monthsFrom.split("-").map(Number);
  const [ty, tm] = cal.monthsTo.split("-").map(Number);
  const months = []; let y = fy, m = fm;
  while (y < ty || (y === ty && m <= tm)) { months.push([y, m]); m++; if (m > 12) { m = 1; y++; } }
  const pad = (n) => String(n).padStart(2, "0");
  const DOW = ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <div className="space-y-4">
      <div className={CARD + " p-4"}>
        <SectionHead icon={CalendarDays} title="School-year calendar" hint="Three sources combined: enrichment activity days & milestones (hand-colored calendar), no-school & half-days (LWSD), and events (Mann PTSA)." />
        <div className="mb-3 flex flex-wrap gap-2">
          {stats.map((x) => (
            <span key={x.label} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-500"><span className={`font-bold ${x.c}`}>{x.n}</span> {x.label}</span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
          <CalSwatch swatch="bg-amber-300" label="Fall 2026" />
          <CalSwatch swatch="bg-yellow-100" label="Winter 2027" />
          <CalSwatch swatch="bg-green-200" label="Spring 2027" />
          <CalSwatch swatch="bg-slate-200" label="No school" />
          <CalDot c="bg-rose-500" label="Meet w/ Principal" />
          <CalDot c="bg-sky-500" label="Facilitron" />
          <CalDot c="bg-red-600" label="Rosters" />
          <CalDot c="bg-emerald-500" label="Enrollment" />
          <CalDot c="bg-fuchsia-500" label="PTSA event" />
          <CalDot c="bg-orange-500" label="Half day" />
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border-2 border-dashed border-amber-400" />Makeup day (if needed)</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded ring-2 ring-red-400" />Clash (4–5pm event or half day)</span>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {months.map(([Y, M]) => {
          const first = new Date(Y, M - 1, 1).getDay();
          const dim = new Date(Y, M, 0).getDate();
          const cells = []; for (let i = 0; i < first; i++) cells.push(null); for (let d = 1; d <= dim; d++) cells.push(d);
          const title = new Date(Y, M - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
          return (
            <div key={`${Y}-${M}`} className={CARD + " p-3"}>
              <div className="mb-1.5 text-sm font-semibold text-slate-700">{title}</div>
              <div className="grid grid-cols-7 gap-0.5">
                {DOW.map((d, i) => <div key={"h" + i} className="pb-1 text-center font-semibold text-slate-400" style={{ fontSize: 9 }}>{d}</div>)}
                {cells.map((d, i) => {
                  if (d === null) return <div key={i} />;
                  const iso = `${Y}-${pad(M)}-${pad(d)}`;
                  const s = seasonOf[iso];
                  const cls = s ? seasonColor[s] : isMakeup(iso) ? "border-2 border-dashed border-amber-400 text-amber-800" : noSchool.has(iso) ? "bg-slate-200 text-slate-400" : "text-slate-600";
                  const mks = mkByDate[iso] || []; const pts = ptsaByDate[iso] || [];
                  const clash = dayClash(iso);
                  const tipParts = [...mks.map((x) => x.label), ...pts.map((e) => e.label + (e.time ? ` (${e.time})` : ""))];
                  if (isHalf(iso)) tipParts.push(halfDay[iso]);
                  if (isMakeup(iso)) tipParts.push("Makeup day (if a class was cancelled)");
                  if (noSchool.has(iso)) tipParts.unshift(noSchoolLabels[iso] || "No school");
                  const tip = tipParts.join(" • ") || undefined;
                  return (
                    <div key={i} title={tip} className={`flex h-9 flex-col items-center rounded ${cls} ${clash ? "ring-2 ring-red-400" : ""}`}>
                      <span className="mt-1 font-medium leading-none" style={{ fontSize: 11 }}>{d}</span>
                      <span className="mb-1 mt-auto flex gap-0.5">
                        {mks.map((mm, j) => <span key={"m" + j} className={`h-1.5 w-1.5 rounded-full ${mkColor[mm.kind] || "bg-slate-500"}`} />)}
                        {pts.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-fuchsia-500" />}
                        {isHalf(iso) && <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className={CARD + " p-4"}>
        <SectionHead icon={AlertTriangle} title="Potential clashes" hint="PTSA events overlapping the 4–5pm class window, plus half-days (early release) that land on a class day." />
        {clashList.length === 0 ? <p className="text-sm text-slate-400">No clashes found.</p> : (
          <ul className="space-y-1.5">
            {clashList.map((c, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm">
                <span className="rounded bg-white px-1.5 py-0.5 text-xs font-semibold text-red-700">{c.tag}</span>
                <span className="font-medium text-slate-800">{c.label}</span>
                <span className="text-slate-500">{c.when}{c.time ? ` · ${c.time}` : ""}</span>
                <span className="ml-auto rounded bg-white px-1.5 py-0.5 text-xs font-medium text-red-700">{c.season} class day</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={CARD + " p-4"}>
        <SectionHead icon={CalendarDays} title="PTSA events" hint="Family & all-school events that can affect enrichment are shown first. Meetings & coffees are tucked away below." />
        {ptsaRelevant.length === 0 ? <p className="text-sm text-slate-400">No family or all-school PTSA events.</p> : (
          <ul className="space-y-1.5">
            {ptsaRelevant.map((e, i) => ptsaLi(e, i))}
          </ul>
        )}
        {ptsaOther.length > 0 && (
          <>
            <button onClick={() => setShowOther((v) => !v)} className="mt-3 flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              {showOther ? <ChevronDown size={14} /> : <ChevronRight size={14} />} PTSA meetings &amp; coffees ({ptsaOther.length})
            </button>
            {showOther && <ul className="mt-1.5 space-y-1.5">{ptsaOther.map((e, i) => ptsaLi(e, i))}</ul>}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- vendors ---------------- */
function VendorsView({ classes, onClassVendors, onEdit, seasons, potential, onPotential }) {
  const [section, setSection] = useState("class");
  const [show, setShow] = useState(() => new Set(V_ORDER));
  const toggle = (s) => setShow((prev) => { const n = new Set(prev); n.has(s) ? n.delete(s) : n.add(s); return n; });
  const needsSourcing = classes.filter((c) => (c.vendors || []).length === 0);
  const withVendors = classes.filter((c) => (c.vendors || []).length > 0);
  const seg = (id, label, n) => (
    <button key={id} onClick={() => setSection(id)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${section === id ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}>{label}{n != null && <span className={`ml-1.5 text-xs ${section === id ? "text-indigo-200" : "text-slate-400"}`}>{n}</span>}</button>
  );
  return (
    <div className="space-y-4">
      <div className={CARD + " inline-flex gap-1 p-1"}>
        {seg("class", "Vendors by class")}
        {seg("potential", "Potential vendors", potential.length)}
      </div>
      {section === "potential" ? <PotentialVendors seasons={seasons} potential={potential} onChange={onPotential} /> : (<>
      <div className={CARD + " flex flex-wrap items-center gap-2 p-3"}>
        <span className="text-xs font-medium text-slate-500">Show:</span>
        {V_ORDER.map((s) => (
          <button key={s} onClick={() => toggle(s)} className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${show.has(s) ? V_STATUS[s].cls + " border-transparent" : "border-slate-200 text-slate-400"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${show.has(s) ? V_STATUS[s].dot : "bg-slate-300"}`} />{V_STATUS[s].label}
          </button>
        ))}
        <button onClick={() => setShow(new Set(["responded", "agreed"]))} className="ml-auto text-xs font-medium text-indigo-600 hover:text-indigo-700">Responded &amp; agreed only</button>
      </div>
      {needsSourcing.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-800"><AlertTriangle size={15} /> {needsSourcing.length} class{needsSourcing.length > 1 ? "es" : ""} still need a vendor</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {needsSourcing.map((c) => <button key={c.id} onClick={() => onEdit(c)} className="flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-amber-300"><span className={`h-2 w-2 rounded-full ${cs(c.type).dot}`} /> {c.name} <ChevronRight size={12} className="text-slate-300" /></button>)}
          </div>
        </div>
      )}
      {withVendors.map((c) => <VendorClassBlock key={c.id} c={c} onClassVendors={onClassVendors} show={show} />)}
      {needsSourcing.map((c) => <VendorClassBlock key={c.id} c={c} onClassVendors={onClassVendors} show={show} />)}
      {classes.length === 0 && <p className="py-12 text-center text-slate-400">Add classes on the Plan tab, then line up vendors here.</p>}
      </>)}
    </div>
  );
}


/* Potential vendors: candidate list + who is already running Fall 2026 / Winter 2027 classes. */
function seasonVendorUse(seasons, re) {
  const out = [];
  seasons.filter((s) => s.editable && s.kind !== "music" && re.test(s.name || "")).forEach((s) => {
    (s.classes || []).forEach((c) => { const fc = firstChoice(c); if (fc && fc.name) out.push({ vendor: fc.name, cls: c.name, day: c.day }); });
  });
  // Music classes run year-round and belong to every season.
  seasons.filter((s) => s.editable && s.kind === "music").forEach((s) => (s.classes || []).forEach((c) => { const fc = firstChoice(c); if (fc && fc.name) out.push({ vendor: fc.name, cls: c.name, day: c.day, year: true }); }));
  return out;
}
function PVField({ label, k, v, ph, wide, onSet }) {
  return (
    <label className={wide ? "col-span-2 block" : "block"}><span className="text-[11px] font-medium text-slate-500">{label}</span>
      <input className={INPUT + " mt-0.5"} placeholder={ph || ""} value={v[k] || ""} onChange={(e) => onSet(v.id, { [k]: e.target.value })} /></label>
  );
}
function PotentialVendors({ seasons, potential, onChange }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);
  const fall = seasonVendorUse(seasons, /fall\s*2026/i);
  const winter = seasonVendorUse(seasons, /winter\s*2027/i);
  const usesOf = (name, list) => list.filter((u) => sameVendor(u.vendor, name));
  // Vendors already running Fall/Winter classes that are not on the candidate list yet.
  const inUseOnly = [];
  [...fall, ...winter].forEach((u) => {
    if (!potential.some((p) => sameVendor(p.name, u.vendor)) && !inUseOnly.some((n) => sameVendor(n, u.vendor))) inUseOnly.push(u.vendor);
  });
  const upd = (id, patch) => onChange(potential.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  const rm = (id) => { if (window.confirm("Remove this vendor from the candidate list?")) onChange(potential.filter((v) => v.id !== id)); };
  const addNew = (name) => { const v = { id: genId(), name: name || "New vendor", website: "", status: "prospect", source: "Added manually", offering: "", pricing: "", format: "", days: "", contact: "", notes: "" }; onChange([...potential, v]); setOpen(v.id); };
  const ql = q.trim().toLowerCase();
  const rows = potential.filter((v) => (filter === "all" || v.status === filter) && (!ql || [v.name, v.offering, v.notes, v.website].join(" ").toLowerCase().includes(ql)));
  const order = (v) => (usesOf(v.name, winter).length + usesOf(v.name, fall).length ? 0 : v.status === "applied" ? 1 : 2);
  rows.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
  const chip = (u, i, tone) => <span key={i} className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${tone}`}>{u.cls}{u.day ? ` · ${u.day}` : ""}</span>;
  return (
    <div className="space-y-4">
      <div className={CARD + " flex flex-wrap items-center gap-2 p-3"}>
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-2.5 text-slate-400" />
          <input className={INPUT + " pl-9"} placeholder="Search vendors, offerings, notes…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
          <option value="all">All statuses</option>
          {P_ORDER.map((s) => <option key={s} value={s}>{P_STATUS[s].label}</option>)}
        </select>
        <button onClick={() => addNew()} className={BTN}><Plus size={14} /> Add vendor</button>
      </div>
      <p className="px-1 text-xs text-slate-400">Candidate vendors for upcoming seasons. Tags show who is already running a class in Fall 2026 or Winter 2027 (music is year-round). Vendor contact details you enter here are saved to the database, not the code.</p>
      {inUseOnly.length > 0 && (
        <div className={CARD + " p-4"}>
          <p className="text-sm font-semibold text-slate-700">Running Fall 2026 / Winter 2027 classes, not on the candidate list</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {inUseOnly.map((n) => (
              <button key={n} onClick={() => addNew(n)} title="Add to candidate list" className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300">
                {n} <span className="text-slate-400">{[...usesOf(n, fall).map(() => "Fall"), ...usesOf(n, winter).map(() => "Winter")].filter((x, i, a) => a.indexOf(x) === i).join(" + ")}</span> <Plus size={11} className="text-indigo-500" />
              </button>
            ))}
          </div>
        </div>
      )}
      {rows.map((v) => {
        const f = usesOf(v.name, fall), w = usesOf(v.name, winter), isOpen = open === v.id, st = P_STATUS[v.status] || P_STATUS.prospect;
        return (
          <div key={v.id} className={CARD + " p-4"}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800">{v.name}</span>
              {v.website && <a href={v.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-indigo-600 hover:underline"><Globe size={12} /> {v.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>}
              <select value={v.status} onChange={(e) => upd(v.id, { status: e.target.value })} className={`ml-auto rounded-lg px-2 py-1 text-xs font-medium ${st.cls}`}>{P_ORDER.map((s) => <option key={s} value={s}>{P_STATUS[s].label}</option>)}</select>
              <button onClick={() => setOpen(isOpen ? null : v.id)} title="Edit" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"><Pencil size={14} /></button>
              <button onClick={() => rm(v.id)} title="Remove" className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"><Trash2 size={14} /></button>
            </div>
            {(f.length > 0 || w.length > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {f.length > 0 && <><span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Fall 2026</span>{f.map((u, i) => chip(u, "f" + i, "bg-amber-50 text-amber-700"))}</>}
                {w.length > 0 && <><span className="ml-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Winter 2027</span>{w.map((u, i) => chip(u, "w" + i, "bg-sky-50 text-sky-700"))}</>}
              </div>
            )}
            {!isOpen && (v.offering || v.pricing || v.format || v.days || v.notes || v.contact) && (
              <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[110px_1fr]">
                {[["Offering", v.offering], ["Pricing", v.pricing], ["Format", v.format], ["Days", v.days], ["Contact", v.contact], ["Notes", v.notes]].filter(([, t]) => t).map(([l, t]) => (
                  <Fragment key={l}><dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{l}</dt><dd className="text-slate-700">{t}</dd></Fragment>
                ))}
              </dl>
            )}
            {!isOpen && v.source && <p className="mt-2 text-[11px] text-slate-400">{v.source}</p>}
            {isOpen && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <PVField onSet={upd} label="Name" k="name" v={v} /><PVField onSet={upd} label="Website" k="website" v={v} ph="https://" />
                <PVField onSet={upd} label="Offering" k="offering" v={v} wide /><PVField onSet={upd} label="Pricing" k="pricing" v={v} /><PVField onSet={upd} label="Format / class size" k="format" v={v} />
                <PVField onSet={upd} label="Days" k="days" v={v} /><PVField onSet={upd} label="Contact (name, email, phone)" k="contact" v={v} />
                <PVField onSet={upd} label="Notes" k="notes" v={v} wide /><PVField onSet={upd} label="Source" k="source" v={v} wide />
                <div className="col-span-2 text-right"><button onClick={() => setOpen(null)} className={BTN_GHOST}><Check size={14} /> Done</button></div>
              </div>
            )}
          </div>
        );
      })}
      {rows.length === 0 && <p className="py-10 text-center text-slate-400">No vendors match.</p>}
    </div>
  );
}

/* ---------------- season + share ---------------- */

function SeasonView({ classes }) {
  const confirmed = classes.filter((c) => c.status === "confirmed");
  const pending = classes.filter((c) => c.status !== "confirmed");
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16} /> Confirmed for the season ({confirmed.length})</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {confirmed.map((c) => {
            const fc = firstChoice(c);
            return (
              <div key={c.id} className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${cs(c.type).dot}`} /><span className="font-semibold text-slate-800">{c.name}</span><span className="ml-auto text-xs text-slate-500">{c.day} · {fmtTime(c.start)}</span></div>
                <p className="mt-1 pl-4 text-xs text-slate-500">{gradeText(c)} · {c.room || "no room"}{fc ? ` · ${fc.name}` : ""}</p>
              </div>
            );
          })}
          {confirmed.length === 0 && <p className="text-sm text-slate-400">Nothing confirmed yet. Hit the ✓ on a card in the Plan to lock it in.</p>}
        </div>
      </div>
      {pending.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-slate-500">Still in planning ({pending.length})</p>
          <div className="flex flex-wrap gap-2">
            {pending.map((c) => <span key={c.id} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600"><span className={`h-2 w-2 rounded-full ${cs(c.type).dot}`} /> {c.name} <StatusBadge status={c.status} /></span>)}
          </div>
        </div>
      )}
    </div>
  );
}

function ClassTable({ rows, showStatus, historical }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
          <th className="py-2 pr-3 font-medium">Day</th>
          <th className="py-2 pr-3 font-medium">Time</th>
          <th className="py-2 pr-3 font-medium">Class</th>
          <th className="py-2 pr-3 font-medium">Type</th>
          <th className="py-2 pr-3 font-medium">Grades</th>
          <th className="py-2 pr-3 font-medium">Room</th>
          {historical && <th className="py-2 pr-3 font-medium">Instructor</th>}
          <th className="py-2 pr-3 font-medium">Vendor</th>
          {historical && <th className="py-2 pr-3 font-medium">Enrolled</th>}
          {historical && <th className="py-2 pr-3 font-medium">Outcome</th>}
          {historical && <th className="py-2 font-medium">Feedback</th>}
          {showStatus && <th className="py-2 font-medium">Status</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((c) => {
          const fc = firstChoice(c);
          const cancelled = c.outcome === "Cancelled";
          return (
            <tr key={c.id} className="border-b border-slate-50" style={cancelled ? { opacity: 0.6 } : undefined}>
              <td className="py-2 pr-3 font-medium text-slate-700">{c.day}</td>
              <td className="py-2 pr-3 text-slate-500">{fmtTime(c.start)}</td>
              <td className="py-2 pr-3 font-medium text-slate-800">{c.name}</td>
              <td className="py-2 pr-3"><span className="inline-flex items-center gap-1 text-slate-500"><span className={`h-2 w-2 rounded-full ${cs(c.type).dot}`} />{CAT_LABEL[c.type]}</span></td>
              <td className="py-2 pr-3 text-slate-500">{gradeText(c)}</td>
              <td className="py-2 pr-3 text-slate-500">{c.room || "TBD"}</td>
              {historical && <td className="py-2 pr-3 text-slate-500">{c.instructor || "—"}</td>}
              <td className="py-2 pr-3 text-slate-500">{fc ? fc.name : "—"}</td>
              {historical && <td className="py-2 pr-3 text-slate-500">{c.capacity ? `${c.enrolled}/${c.capacity}` : "—"}</td>}
              {historical && <td className="py-2 pr-3"><span className={`rounded px-1.5 py-0.5 text-xs font-medium ${cancelled ? "bg-red-100 text-red-600" : "bg-emerald-100 text-emerald-700"}`}>{c.outcome}</span></td>}
              {historical && <td className="py-2 pr-3 text-slate-500">{c.feedback || "—"}</td>}
              {showStatus && <td className="py-2"><StatusBadge status={c.status} /></td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ShareView({ classes, seasonName }) {
  const [mode, setMode] = useState("proposed");
  const [copied, setCopied] = useState(false);
  const [principal, setPrincipal] = useState("");
  const [sender, setSender] = useState("");
  const [note, setNote] = useState("");
  const [headline, setHeadline] = useState("");
  const [whenTxt, setWhenTxt] = useState("");
  const [whereTxt, setWhereTxt] = useState("");
  const [enroll, setEnroll] = useState("");

  const real = classes.filter((c) => c.status !== "idea");
  const confirmed = classes.filter((c) => c.status === "confirmed");
  const proposed = classes.filter((c) => c.status === "proposed");
  const ordr = (arr) => [...arr].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || (a.start || "").localeCompare(b.start || ""));
  const rows = ordr(real);
  const dayFull = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday" };

  const line = (c) => `- ${c.day} ${fmtTime(c.start)} — ${c.name} — ${c.room || "TBD"}`;
  const emailSubject = `${seasonName} Enrichment — Confirmed & Proposed Classes`;
  const emailBody = () => {
    const cf = ordr(confirmed), pr = ordr(proposed);
    let b = `Hi ${principal || "[Principal name]"},\n\n`;
    b += `Here's where our ${seasonName} enrichment lineup stands right now — day, class, and room for each.\n\n`;
    b += `CONFIRMED (${cf.length})\n${cf.length ? cf.map(line).join("\n") : "None yet."}\n\n`;
    b += `STILL PROPOSED — pending confirmation (${pr.length})\n${pr.length ? pr.map(line).join("\n") : "None."}\n\n`;
    if (note.trim()) b += `${note.trim()}\n\n`;
    b += `Happy to walk through any of these or make adjustments.\n\nThank you,\n${sender || "[Your name]"}`;
    return b;
  };
  const copyText = async (txt) => {
    try { await navigator.clipboard.writeText(txt); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch (_) { window.prompt("Copy the text below:", txt); }
  };
  const tableText = () => {
    if (mode === "principal") {
      return `${seasonName} — Enrichment Classes & Rooms\n\n` + rows.map((c) => `${c.day}  ${fmtTime(c.start)}  ${c.name} — ${c.room || "TBD"}  [${STATUS[c.status].label}]`).join("\n");
    }
    return `${seasonName} — Proposed Enrichment Schedule (for review)\n\n` + rows.map((c) => {
      const fc = firstChoice(c);
      return `${c.day}  ${fmtTime(c.start)}  ${c.name} (${CAT_LABEL[c.type]}, ${gradeText(c)}) — ${c.room || "TBD"}${fc ? ` — ${fc.name}` : ""} [${STATUS[c.status].label}]`;
    }).join("\n");
  };
  const modes = [["proposed", "Proposed schedule"], ["principal", "Principal roster"], ["email", "Principal email"], ["poster", "Parent poster"]];
  const roomLabel = (c) => (c.room && c.room.trim()) ? c.room.trim() : "— No room —";
  const pRooms = uniqRooms(real.map(roomLabel)).sort((a, b) => a.localeCompare(b));
  const pDays = DAYS.filter((d) => real.some((c) => c.day === d));
  const pCols = `150px repeat(${Math.max(pDays.length, 1)}, minmax(0, 1fr))`;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm">
          {modes.map(([m, lbl]) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${mode === m ? "bg-indigo-600 text-white" : "text-slate-600"}`}>{lbl}</button>
          ))}
        </div>
        <div className="ml-auto flex gap-2">
          {mode === "email" ? (
            <>
              <button onClick={() => copyText(emailBody())} className={BTN_GHOST}><Copy size={14} /> {copied ? "Copied!" : "Copy email"}</button>
              <a href={`mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody())}`} className={BTN}><Mail size={14} /> Open in email</a>
            </>
          ) : mode === "poster" ? (
            <button onClick={() => window.print()} className={BTN}><Printer size={14} /> Print / Save PDF</button>
          ) : (
            <>
              <button onClick={() => copyText(tableText())} className={BTN_GHOST}><Copy size={14} /> {copied ? "Copied!" : "Copy as text"}</button>
              <button onClick={() => window.print()} className={BTN_GHOST}><Printer size={14} /> Print</button>
            </>
          )}
        </div>
      </div>

      {(mode === "proposed" || mode === "principal") && (
        <div className={CARD + " p-5"}>
          <h3 className="text-lg font-bold text-slate-900">{seasonName} — {mode === "principal" ? "Enrichment Classes & Rooms" : "Proposed Enrichment Schedule"}</h3>
          <p className="mb-4 text-xs text-slate-400">{mode === "principal" ? "Day, class, and room — confirmed and proposed classes." : "Draft for review — subject to vendor confirmation."}</p>
          {mode === "principal" ? (
            <>
              <div className="mb-2 flex gap-3 text-xs text-slate-500">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Confirmed</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> Proposed</span>
              </div>
              <div className="overflow-x-auto"><div style={{ minWidth: 150 + Math.max(pDays.length, 1) * 140 }}>
                <div className="grid border-b border-slate-200" style={{ gridTemplateColumns: pCols }}>
                  <div className="py-2 pr-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Room</div>
                  {pDays.map((d) => <div key={d} className="border-l border-slate-100 px-2 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{d}</div>)}
                </div>
                {pRooms.map((room) => (
                  <div key={room} className="grid border-b border-slate-50" style={{ gridTemplateColumns: pCols }}>
                    <div className="flex items-center py-2 pr-2 text-sm font-medium text-slate-700">{room}</div>
                    {pDays.map((d) => {
                      const cell = real.filter((c) => roomLabel(c) === room && c.day === d).sort((a, b) => (a.start || "").localeCompare(b.start || ""));
                      return (
                        <div key={d} className="space-y-1 border-l border-slate-50 p-1.5">
                          {cell.length === 0 ? <span className="text-xs text-slate-300">—</span> : cell.map((c) => (
                            <div key={c.id} className="flex items-baseline gap-1 text-xs leading-tight">
                              <span className={`mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full ${c.status === "confirmed" ? "bg-emerald-500" : "bg-amber-500"}`} />
                              <span><span className="font-semibold text-slate-800">{c.name}</span><span className="text-slate-500"> · {fmtTime(c.start)}</span></span>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
                {pRooms.length === 0 && <p className="py-6 text-center text-sm text-slate-400">No classes to show yet.</p>}
              </div></div>
            </>
          ) : (
            <div className="overflow-x-auto"><ClassTable rows={rows} showStatus /></div>
          )}
          {mode !== "principal" && rows.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Nothing to show yet.</p>}
        </div>
      )}

      {mode === "email" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className={CARD + " p-4 print:hidden"}>
            <p className="mb-3 text-sm font-semibold text-slate-700">Details</p>
            <div className="space-y-3">
              <label className="block"><span className="text-xs font-medium text-slate-500">Principal's name</span><input value={principal} onChange={(e) => setPrincipal(e.target.value)} placeholder="e.g. Ms. Rivera" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-medium text-slate-500">Your name (sign-off)</span><input value={sender} onChange={(e) => setSender(e.target.value)} placeholder="e.g. Samatha" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-medium text-slate-500">Optional note</span><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Anything you want to add…" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-emerald-50 px-2 py-1 font-medium text-emerald-700">{confirmed.length} confirmed</span>
              <span className="rounded-lg bg-amber-50 px-2 py-1 font-medium text-amber-700">{proposed.length} proposed</span>
            </div>
          </div>
          <div className={CARD + " p-4"}>
            <p className="mb-2 text-sm font-semibold text-slate-700">Preview</p>
            <p className="mb-2 text-xs text-slate-500"><span className="font-medium">Subject:</span> {emailSubject}</p>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700" style={{ fontFamily: "inherit" }}>{emailBody()}</pre>
          </div>
        </div>
      )}

      {mode === "poster" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className={CARD + " p-4 lg:col-span-1 print:hidden"}>
            <p className="mb-3 text-sm font-semibold text-slate-700">Poster details</p>
            <div className="space-y-3">
              <label className="block"><span className="text-xs font-medium text-slate-500">Headline</span><input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Fall Enrichment Meet & Greet" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-medium text-slate-500">When</span><input value={whenTxt} onChange={(e) => setWhenTxt(e.target.value)} placeholder="Thursday, 5:30–6:30 PM" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-medium text-slate-500">Where</span><input value={whereTxt} onChange={(e) => setWhereTxt(e.target.value)} placeholder="Mann Elementary Gym" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-medium text-slate-500">How to enroll</span><textarea value={enroll} onChange={(e) => setEnroll(e.target.value)} rows={3} placeholder="Sign up at… / Scan the QR code / Questions? Email…" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
            </div>
            <p className="mt-3 text-xs text-slate-400">Shows confirmed classes only. Use Print / Save PDF for a clean copy.</p>
          </div>
          <div className="lg:col-span-2">
            <div className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-slate-200 shadow-sm">
              <div className="bg-indigo-600 px-8 py-8 text-center text-white">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-200">Mann Elementary Enrichment</p>
                <h1 className="mt-1 text-3xl font-extrabold leading-tight">{headline || "Fall Enrichment Meet & Greet"}</h1>
                <p className="mt-2 text-sm text-indigo-100">{seasonName}{whenTxt ? ` · ${whenTxt}` : ""}</p>
                {whereTxt && <p className="text-sm text-indigo-100">{whereTxt}</p>}
              </div>
              <div className="bg-white px-8 py-6">
                <h2 className="mb-3 text-base font-bold text-slate-900">This season's classes</h2>
                {DAYS.map((day) => {
                  const dc = ordr(confirmed).filter((c) => c.day === day);
                  if (!dc.length) return null;
                  return (
                    <div key={day} className="mb-3">
                      <p className="text-sm font-bold text-indigo-600">{dayFull[day]}</p>
                      <ul className="mt-0.5 space-y-0.5">
                        {dc.map((c) => (
                          <li key={c.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                            <span className="font-semibold text-slate-800">{c.name}</span>
                            <span className="text-slate-500">{fmtTime(c.start)} · {gradeText(c)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {confirmed.length === 0 && <p className="text-sm text-slate-400">Class lineup coming soon — come find out more!</p>}
                <div className="mt-5 rounded-2xl bg-indigo-50 px-4 py-3">
                  <p className="text-sm font-bold text-indigo-900">How to enroll</p>
                  <p className="mt-0.5 whitespace-pre-line text-sm text-indigo-800">{enroll || "Come say hello — we'll walk you through sign-up and answer any questions!"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- historical (read-only) ---------------- */

function HistoricalSeason({ season }) {
  const cls = season.classes;
  const completed = cls.filter((c) => c.outcome === "Completed");
  const cancelled = cls.filter((c) => c.outcome === "Cancelled");
  const enrolled = completed.reduce((a, c) => a + (c.enrolled || 0), 0);
  const cap = completed.reduce((a, c) => a + (c.capacity || 0), 0);
  const fill = cap ? Math.round((enrolled / cap) * 100) : 0;
  const ordered = [...cls].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || (a.start || "").localeCompare(b.start || ""));
  const Stat = ({ label, value }) => (
    <div className={CARD + " px-4 py-3"}>
      <div className="text-xl font-bold text-slate-900">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-600">
        {season.yearLong ? <Music size={15} /> : <History size={15} />} {season.yearLong ? "Year-round music program — read only." : "Historical season — read only."}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Classes offered" value={cls.length} />
        <Stat label="Completed" value={completed.length} />
        <Stat label="Cancelled" value={cancelled.length} />
        <Stat label="Seats filled" value={`${fill}%`} />
      </div>
      <div className={CARD + " p-4"}><PlanBoard classes={cls} readOnly /></div>
      <div className={CARD + " p-5"}>
        <h3 className="mb-3 text-sm font-semibold text-slate-700">All classes</h3>
        <div className="overflow-x-auto"><ClassTable rows={ordered} historical /></div>
      </div>
    </div>
  );
}

/* ---------------- main ---------------- */

export default function EnrichmentBoard() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!supabaseEnabled);
  const [data, setData] = useState(supabaseEnabled ? null : loadLocal);
  const [tab, setTab] = useState("plan");
  const [dragId, setDragId] = useState(null);
  const [form, setForm] = useState(null);
  const [email, setEmail] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const saveTimer = useRef(null);
  const dataRef = useRef(data);
  const loadedUid = useRef("__init__");
  useEffect(() => { dataRef.current = data; }, [data]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    supabase.auth.getSession().then(({ data: { session } }) => { setSession(session); setAuthReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Load cloud data only when the signed-in identity actually changes (initial, sign-in,
  // sign-out) — NOT on token refresh, which fires when the tab regains focus and would
  // otherwise discard in-progress edits.
  useEffect(() => {
    if (!supabaseEnabled || !authReady) return;
    const uid = session?.user?.id || "anon";
    if (loadedUid.current === uid) return;
    loadedUid.current = uid;
    let cancelled = false;
    setData(null);
    cloudLoad(!!session).then((d) => { if (!cancelled) setData(d); }).catch(() => { if (!cancelled) setData(combine(newEditableSeasons(), null)); });
    return () => { cancelled = true; };
  }, [authReady, session]);

  // Save (only when signed in), debounced.
  useEffect(() => {
    if (!data) return;
    if (!supabaseEnabled) { persistLocal(data); return; }
    if (session) { clearTimeout(saveTimer.current); saveTimer.current = setTimeout(() => { cloudSave(data).catch(() => {}); }, 700); }
  }, [data]);

  // Flush a save immediately when the tab is hidden, so nothing is lost on tab switch.
  useEffect(() => {
    if (!supabaseEnabled) return;
    const flush = () => { if (document.visibilityState === "hidden" && session && dataRef.current) cloudSave(dataRef.current).catch(() => {}); };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [session]);

  const [newSeasonName, setNewSeasonName] = useState(null); // null = panel closed

  const sendLink = async () => {
    if (!email.trim()) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) alert(error.message); else setLinkSent(true);
  };
  const signOut = async () => { await supabase.auth.signOut(); setLinkSent(false); setEmail(""); };

  if (supabaseEnabled && !authReady) return <div className="flex h-64 items-center justify-center text-slate-400">Connecting…</div>;
  if (!data) return <div className="flex h-64 items-center justify-center text-slate-400">Syncing…</div>;

  const editableSeasons = data.seasons.filter((s) => s.editable);
  const firstEditable = editableSeasons[0];
  const season = data.seasons.find((s) => s.id === data.activeSeasonId) || firstEditable || data.seasons[data.seasons.length - 1];
  const isCurrent = season.editable;
  const canEdit = isCurrent && (!supabaseEnabled || !!session);

  // Music is a single source of truth (the music-planning season). It shows on its own
  // page AND merges into the enrichment board's Music row, so cards stay in sync.
  const musicSeason = data.seasons.find((s) => s.editable && s.kind === "music");
  const musicIds = new Set((musicSeason?.classes || []).map((c) => c.id));
  const mergeMusic = isCurrent && season.kind !== "music" && musicSeason;
  const classes = mergeMusic ? [...season.classes, ...musicSeason.classes] : season.classes;
  const ownerId = (id) => (musicSeason && musicIds.has(id) ? musicSeason.id : season.id);

  const conflicts = roomConflicts(classes);
  const conflictIds = new Set();
  conflicts.forEach(([a, b]) => { conflictIds.add(a.id); conflictIds.add(b.id); });

  const updateSeason = (sid, updater) => setData((d) => ({ ...d, seasons: d.seasons.map((s) => (s.id === sid ? { ...s, classes: updater(s.classes) } : s)) }));
  const upsert = (c) => {
    if (c.id) updateSeason(ownerId(c.id), (list) => list.map((x) => (x.id === c.id ? c : x)));
    else { const sid = c.type === "Music" && musicSeason ? musicSeason.id : season.id; updateSeason(sid, (list) => [...list, { ...c, id: genId() }]); }
    setForm(null);
  };
  const remove = (id) => { if (window.confirm("Delete this class?")) updateSeason(ownerId(id), (list) => list.filter((x) => x.id !== id)); };
  const toggleConfirm = (id) => updateSeason(ownerId(id), (list) => list.map((c) => (c.id === id ? { ...c, status: c.status === "confirmed" ? "proposed" : "confirmed" } : c)));
  const setClassVendors = (id, vendors) => updateSeason(ownerId(id), (list) => list.map((c) => (c.id === id ? { ...c, vendors } : c)));
  const setSeasonRooms = (rooms) => setData((d) => ({ ...d, seasons: d.seasons.map((s) => (s.editable ? { ...s, rooms } : s)) }));
  const setRelevantRooms = (relevantRooms) => setData((d) => ({ ...d, seasons: d.seasons.map((s) => (s.id === season.id ? { ...s, relevantRooms } : s)) }));
  const renameRoom = (oldName, newName) => {
    const nn = newName.trim(); if (!nn) return;
    setData((d) => ({ ...d, seasons: d.seasons.map((s) => {
      if (!s.editable) return s;
      const rooms = uniq((s.rooms || []).map((r) => (r === oldName ? nn : r)));
      const cls = (s.classes || []).map((c) => (sameRoom(c.room, oldName) ? { ...c, room: nn } : c));
      return { ...s, rooms, classes: cls };
    }) }));
  };
  const setPhase = (sid, phase) => setData((d) => ({ ...d, seasons: d.seasons.map((s) => (s.id === sid ? { ...s, phase } : s)) }));
  const createSeason = () => {
    const name = (newSeasonName || "").trim();
    if (!name) return;
    if (data.seasons.some((s) => s.name.trim().toLowerCase() === name.toLowerCase())) { alert(`A season named "${name}" already exists.`); return; }
    const base = season.kind !== "music" ? season : editableSeasons.find((s) => s.kind !== "music");
    const ns = makeSeason(name, base);
    setData((d) => ({ ...d, seasons: [...d.seasons, ns], activeSeasonId: ns.id }));
    setNewSeasonName(null); setTab("plan");
  };
  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), editableSeasons: editableOf(data), activeSeasonId: data.activeSeasonId, potentialVendors: data.potentialVendors }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `enrichment-board-backup-${new Date().toLocaleDateString("en-CA")}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const dropCell = (day, type) => {
    if (!dragId) { setDragId(null); return; }
    if (musicIds.has(dragId)) updateSeason(musicSeason.id, (list) => list.map((c) => (c.id === dragId ? { ...c, day } : c)));  // music stays Music
    else if (type !== "Music") updateSeason(season.id, (list) => list.map((c) => (c.id === dragId ? { ...c, day, type } : c)));
    setDragId(null);
  };
  const blank = (day, type) => ({ name: "", type: type || "Art", gradeFrom: 0, gradeTo: 5, day: day || "Mon", start: "16:00", end: "17:00", room: "", status: "proposed", vendors: [] });
  const addToCell = (day, type) => setForm(blank(day, type));

  const needVendor = canEdit ? classes.filter((c) => (c.vendors || []).length === 0).length : 0;
  const roomsForForm = uniqRooms([...(season.rooms || []), ...(mergeMusic ? (musicSeason.rooms || []) : [])]);
  const seasonDates = isCurrent ? datesForSeason(season) : null;
  const todayStr = new Date().toLocaleDateString("en-CA");
  const nextMilestone = seasonDates ? (seasonDates.milestones || []).find((m) => m.date >= todayStr) : null;

  const TabBtn = ({ id, icon: Icon, label, badge }) => (
    <button onClick={() => setTab(id)} className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${tab === id ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}>
      <Icon size={15} /> {label}
      {badge > 0 && <span className={`rounded-full px-1.5 text-xs ${tab === id ? "bg-indigo-500 text-white" : "bg-amber-100 text-amber-700"}`}>{badge}</span>}
    </button>
  );

  const signInBar = (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3">
      <Lock size={16} className="shrink-0 text-indigo-600" />
      <span className="text-sm text-indigo-900">You're viewing this season read-only. Sign in to plan and edit.</span>
      <div className="ml-auto flex items-center gap-2">
        {linkSent ? <span className="text-sm text-emerald-700">Check your email for the link.</span> : (
          <>
            <input className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:outline-none" type="email" placeholder="you@school.org" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendLink()} />
            <button onClick={sendLink} disabled={busy} className={BTN + " py-1.5"}>{busy ? "Sending…" : "Sign in"}</button>
          </>
        )}
      </div>
    </div>
  );

  const subtitle = isCurrent
    ? (season.kind === "music" ? "Planning the year-round music program" : phaseOf(season) === "active" ? "Running enrichment season" : "Planning the upcoming enrichment season")
    : "Mann Elementary · read-only record";

  return (
    <div className="min-h-screen text-slate-800" style={{ background: "linear-gradient(180deg,#F7F8FC 0%,#EEF1F8 100%)" }}>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-600 text-white shadow-sm"><LayoutGrid size={20} /></span>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">Enrichment Planning Board</h1>
              <p className="flex items-center gap-1.5 text-sm text-slate-500">
                {subtitle}
                {supabaseEnabled && session && isCurrent && <span className="flex items-center gap-1 text-emerald-600"><Cloud size={13} /> synced</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select value={data.activeSeasonId} onChange={(e) => { setData((d) => ({ ...d, activeSeasonId: e.target.value })); setTab("plan"); }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm focus:border-indigo-400 focus:outline-none">
              {data.seasons.some((s) => s.editable && phaseOf(s) === "active") && (
                <optgroup label="Active">
                  {data.seasons.filter((s) => s.editable && phaseOf(s) === "active").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </optgroup>
              )}
              <optgroup label="Planning">
                {data.seasons.filter((s) => s.editable && phaseOf(s) === "planning").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </optgroup>
              <optgroup label="History">
                {data.seasons.filter((s) => !s.editable).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </optgroup>
            </select>
            {supabaseEnabled && (session
              ? <button onClick={signOut} title={session.user?.email} className={BTN_GHOST}><LogOut size={15} /> Sign out</button>
              : <button onClick={() => firstEditable && setData((d) => ({ ...d, activeSeasonId: firstEditable.id }))} className={BTN}><Lock size={15} /> Staff sign-in</button>)}
          </div>
        </header>

        {canEdit && (
          <div className="-mt-3 mb-5 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${phaseOf(season) === "active" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{season.name}: {phaseOf(season) === "active" ? "Active" : "Planning"}</span>
            <button onClick={() => setPhase(season.id, phaseOf(season) === "active" ? "planning" : "active")} className={BTN_GHOST}>
              {phaseOf(season) === "active" ? "Move to Planning" : "Move to Active"}
            </button>
            {newSeasonName === null
              ? <button onClick={() => setNewSeasonName("Winter 2027")} className={BTN_GHOST}><Plus size={14} /> New season</button>
              : (
                <span className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-2 py-1">
                  <input className={INPUT} style={{ width: 170 }} value={newSeasonName} onChange={(e) => setNewSeasonName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createSeason()} placeholder="e.g. Winter 2027" />
                  <button onClick={createSeason} disabled={!newSeasonName.trim()} className={BTN + " py-1"}><Check size={14} /> Create</button>
                  <button onClick={() => setNewSeasonName(null)} className={BTN_GHOST + " py-1"}><X size={14} /></button>
                  <span className="text-xs text-slate-500">Starts empty; other seasons are untouched.</span>
                </span>
              )}
            <button onClick={downloadBackup} title="Download a JSON copy of all editable seasons" className={BTN_GHOST + " ml-auto"}><Download size={14} /> Backup</button>
          </div>
        )}

        {!isCurrent ? (
          <HistoricalSeason season={season} />
        ) : canEdit ? (
          <>
            <div className="mb-5 inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <TabBtn id="plan" icon={LayoutGrid} label="Plan" badge={conflicts.length} />
              <TabBtn id="calendar" icon={CalendarDays} label="Calendar" />
              <TabBtn id="dates" icon={Flag} label="Dates" />
              <TabBtn id="rooms" icon={DoorOpen} label="Rooms" badge={conflicts.length} />
              <TabBtn id="insights" icon={Scale} label="Insights" />
              <TabBtn id="vendors" icon={Store} label="Vendors" badge={needVendor} />
              <TabBtn id="chaperones" icon={Users} label="Chaperones" />
              <TabBtn id="feedback" icon={MessageSquare} label="Feedback" />
              <TabBtn id="season" icon={CheckCircle2} label="Season" />
              <TabBtn id="share" icon={Share2} label="Share" />
            </div>
            {tab === "plan" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {conflicts.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700"><AlertTriangle size={15} /> {conflicts.length} room conflict{conflicts.length > 1 ? "s" : ""} — see the Rooms tab</span>
                    )}
                    {nextMilestone && (
                      <button onClick={() => setTab("dates")} className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700">
                        <CalendarDays size={15} /> Next: {nextMilestone.label} · {fmtDate(nextMilestone.date)} ({relText(nextMilestone.date)})
                      </button>
                    )}
                  </div>
                  <button onClick={() => setForm(blank())} className={BTN}><Plus size={15} /> Add class</button>
                </div>
                <div className={CARD + " p-4"}>
                  {classes.length === 0 && <p className="mb-2 text-center text-sm text-slate-400">Empty season — add classes into the day / activity cells below to start planning.</p>}
                  <PlanBoard classes={classes} conflictIds={conflictIds} setDragId={setDragId} onDropCell={dropCell} onAdd={addToCell} onEdit={setForm} onDelete={remove} onToggleConfirm={toggleConfirm} />
                  {mergeMusic && <p className="mt-2 text-xs text-slate-400">The Music row is shared with the Music 2026–27 season — edits sync to both.</p>}
                </div>
              </div>
            )}
            {tab === "calendar" && <CalendarView />}
            {tab === "dates" && <DatesView season={season} />}
            {tab === "rooms" && <RoomsView classes={classes} rooms={season.rooms || []} relevantRooms={season.relevantRooms || []} onRooms={setSeasonRooms} onRename={renameRoom} onRelevant={setRelevantRooms} seasonName={season.name} canEdit />}
            {tab === "insights" && <CoveragePanel classes={classes} />}
            {tab === "vendors" && <VendorsView classes={classes} onClassVendors={setClassVendors} onEdit={setForm} seasons={data.seasons} potential={data.potentialVendors || []} onPotential={(list) => setData((d) => ({ ...d, potentialVendors: list }))} />}
            {tab === "chaperones" && <ChaperonesView classes={classes} seasonName={season.name} />}
            {tab === "feedback" && <FeedbackView />}
            {tab === "season" && <SeasonView classes={classes} />}
            {tab === "share" && <ShareView classes={classes} seasonName={season.name} />}
          </>
        ) : (
          <>
            <div className="mb-4">{signInBar}</div>
            <div className="mb-5 inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <TabBtn id="plan" icon={LayoutGrid} label="Plan" />
              <TabBtn id="calendar" icon={CalendarDays} label="Calendar" />
              <TabBtn id="dates" icon={Flag} label="Dates" />
              <TabBtn id="rooms" icon={DoorOpen} label="Rooms" />
              <TabBtn id="insights" icon={Scale} label="Insights" />
              <TabBtn id="chaperones" icon={Users} label="Chaperones" />
              <TabBtn id="season" icon={CheckCircle2} label="Season" />
            </div>
            {tab === "vendors" || tab === "feedback" || tab === "share" ? <p className="text-sm text-slate-400">Sign in to view this.</p> : null}
            {tab === "plan" && (
              <div className={CARD + " p-4"}>
                {classes.length === 0 && <p className="mb-2 text-center text-sm text-slate-400">This season doesn't have any classes yet.</p>}
                <PlanBoard classes={classes} readOnly showStatus />
              </div>
            )}
            {tab === "calendar" && <CalendarView />}
            {tab === "dates" && <DatesView season={season} />}
            {tab === "rooms" && <RoomsView classes={classes} rooms={season.rooms || []} relevantRooms={season.relevantRooms || []} onRooms={() => {}} onRename={() => {}} onRelevant={() => {}} seasonName={season.name} canEdit={false} />}
            {tab === "insights" && <CoveragePanel classes={classes} />}
            {tab === "chaperones" && <ChaperonesGate classes={classes} seasonName={season.name} />}
            {tab === "season" && <SeasonView classes={classes} />}
          </>
        )}
      </div>

      {form && <ClassForm initial={form} onSave={upsert} onClose={() => setForm(null)} rooms={roomsForForm.length ? roomsForForm : KNOWN_ROOMS} />}
    </div>
  );
}
