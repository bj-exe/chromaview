(() => {
"use strict";

/* ======================================================================
   Helpers
   ====================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const rand = (a, b) => a + Math.random() * (b - a);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = (n, c = "") => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const copyIc = () => `<span class="copyic">${ic("copy", "i-copy")}${ic("check", "i-check")}</span>`;

/* ======================================================================
   Color math  (no external libraries – works fully offline)
   ====================================================================== */
const toHex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("").toUpperCase();

function hexToRgb(h) {
  h = h.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function chromaRgb(h, c, x, m) {
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
function rgbToHsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s: mx ? d / mx : 0, v: mx };
}
function hsvToRgb({ h, s, v }) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  return chromaRgb(((h % 360) + 360) % 360, c, x, v - c);
}
function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s, l };
}
function hslToRgb({ h, s, l }) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  return chromaRgb(((h % 360) + 360) % 360, c, x, l - c / 2);
}
const hslToHex = (h, s, l) => { const { r, g, b } = hslToRgb({ h, s, l }); return toHex(r, g, b); };

/** Accepts #abc, #aabbcc, rgb(1,2,3), "1, 2, 3", hsl(260, 48%, 35%). Returns "#RRGGBB" or null. */
function parseColor(input) {
  const s = String(input ?? "").trim().toLowerCase();
  if (!s) return null;
  let m;
  if ((m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/))) { const { r, g, b } = hexToRgb(m[1]); return toHex(r, g, b); }
  if ((m = s.match(/^(?:rgb\(\s*)?(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)?$/))) {
    const [r, g, b] = [m[1], m[2], m[3]].map(Number);
    if (r > 255 || g > 255 || b > 255) return null;
    return toHex(r, g, b);
  }
  if ((m = s.match(/^hsl\(\s*(\d{1,3})(?:deg)?\s*[,\s]\s*(\d{1,3})%?\s*[,\s]\s*(\d{1,3})%?\s*\)$/))) {
    const [h, sat, l] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (h > 360 || sat > 100 || l > 100) return null;
    return hslToHex(h, sat / 100, l / 100);
  }
  return null;
}

/* WCAG contrast – same formula as the original app */
function luminance(r, g, b) {
  const a = [r, g, b].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}
function contrastRatio(h1, h2) {
  const a = hexToRgb(h1), b = hexToRgb(h2);
  const l1 = luminance(a.r, a.g, a.b), l2 = luminance(b.r, b.g, b.b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
const pickText = (hex) => (contrastRatio(hex, "#FFFFFF") >= contrastRatio(hex, "#16131A") ? "#FFFFFF" : "#16131A");

/* Color-vision approximation – same matrices as the original app */
function simulate(hex, type) {
  const { r, g, b } = hexToRgb(hex);
  let o;
  if (type === "protanopia") o = [0.567 * r + 0.433 * g, 0.558 * r + 0.442 * g, 0.242 * g + 0.758 * b];
  else if (type === "deuteranopia") o = [0.625 * r + 0.375 * g, 0.7 * r + 0.3 * g, 0.3 * g + 0.7 * b];
  else if (type === "tritanopia") o = [0.95 * r + 0.05 * g, 0.433 * g + 0.567 * b, 0.475 * g + 0.525 * b];
  else if (type === "achromatopsia") { const y = 0.299 * r + 0.587 * g + 0.114 * b; o = [y, y, y]; }
  else o = [r, g, b];
  return toHex(...o);
}

/* Color names from the bundled Short Names list. */
const shortColorNames = window.chromaViewShortColorNames ?? [];
const colorNameCache = new Map(shortColorNames);
let colorNameSamples;

// Public-domain linear sRGB to Oklab matrices from https://bottosson.github.io/posts/oklab/
function hexToOklab(hex) {
  const { r, g, b } = hexToRgb(hex);
  const [red, green, blue] = [r, g, b].map(channel => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}
function colorName(input) {
  const hex = parseColor(input);
  if (!hex || !shortColorNames.length) return hex ?? String(input);
  if (colorNameCache.has(hex)) return colorNameCache.get(hex);
  colorNameSamples ??= shortColorNames.map(([sample, name]) => ({ name, lab: hexToOklab(sample) }));
  const [lightness, a, b] = hexToOklab(hex);
  let closest = null, minDistance = Infinity;
  for (const { name, lab: [sampleL, sampleA, sampleB] } of colorNameSamples) {
    const distance = (lightness - sampleL) ** 2 + (a - sampleA) ** 2 + (b - sampleB) ** 2;
    if (distance < minDistance) { closest = name; minDistance = distance; }
  }
  colorNameCache.set(hex, closest);
  return closest;
}

/** Proper casing: "dusky violet palette" -> "Dusky Violet Palette" (keeps caps you typed, e.g. "UI Kit") */
const titleCase = (t) => String(t).replace(/(^|[\s\-–(])([a-z])/g, (m, p, c) => p + c.toUpperCase());
function uniqueNames(colors) {
  const seen = new Map();
  return colors.map((c) => {
    const n = colorName(c);
    const count = (seen.get(n) ?? 0) + 1;
    seen.set(n, count);
    return count === 1 ? n : `${n} ${["", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][count - 1] || count}`;
  });
}

/* ======================================================================
   State (persisted in localStorage – no server, no data usage)
   ====================================================================== */
const KEY = "chromaview.v2";
const MAX_HISTORY = 10;
const defaults = () => ({
  base: "#4B2E83", count: 5, harmony: "auto", palette: null, history: [], hIndex: -1, saved: [],
  theme: "system", hintDismissed: false, checkColors: null, build: [],
});
let S = defaults();

function validColors(a, min = 1) {
  return Array.isArray(a) && a.length >= min && a.length <= 10 && a.every((c) => typeof c === "string" && parseColor(c));
}
function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw), d = defaults();
      S = { ...d, ...o };
      if (!parseColor(S.base)) S.base = d.base;
      S.base = parseColor(S.base);
      S.count = clamp(parseInt(S.count, 10) || 5, 2, 10);
      if (!harmonies.has(S.harmony)) S.harmony = d.harmony;
      if (!(S.palette && validColors(S.palette.colors, 1) && Array.isArray(S.palette.locks))) { S.palette = null; S.history = []; S.hIndex = -1; }
      if (!Array.isArray(S.history)) { S.history = []; S.hIndex = -1; }
      S.history = S.history.filter((h) => validColors(h.colors, 1));
      S.hIndex = clamp(S.hIndex, S.palette ? 0 : -1, S.history.length - 1);
      S.saved = (Array.isArray(S.saved) ? S.saved : []).filter((e) => e && validColors(e.colors, 1)).map((e) => ({ ...e, name: titleCase(e.name || "Untitled Palette") }));
      if (S.palette && S.palette.name) S.palette.name = titleCase(S.palette.name);
      if (S.checkColors && !validColors(S.checkColors, 1)) S.checkColors = null;
      S.build = validColors(S.build, 1) ? S.build.map(parseColor) : [];
      if (!["light", "dark", "system"].includes(S.theme)) S.theme = "system";
      return;
    }
    // migrate palettes saved by the first version of ChromaView
    const old = JSON.parse(localStorage.getItem("savedPalettes") || "null");
    if (Array.isArray(old)) {
      S.saved = old.map((p, i) => {
        const e = Array.isArray(p) ? { name: `Palette ${i + 1}`, colors: p } : p;
        const colors = (e.colors || []).map(parseColor).filter(Boolean);
        return colors.length ? { id: "m" + i, name: titleCase(String(e.name || `Palette ${i + 1}`).slice(0, 40)), colors, created: Date.now() } : null;
      }).filter(Boolean);
    }
  } catch { /* storage blocked – app still works for this session */ }
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ignore */ } }

/* ======================================================================
   Toasts, clipboard
   ====================================================================== */
function toast(msg, { action, onAction, ms = 2400 } = {}) {
  const box = $("#toasts");
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span>${esc(msg)}</span>`;
  if (action) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = action;
    b.addEventListener("click", () => { el.remove(); onAction && onAction(); });
    el.appendChild(b);
    ms = Math.max(ms, 6000);
  }
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), ms);
}
async function copyText(t, visibleField) {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    const input = visibleField ?? document.createElement("textarea");
    if (!visibleField) {
      input.value = t; input.readOnly = true;
      input.style.cssText = "position:fixed;opacity:0;top:0";
      document.body.appendChild(input);
    }
    try {
      if (input.value !== t) return false;
      input.select();
      return document.execCommand("copy");
    } catch { return false; }
    finally { if (!visibleField) input.remove(); }
  }
}
async function doCopy(text, el, label) {
  const ok = await copyText(text);
  toast(ok ? `Copied ${label || text}` : "Couldn't copy – select the text and copy it manually");
  if (ok && el) { el.classList.add("copied"); setTimeout(() => el.classList.remove("copied"), 1500); }
}

/* ======================================================================
   Router + chrome (nav, flow bar, current-palette strip)
   ====================================================================== */
const TABS = [
  { id: "home", label: "Home", icon: "home", title: "ChromaView – Color Palette Studio" },
  { id: "pick", label: "Pick", icon: "pick", title: "Pick a Color · ChromaView" },
  { id: "palette", label: "Palette", icon: "palette", title: "Your Palette · ChromaView" },
  { id: "saved", label: "Saved", icon: "bookmark", title: "Saved Palettes · ChromaView" },
  { id: "check", label: "Check", icon: "contrast", title: "Contrast Check · ChromaView" },
];
const viewTitles = new Map([
  ...TABS.map(tab => [tab.id, tab.title]),
  ["share", "Shared Palette · ChromaView"],
  ["compare", "Color Comparisons · ChromaView"],
]);
let view = "home";
let routedHash;
const appLoading = $("#appLoading");
let loadingTimer;

function showLoading() {
  appLoading.classList.add("active");
  clearTimeout(loadingTimer);
  loadingTimer = setTimeout(() => appLoading.classList.remove("active"), 360);
}

const welcomeDialog = $("#welcomeDlg");
const welcomeIntro = $("#welcomeIntro");
const welcomeTutorial = $("#welcomeTutorial");
const welcomeKey = "chromaview.welcome";

function rememberWelcome() {
  try { localStorage.setItem(welcomeKey, "1"); } catch { /* storage may be blocked */ }
  try { sessionStorage.setItem(welcomeKey, "1"); } catch { /* storage may be blocked */ }
}

function hasDismissedWelcome() {
  try { if (localStorage.getItem(welcomeKey) === "1") return true; } catch { /* try session storage */ }
  try {
    if (sessionStorage.getItem(welcomeKey) === "1") {
      rememberWelcome();
      return true;
    }
  } catch { /* storage may be blocked */ }
  return false;
}

function offerTutorial() {
  welcomeIntro.hidden = true;
  welcomeTutorial.hidden = false;
  welcomeDialog.setAttribute("aria-labelledby", "welcomeTutorialTitle");
  welcomeDialog.setAttribute("aria-describedby", "welcomeTutorialText");
  welcomeDialog.scrollTop = 0;
  welcomeTutorial.focus({ preventScroll: true });
}

function showWelcome() {
  const refreshed = performance.getEntriesByType("navigation")[0]?.type === "reload";
  const greeted = hasDismissedWelcome();
  const homeEntry = !location.hash || location.hash === "#/home";
  if (refreshed || !homeEntry) { showLoading(); return; }
  if (!greeted) { welcomeDialog.showModal(); return; }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  welcomeIntro.hidden = true;
  welcomeDialog.removeAttribute("aria-labelledby");
  welcomeDialog.setAttribute("aria-label", "Opening ChromaView");
  welcomeDialog.showModal();
  const animations = $(".welcome-shutter", welcomeDialog).getAnimations();
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (welcomeDialog.open) welcomeDialog.close();
  });
}

$("#welcomeStart").addEventListener("click", offerTutorial);
welcomeDialog.addEventListener("click", e => {
  if (!welcomeIntro.hidden && !e.target.closest("button")) offerTutorial();
});
$("#welcomeBegin").addEventListener("click", startGuidedTour);
$("#welcomeSkip").addEventListener("click", () => { rememberWelcome(); welcomeDialog.close(); });
$("#replayTutorial").addEventListener("click", startGuidedTour);
welcomeDialog.addEventListener("cancel", rememberWelcome);

const guidedTour = $("#guidedTour");
const guidedCoach = $("#guidedCoach");
const guidedSkip = $("#guidedSkip");
const guidedSteps = [
  { action: "pick", view: "pick", selector: "#wheel", title: "Pick a starting color", text: "Tap or drag on the wheel to pick a color. Use the arrow keys if you’re on a keyboard." },
  { action: "harmony", view: "pick", selector: "#pickHarmony", title: "Try a color harmony", text: "Switch to a different harmony, such as Complementary, to change how the palette colors relate." },
  { action: "generate", view: "pick", selector: "#pickGenerate", title: "Make your palette", text: "Select Generate palette to build a new palette around your chosen color." },
  { action: "lock", view: "palette", selector: "#stripes .stripe:nth-child(2) .lock", title: "Keep a swatch", text: "Lock the highlighted swatch so its color stays when you generate again." },
  { action: "preview", view: "palette", selector: "#paintingBtn", title: "See your colors in use", text: "Open Painting preview to finish the tutorial and try your colors on a landscape or reference image." },
];
let guidedIndex = -1;
let guidedTarget = null;
let guidedDescription = null;

function startGuidedTour() {
  if (welcomeDialog.open) welcomeDialog.close();
  guidedIndex = 0;
  document.documentElement.classList.add("guided-active");
  go("pick");
}

function clearGuidedTarget() {
  if (guidedTarget) {
    guidedTarget.classList.remove("guided-target");
    if (guidedDescription === null) guidedTarget.removeAttribute("aria-describedby");
    else guidedTarget.setAttribute("aria-describedby", guidedDescription);
  }
  guidedTarget = null;
}

function endGuidedTour(restoreFocus = false) {
  const target = guidedTarget;
  clearGuidedTarget();
  guidedIndex = -1;
  guidedTour.hidden = true;
  document.documentElement.classList.remove("guided-active");
  if (restoreFocus) target?.focus({ preventScroll: true });
}

function skipGuidedTour() {
  rememberWelcome();
  endGuidedTour(true);
}

function positionGuidedTour() {
  if (guidedTour.hidden || !guidedTarget) return;
  const box = guidedTarget.getBoundingClientRect();
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  const padding = 7, edge = 12, gap = 12;
  const left = clamp(box.left - padding, 0, width), right = clamp(box.right + padding, 0, width);
  const top = clamp(box.top - padding, 0, height), bottom = clamp(box.bottom + padding, 0, height);
  guidedTour.style.setProperty("--guided-left", `${left}px`);
  guidedTour.style.setProperty("--guided-top", `${top}px`);
  guidedTour.style.setProperty("--guided-right", `${right}px`);
  guidedTour.style.setProperty("--guided-bottom", `${bottom}px`);

  guidedCoach.style.maxHeight = "";
  const cardWidth = guidedCoach.offsetWidth, cardHeight = guidedCoach.offsetHeight;
  const above = top - gap - edge, below = height - bottom - gap - edge;
  const west = left - gap - edge, east = width - right - gap - edge;
  let x = clamp((left + right - cardWidth) / 2, edge, Math.max(edge, width - cardWidth - edge));
  let y;
  if (cardHeight > Math.max(above, below) && cardWidth <= Math.max(west, east)) {
    x = east >= cardWidth ? right + gap : left - gap - cardWidth;
    y = clamp((top + bottom - cardHeight) / 2, edge, Math.max(edge, height - cardHeight - edge));
    guidedCoach.style.maxHeight = `${Math.max(0, height - 2 * edge)}px`;
  } else {
    const placeBelow = below >= cardHeight || below >= above;
    const available = Math.max(48, placeBelow ? below : above);
    y = placeBelow ? bottom + gap : Math.max(edge, top - gap - Math.min(cardHeight, available));
    guidedCoach.style.maxHeight = `${available}px`;
  }
  guidedCoach.style.left = `${x}px`;
  guidedCoach.style.top = `${y}px`;
}

function renderGuidedTour() {
  const step = guidedSteps[guidedIndex];
  clearGuidedTarget();
  guidedTarget = $(step.selector);
  if (!guidedTarget) { endGuidedTour(); return; }
  guidedTarget.classList.add("guided-target");
  guidedDescription = guidedTarget.getAttribute("aria-describedby");
  guidedTarget.setAttribute("aria-describedby", [guidedDescription, "guidedTitle", "guidedText"].filter(Boolean).join(" "));
  $("#guidedStep").textContent = `Step ${guidedIndex + 1} of ${guidedSteps.length}`;
  $("#guidedTitle").textContent = step.title;
  $("#guidedText").textContent = step.text;
  guidedTour.hidden = false;
  guidedCoach.scrollTop = 0;
  guidedTarget.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
  guidedTarget.focus({ preventScroll: true });
  positionGuidedTour();
}

function advanceGuidedTour(action) {
  if (guidedSteps[guidedIndex]?.action !== action) return false;
  guidedIndex++;
  const next = guidedSteps[guidedIndex];
  if (!next) { rememberWelcome(); endGuidedTour(); return true; }
  if (next.view === view) renderGuidedTour();
  else { clearGuidedTarget(); guidedTour.hidden = true; }
  return false;
}

guidedSkip.addEventListener("click", skipGuidedTour);
$(".guided-mask").addEventListener("wheel", e => e.preventDefault(), { passive: false });
window.addEventListener("scroll", positionGuidedTour, { passive: true });
window.addEventListener("resize", positionGuidedTour);
document.fonts?.ready.then(positionGuidedTour);
document.addEventListener("focusin", e => {
  if (!guidedTour.hidden && e.target !== guidedTarget && !guidedCoach.contains(e.target)) guidedTarget.focus({ preventScroll: true });
});
document.addEventListener("click", e => {
  if (!guidedTour.hidden && !guidedTarget.contains(e.target) && !guidedCoach.contains(e.target)) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);
document.addEventListener("keydown", e => {
  if (guidedTour.hidden) return;
  if (e.key === "Escape" || e.key === "Tab") {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") skipGuidedTour();
    else if (document.activeElement === guidedTarget) guidedSkip.focus();
    else guidedTarget.focus({ preventScroll: true });
  }
}, true);

function buildNav() {
  $("#nav").innerHTML = TABS.map((t) => `<a href="#/${t.id}" data-tab="${t.id}">${t.label}</a>`).join("") + '<span class="ind" id="navInd" aria-hidden="true"></span>';
  $("#tabbar").innerHTML = TABS.map((t) => `<a href="#/${t.id}" data-tab="${t.id}">${ic(t.icon)}<span>${t.label}</span></a>`).join("");
}
function route() {
  if (routedHash !== undefined && routedHash !== location.hash) {
    if (welcomeDialog.open) welcomeDialog.close();
    showLoading();
  }
  routedHash = location.hash;
  const id = (location.hash.match(/^#\/(\w+)/) || [])[1];
  show(viewTitles.has(id) ? id : "home");
}
function go(id) { if (location.hash === `#/${id}`) route(); else location.hash = `#/${id}`; }

function show(id) {
  closePopover();
  if (view === "compare" && id !== "compare") leavePhotoFraming();
  if (id !== "palette" && paintingDialog.open) paintingDialog.close();
  view = id;
  if (id === "palette" && !S.palette) newPalette();
  $$(".view").forEach((v) => (v.hidden = v.id !== "view-" + id));
  $$("[data-tab]").forEach((a) => (a.dataset.tab === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  document.title = viewTitles.get(id);
  $("#statusbar").hidden = id === "home" || id === "share" || id === "compare";
  if (id === "home") renderHome();
  if (id === "pick") renderPick();
  if (id === "palette") renderPalette();
  if (id === "saved") renderSaved();
  if (id === "share") renderSharedPalette();
  if (id === "compare") renderComparison();
  if (id === "check") renderCheck();
  renderStrips();
  moveIndicator();
  window.scrollTo({ top: 0, behavior: "instant" });
  updateGenHint();
  if (guidedIndex >= 0) {
    if (guidedSteps[guidedIndex].view === id) renderGuidedTour();
    else endGuidedTour();
  }
}

/** Slide the highlight under the active nav link */
function moveIndicator() {
  const a = $("#nav a[aria-current='page']"), ind = $("#navInd");
  if (!ind) return;
  if (!a || !a.offsetWidth) { ind.style.opacity = 0; return; }
  ind.style.width = a.offsetWidth + "px";
  ind.style.transform = `translateX(${a.offsetLeft}px)`;
  ind.style.opacity = 1;
  requestAnimationFrame(() => ind.classList.add("on"));   // animate only after the first placement
}
window.addEventListener("resize", moveIndicator);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);

/** Smooth-scroll to a landing-page section, going Home first when needed */
function scrollToSection(id) {
  const run = () => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };
  if (view !== "home") { go("home"); setTimeout(run, 80); } else run();
}

function renderStrips() {
  const colors = S.palette ? S.palette.colors : [S.base];
  const label = S.palette ? "Current palette" : "Starting color";
  $("#strip").innerHTML = `<div class="cur-label"><span>${label}</span>${S.palette && view !== "palette" ? '<a href="#/palette">Open</a>' : ""}</div>
    <div class="strip">${colors.map((c) => `<button type="button" data-copy="${c}" style="background:${c}" aria-label="Copy ${c}" title="${c}"></button>`).join("")}</div>`;
}

/* ======================================================================
   HOME (landing page)
   ====================================================================== */
let heroColors = ["#4B2E83", "#F4A259", "#5B8E7D", "#BC4B51", "#8CB369"];
const featureTrack = $("#featureCards");
const featureCards = $$(".feature", featureTrack);
const featurePrev = $("#featurePrev");
const featureNext = $("#featureNext");
let currentFeature = 0;

function updateFeatureControls() {
  if (!featureTrack.clientWidth || featureTrack.scrollWidth <= featureTrack.clientWidth) return;
  const step = featureCards[1].offsetLeft - featureCards[0].offsetLeft;
  currentFeature = clamp(Math.round(featureTrack.scrollLeft / step), 0, featureCards.length - 1);
  featurePrev.disabled = currentFeature === 0;
  featureNext.disabled = currentFeature === featureCards.length - 1;
  const position = `${currentFeature + 1} of ${featureCards.length}`;
  const label = $("#featurePosition");
  if (label.textContent !== position) label.textContent = position;
}

function scrollFeature(direction) {
  const next = featureCards[clamp(currentFeature + direction, 0, featureCards.length - 1)];
  featureTrack.scrollTo({ left: next.offsetLeft - featureCards[0].offsetLeft,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

featureTrack.addEventListener("scroll", updateFeatureControls, { passive: true });
window.addEventListener("resize", updateFeatureControls);
featurePrev.addEventListener("click", () => scrollFeature(-1));
featureNext.addEventListener("click", () => scrollFeature(1));

function renderHome() {
  const box = $("#heroStripes");
  if (box.children.length !== heroColors.length) {
    box.innerHTML = heroColors.map(() => '<div class="hs" role="listitem"><b></b><span></span></div>').join("");
  }
  const names = uniqueNames(heroColors);
  Array.from(box.children).forEach((el, i) => {
    el.style.setProperty("--sw-bg", heroColors[i]);
    el.style.setProperty("--sw-fg", pickText(heroColors[i]));
    $("b", el).textContent = names[i];
    $("span", el).textContent = heroColors[i];
  });
  updateFeatureControls();
}
$("#heroShuffle").addEventListener("click", () => {
  heroColors = generateColors(Array(5).fill(heroColors[0]), [true, false, false, false, false]);
  renderHome();
});

/* ======================================================================
   PICK
   ====================================================================== */
let pick = rgbToHsv(hexToRgb(S.base));
const pickHex = () => { const { r, g, b } = hsvToRgb(pick); return toHex(r, g, b); };

const wheel = $("#wheel");
const wheelMarker = $("#wheelMarker");

function drawWheel(hex) {
  const a = (pick.h * Math.PI) / 180;
  const radius = pick.s * 50;
  wheel.style.setProperty("--wheel-shade", (1 - pick.v) * 0.5);
  wheelMarker.style.left = `${50 + Math.cos(a) * radius}%`;
  wheelMarker.style.top = `${50 + Math.sin(a) * radius}%`;
  wheelMarker.style.background = hex;
}
function wheelFromEvent(e) {
  const r = wheel.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const R = r.width / 2;
  pick.h = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  pick.s = clamp(Math.hypot(dx, dy) / R, 0, 1);
  applyPick();
}
wheel.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  wheel.setPointerCapture(e.pointerId);
  wheelFromEvent(e);
});
wheel.addEventListener("pointermove", (e) => { if (wheel.hasPointerCapture(e.pointerId)) wheelFromEvent(e); });
wheel.addEventListener("pointerup", e => { if (wheel.hasPointerCapture(e.pointerId)) advanceGuidedTour("pick"); });
wheel.addEventListener("keydown", (e) => {
  const big = e.shiftKey ? 5 : 1;
  const k = e.key;
  if (k === "ArrowLeft") pick.h = (pick.h - 3 * big + 360) % 360;
  else if (k === "ArrowRight") pick.h = (pick.h + 3 * big) % 360;
  else if (k === "ArrowUp") pick.s = clamp(pick.s + 0.03 * big, 0, 1);
  else if (k === "ArrowDown") pick.s = clamp(pick.s - 0.03 * big, 0, 1);
  else return;
  e.preventDefault(); applyPick();
  advanceGuidedTour("pick");
});

$("#bright").addEventListener("input", (e) => { pick.v = clamp(e.target.value / 100, 0, 1); applyPick(); });

function setPickFromHex(hex) { pick = rgbToHsv(hexToRgb(hex)); applyPick(); }

function applyPick(except) {
  const hex = pickHex();
  S.base = hex; persist();
  drawWheel(hex);
  const rgb = hexToRgb(hex), hsl = rgbToHsl(rgb);
  const rgbS = `${rgb.r}, ${rgb.g}, ${rgb.b}`;
  const hslS = `${Math.round(hsl.h)}°, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%`;
  const pv = $("#preview");
  pv.style.setProperty("--pv", hex); pv.style.setProperty("--pvfg", pickText(hex)); pv.dataset.copy = hex;
  $("#pvHex").textContent = hex;
  $("#chipHex b").textContent = hex; $("#chipHex").dataset.copy = hex;
  $("#chipRgb b").textContent = rgbS; $("#chipRgb").dataset.copy = `rgb(${rgbS})`;
  $("#chipHsl b").textContent = hslS; $("#chipHsl").dataset.copy = `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%)`;
  const b = $("#bright");
  b.value = Math.round(pick.v * 100);
  b.style.setProperty("--track", `linear-gradient(90deg, #000, ${hsvHex(pick.h, pick.s, 1)})`);
  if (except !== "hex") $("#hexIn").value = hex;
  if (except !== "rgb") $("#rgbIn").value = rgbS;
  $("#makeSub").textContent = `Build a balanced set around ${hex}.`;
  $("#bPickedSwatch").style.backgroundColor = hex;
  $("#bPickedHex").textContent = hex;
  renderShades(hex);
  if (!S.palette) renderStrips();
}
const hsvHex = (h, s, v) => { const { r, g, b } = hsvToRgb({ h, s, v }); return toHex(r, g, b); };

function renderPick() {
  pick = rgbToHsv(hexToRgb(S.base));
  $("#cntVal").textContent = S.count;
  updateStepper();
  applyPick();
}
function renderShades(hex) {
  const { r, g, b } = hexToRgb(hex);
  const mix = (t, k) => toHex(r + (t - r) * k, g + (t - g) * k, b + (t - b) * k);
  const list = [[mix(0, 0.6), "Darkest"], [mix(0, 0.4), "Darker"], [mix(0, 0.2), "Dark"], [hex, "Base"], [mix(255, 0.35), "Light"], [mix(255, 0.65), "Lightest"]];
  $("#shades").innerHTML = list.map(([c, n]) => `<button type="button" class="shade" data-copy="${c}" aria-label="Copy ${n} shade ${c}"><i style="background:${c}"></i><span>${c}</span></button>`).join("");
}

/* manual inputs with inline validation (Rule 5) */
function wireInput(id, errId, which) {
  const input = $(id), err = $(errId);
  const showErr = (msg) => { err.textContent = msg; err.hidden = false; input.setAttribute("aria-invalid", "true"); };
  const clearErr = () => { err.hidden = true; input.removeAttribute("aria-invalid"); };
  const tryApply = (strict) => {
    const v = input.value.trim();
    if (!v) { if (strict) showErr("Enter a color, like #4B2E83 or 75, 46, 131."); return; }
    const hex = parseColor(v);
    if (hex) { clearErr(); setPickFromHexExcept(hex, which); }
    else if (strict) showErr("That doesn’t look like a color. Try #4B2E83, 75, 46, 131 or hsl(260, 48%, 35%).");
  };
  input.addEventListener("input", () => tryApply(false));
  input.addEventListener("blur", () => { tryApply(true); if (!input.hasAttribute("aria-invalid")) { input.value = which === "hex" ? S.base : `${hexToRgb(S.base).r}, ${hexToRgb(S.base).g}, ${hexToRgb(S.base).b}`; } });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { tryApply(true); if (!input.hasAttribute("aria-invalid")) input.blur(); } });
}
function setPickFromHexExcept(hex, which) { pick = rgbToHsv(hexToRgb(hex)); applyPick(which); }
wireInput("#hexIn", "#hexErr", "hex");
wireInput("#rgbIn", "#rgbErr", "rgb");

/* stepper */
function updateStepper() {
  $("#cntDown").disabled = S.count <= 2;
  $("#cntUp").disabled = S.count >= 10;
  $("#cntVal").textContent = S.count;
}
$("#cntDown").addEventListener("click", () => { S.count = Math.max(2, S.count - 1); persist(); updateStepper(); });
$("#cntUp").addEventListener("click", () => { S.count = Math.min(10, S.count + 1); persist(); updateStepper(); });

/* image picker */
const imgFile = $("#imgFile"), imgCanvas = $("#imgCanvas"), imgCtx = imgCanvas.getContext("2d", { willReadFrequently: true });
const photoSwatches = $("#photoSwatches");
let imgEl = null, imgMark = null, imgDown = false;
let imgRequest = 0;
let photoCandidates = [], photoColors = [], photoOffset = 0;
const keptPhotoColors = new Set();
const imgErr = (msg) => { const e = $("#imgErr"); e.textContent = msg || ""; e.hidden = !msg; };
$("#imgBtn").addEventListener("click", () => imgFile.click());
imgFile.addEventListener("change", () => {
  const f = imgFile.files && imgFile.files[0];
  if (!f) return;
  const request = ++imgRequest;
  imgFile.value = "";
  if (f.type && !/^image\//.test(f.type)) { imgErr("That file isn’t an image. Please choose a JPG, PNG, WebP or GIF."); return; }
  const url = URL.createObjectURL(f);
  const im = new Image();
  im.onload = () => {
    URL.revokeObjectURL(url);
    if (request !== imgRequest) return;
    imgErr("");
    const scale = Math.min(1, 640 / Math.max(im.width, im.height));
    imgCanvas.width = Math.max(1, Math.round(im.width * scale));
    imgCanvas.height = Math.max(1, Math.round(im.height * scale));
    imgEl = im; imgMark = null; drawImg();
    photoCandidates = extractPhotoColors(im);
    photoColors = photoCandidates.slice(0, 5);
    photoOffset = photoColors.length;
    keptPhotoColors.clear();
    renderPhotoPalette();
    $("#imgStage").hidden = false;
  };
  im.onerror = () => {
    URL.revokeObjectURL(url);
    if (request === imgRequest) imgErr("We couldn’t open that image. Try a different file.");
  };
  im.src = url;
});
function drawImg() {
  if (!imgEl) return;
  imgCtx.clearRect(0, 0, imgCanvas.width, imgCanvas.height);
  imgCtx.drawImage(imgEl, 0, 0, imgCanvas.width, imgCanvas.height);
  if (imgMark) {
    const r = Math.max(8, imgCanvas.width / 50);
    imgCtx.beginPath(); imgCtx.arc(imgMark.x, imgMark.y, r, 0, Math.PI * 2);
    imgCtx.lineWidth = 3; imgCtx.strokeStyle = "#fff"; imgCtx.stroke();
    imgCtx.beginPath(); imgCtx.arc(imgMark.x, imgMark.y, r + 2, 0, Math.PI * 2);
    imgCtx.lineWidth = 1.5; imgCtx.strokeStyle = "rgba(0,0,0,.6)"; imgCtx.stroke();
  }
}
function sampleImg(e, announce) {
  const r = imgCanvas.getBoundingClientRect();
  const x = clamp(Math.floor(((e.clientX - r.left) * imgCanvas.width) / r.width), 0, imgCanvas.width - 1);
  const y = clamp(Math.floor(((e.clientY - r.top) * imgCanvas.height) / r.height), 0, imgCanvas.height - 1);
  imgMark = null; drawImg();
  const d = imgCtx.getImageData(x, y, 1, 1).data;
  const hex = toHex(d[0], d[1], d[2]);
  imgMark = { x, y }; drawImg();
  setPickFromHex(hex);
  if (announce) toast(`Picked from image: ${hex}`);
}
imgCanvas.addEventListener("pointerdown", (e) => { imgDown = true; imgCanvas.setPointerCapture(e.pointerId); sampleImg(e, false); });
imgCanvas.addEventListener("pointermove", (e) => { if (imgDown) sampleImg(e, false); });
imgCanvas.addEventListener("pointerup", (e) => { if (imgDown) { imgDown = false; toast(`Picked from image: ${S.base}`); } });
imgCanvas.addEventListener("pointercancel", () => { imgDown = false; });
$("#imgClear").addEventListener("click", () => {
  imgRequest++;
  imgEl = null; imgMark = null; imgDown = false; imgFile.value = "";
  photoCandidates = []; photoColors = []; keptPhotoColors.clear(); renderPhotoPalette();
  $("#imgStage").hidden = true; imgErr(""); toast("Image removed");
});

function extractPhotoColors(image) {
  const sample = document.createElement("canvas");
  const scale = Math.min(1, 128 / Math.max(image.width, image.height));
  sample.width = Math.max(1, Math.round(image.width * scale));
  sample.height = Math.max(1, Math.round(image.height * scale));
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, sample.width, sample.height);
  const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
  const bins = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], alpha = pixels[i + 3];
    if (!alpha) continue;
    // Group nearby pixels by the high four bits of each color channel.
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    let bin = bins.get(key);
    if (!bin) { bin = { r: 0, g: 0, b: 0, weight: 0 }; bins.set(key, bin); }
    bin.r += r * alpha; bin.g += g * alpha; bin.b += b * alpha;
    bin.weight += alpha;
  }
  const ranked = [...bins.values()].sort((a, b) => b.weight - a.weight).map(bin => ({
    r: Math.round(bin.r / bin.weight), g: Math.round(bin.g / bin.weight), b: Math.round(bin.b / bin.weight),
  }));
  const selected = [];
  // Prefer visibly different colors, then allow closer shades from limited-color images.
  for (const distance of [52, 25, 0]) {
    for (const color of ranked) {
      if (selected.every(other => (color.r - other.r) ** 2 + (color.g - other.g) ** 2 + (color.b - other.b) ** 2 > distance ** 2)) {
        selected.push(color);
        if (selected.length === 30) return selected.map(({ r, g, b }) => toHex(r, g, b));
      }
    }
  }
  return selected.map(({ r, g, b }) => toHex(r, g, b));
}
function updatePhotoTry() {
  $("#photoTry").disabled = photoCandidates.length <= photoColors.length || photoColors.every(color => keptPhotoColors.has(color));
}
function renderPhotoPalette() {
  const hint = $("#photoPaletteHint");
  hint.textContent = photoCandidates.length > photoColors.length
    ? "Tap a swatch to keep it when trying other colors."
    : "Tap a swatch to lock it in your palette.";
  if (!photoColors.length) hint.textContent = "No visible colors found in this image.";
  $("#photoPaletteActions").hidden = !photoColors.length;
  const names = uniqueNames(photoColors);
  photoSwatches.innerHTML = photoColors.map((hex, i) => `<button type="button" data-photo-keep="${hex}" class="preview-swatch named-swatch" aria-label="Keep ${esc(names[i])} ${hex}" aria-pressed="${keptPhotoColors.has(hex)}" style="background:${hex};color:${pickText(hex)}">${ic("lock")}${namedSwatchLabel(names[i], hex)}</button>`).join("");
  updatePhotoTry();
}
photoSwatches.addEventListener("click", (e) => {
  const button = e.target.closest("[data-photo-keep]");
  if (!button) return;
  const hex = button.dataset.photoKeep;
  if (!keptPhotoColors.delete(hex)) keptPhotoColors.add(hex);
  button.setAttribute("aria-pressed", keptPhotoColors.has(hex));
  updatePhotoTry();
});
$("#photoTry").addEventListener("click", () => {
  const current = new Set(photoColors);
  const alternatives = [...photoCandidates.slice(photoOffset), ...photoCandidates.slice(0, photoOffset)]
    .filter(color => !current.has(color));
  photoOffset = (photoOffset + photoColors.length) % photoCandidates.length;
  photoColors = photoColors.map(color => keptPhotoColors.has(color) ? color : alternatives.shift() ?? color);
  renderPhotoPalette();
});
$("#photoUse").addEventListener("click", () => {
  if (!photoColors.length) return;
  replacePalette(() => newPalette(photoColors, `${colorName(photoColors[0])} Photo Palette`, keptPhotoColors), "Photo palette ready");
});

/* ======================================================================
   PALETTE
   ====================================================================== */
const harmonies = new Map([
  ["auto", { label: "Automatic" }],
  ["monochromatic", { label: "Monochromatic", offsets: [0] }],
  ["analogous", { label: "Analogous", offsets: [-30, 30, -15, 15, -25, 25, -10, 10, 0] }],
  ["complementary", { label: "Complementary", offsets: [180, 0] }],
  ["triadic", { label: "Triadic", offsets: [120, 240, 0] }],
]);
const harmonyPickers = $$("[data-harmony-picker]");
harmonyPickers.forEach(select => {
  select.innerHTML = [...harmonies].map(([value, { label }]) => `<option value="${value}">${label}</option>`).join("");
  select.addEventListener("change", () => {
    S.harmony = select.value;
    harmonyPickers.forEach(picker => { picker.value = S.harmony; });
    persist();
    if (select === guidedTarget) advanceGuidedTour("harmony");
  });
});
function generateColors(colors, locks, harmony = "auto") {
  const hsl = rgbToHsl(hexToRgb(colors[0]));
  const offsets = harmonies.get(harmony)?.offsets;
  if (offsets) {
    const used = new Set(colors.filter((_, i) => i === 0 || locks[i]).map(parseColor));
    return colors.map((color, i) => {
      if (i === 0 || locks[i]) return color;
      const hue = (hsl.h + offsets[(i - 1) % offsets.length] + 360) % 360;
      const saturation = harmony === "monochromatic"
        ? clamp(hsl.s * rand(0.75, 1.2), 0, 1)
        : rand(0.35, 0.8);
      let lightness = Math.round(255 * (i % 2 ? rand(0.52, 0.82) : rand(0.28, 0.55)));
      let hex = hslToHex(hue, saturation, lightness / 255);
      while (used.has(hex)) {
        lightness = (lightness + 1) % 256;
        hex = hslToHex(hue, saturation, lightness / 255);
      }
      used.add(hex);
      return hex;
    });
  }
  const schemes = [[0, 30, -30, 60, -60, 90, -90, 120, -120], [0, 180, 150, 210, 30, -30], [0, 120, 240, 60, 180, 300], [0, 150, 210, 30, -30, 180], [0, 90, 180, 270, 45, 225]];
  const off = schemes[Math.floor(Math.random() * schemes.length)];
  let k = 1;
  return colors.map((c, i) => {
    if (i === 0 || locks[i]) return c;
    const o = off[k++ % off.length];
    const h = (hsl.h + o + rand(-12, 12) + 360) % 360;
    const sat = hsl.s < 0.1 ? rand(0.2, 0.5) : rand(0.35, 0.8);
    const l = i % 2 ? rand(0.52, 0.82) : rand(0.28, 0.55);
    return hslToHex(h, sat, l);
  });
}
const autoName = (hex) => `${colorName(hex)} Palette`;
const snap = () => ({ colors: [...S.palette.colors], locks: [...S.palette.locks] });
function pushHistory() {
  S.history = S.history.slice(0, S.hIndex + 1);
  S.history.push(snap());
  if (S.history.length > MAX_HISTORY) S.history.shift();
  S.hIndex = S.history.length - 1;
}
function newPalette(sourceColors, name, keptColors) {
  const base = sourceColors ? sourceColors[0] : S.base;
  let colors, locks;
  if (sourceColors) {
    colors = [...sourceColors];
    locks = colors.map((color, i) => i === 0 || Boolean(keptColors?.has(color)));
  } else {
    const seed = Array(S.count).fill(base);
    locks = seed.map((_, i) => i === 0);
    colors = generateColors(seed, locks, S.harmony);
  }
  S.palette = { colors, locks, name: name || autoName(base) };
  S.history = []; S.hIndex = -1;
  pushHistory(); persist();
}
function replacePalette(fn, message) {
  const prev = JSON.stringify({ p: S.palette, h: S.history, i: S.hIndex });
  const had = !!S.palette;
  fn();
  persist();
  go("palette");
  toast(message, had ? { action: "Undo", onAction: () => { const o = JSON.parse(prev); S.palette = o.p; S.history = o.h; S.hIndex = o.i; persist(); go("palette"); renderPalette(); renderStrips(); } } : undefined);
}
function generateAgain() {
  const P = S.palette;
  if (!P || P.locks.every((l, i) => i === 0 || l)) return;
  P.colors = generateColors(P.colors, P.locks, S.harmony);
  pushHistory(); persist(); renderPalette(); renderStrips();
}
function applySnapshot(i) {
  const h = S.history[i]; if (!h) return;
  S.hIndex = i; S.palette.colors = [...h.colors]; S.palette.locks = [...h.locks];
  persist(); renderPalette(); renderStrips();
}
const undo = () => { if (S.hIndex > 0) applySnapshot(S.hIndex - 1); };
const redo = () => { if (S.hIndex < S.history.length - 1) applySnapshot(S.hIndex + 1); };
const isSaved = () => !!S.palette && S.saved.some((e) => e.colors.join() === S.palette.colors.join());

const stripeTpl = `<div class="stripe" role="listitem">
  <div class="stripe-top"><span class="role"></span><div class="s-actions"><button type="button" class="s-btn edit"></button><button type="button" class="s-btn rm"></button><button type="button" class="lock"></button></div></div>
  <div class="stripe-bottom"><div class="cname"></div><button type="button" class="hexbtn"></button><div class="rgbline"></div></div></div>`;

function renderPalette() {
  const P = S.palette; if (!P) return;
  const box = $("#stripes");
  if (box.children.length !== P.colors.length) box.innerHTML = stripeTpl.repeat(P.colors.length);
  box.dataset.n = P.colors.length;
  const names = uniqueNames(P.colors);
  Array.from(box.children).forEach((el, i) => {
    const hex = P.colors[i], fg = pickText(hex), { r, g, b } = hexToRgb(hex);
    el.style.setProperty("--sw-bg", hex); el.style.setProperty("--sw-fg", fg);
    el.dataset.i = i; el.style.setProperty("--i", i);
    const edit = $(".edit", el), rm = $(".rm", el);
    edit.innerHTML = ic("pencil"); edit.setAttribute("aria-label", `Edit ${names[i]}`); edit.title = "Edit color";
    rm.innerHTML = ic("trash"); rm.setAttribute("aria-label", `Remove ${names[i]}`); rm.title = "Remove color"; rm.hidden = i === 0;
    $(".role", el).textContent = `Color ${String(i + 1).padStart(2, "0")}`;
    $(".cname", el).textContent = names[i];
    $(".hexbtn", el).innerHTML = `${hex} ${copyIc()}`;
    $(".hexbtn", el).setAttribute("aria-label", `Copy ${names[i]} ${hex}`);
    $(".rgbline", el).textContent = `RGB ${r} / ${g} / ${b}`;
    const lock = $(".lock", el);
    if (i === 0) {
      lock.disabled = true; lock.innerHTML = `${ic("lock")}<span>Base</span>`;
      lock.setAttribute("aria-label", "Base color is always kept"); lock.removeAttribute("aria-pressed");
    } else {
      const on = !!P.locks[i];
      lock.disabled = false; lock.setAttribute("aria-pressed", on);
      lock.innerHTML = `${ic(on ? "lock" : "unlock")}<span>${on ? "Locked" : "Lock"}</span>`;
      lock.setAttribute("aria-label", `${on ? "Unlock" : "Lock"} ${names[i]}`);
    }
  });
  const nameIn = $("#palName");
  if (document.activeElement !== nameIn) nameIn.value = P.name;
  const allLocked = P.locks.every((l, i) => i === 0 || l);
  const gen = $("#genBtn");
  gen.disabled = allLocked; gen.title = allLocked ? (P.colors.length === 1 ? "Add a few colors first" : "Unlock a color to generate") : "";
  $("#lockNote").hidden = !allLocked;
  $("#lockNote").textContent = P.colors.length === 1 ? "Your palette has one color so far. Use Add color to build it, or Generate from Pick for a ready-made set." : "All colors are locked. Unlock one to generate again.";
  const add = $("#addColor");
  add.disabled = P.colors.length >= 10; add.title = add.disabled ? "Palettes can have up to 10 colors" : "";
  $("#undoBtn").disabled = S.hIndex <= 0;
  $("#redoBtn").disabled = S.hIndex >= S.history.length - 1;
  $("#histBtn").disabled = S.history.length < 2;
  const saved = isSaved(), sb = $("#savePal");
  sb.classList.toggle("saved", saved);
  $("#saveLbl").textContent = saved ? "Saved ✓" : "Save palette";
  $("#hint").hidden = S.hintDismissed;
}

$("#stripes").addEventListener("click", (e) => {
  const stripe = e.target.closest(".stripe"); if (!stripe || !S.palette) return;
  const i = +stripe.dataset.i;
  if (e.target.closest(".edit")) { openColorDialog({ type: "edit", index: i }, S.palette.colors[i]); return; }
  if (e.target.closest(".rm")) {
    if (i === 0 || S.palette.colors.length <= 1) return;
    const [gone] = S.palette.colors.splice(i, 1); S.palette.locks.splice(i, 1);
    pushHistory(); persist(); renderPalette(); renderStrips();
    toast(`Removed ${gone}`, { action: "Undo", onAction: undo });
    return;
  }
  const lock = e.target.closest(".lock");
  if (lock) {
    if (i === 0) return;
    S.palette.locks[i] = !S.palette.locks[i];
    S.history[S.hIndex] = snap(); persist(); renderPalette();
    if (e.detail > 0) lock.blur();   // mouse/touch click: let Space regenerate (keyboard users keep focus)
    if (lock === guidedTarget && S.palette.locks[i]) advanceGuidedTour("lock");
    return;
  }
  doCopy(S.palette.colors[i], stripe, S.palette.colors[i]);
});
/* add / edit a color by hand */
let cMode = null;
const cErr = (m) => { const e = $("#cErr"); e.textContent = m || ""; e.hidden = !m; m ? $("#cText").setAttribute("aria-invalid", "true") : $("#cText").removeAttribute("aria-invalid"); };
function syncColorUi(hex) { $("#cPrev").style.background = hex; $("#cNative").value = hex.toLowerCase(); }
function openColorDialog(mode, initial) {
  cMode = mode;
  const edit = mode.type === "edit";
  $("#cEyebrow").textContent = edit ? "Fine-tune it" : "Build your own";
  $("#cTitle").textContent = edit ? "Edit color" : "Add a color";
  $("#cSubmit").textContent = edit ? "Save color" : "Add color";
  $("#cUsePick").hidden = mode.type === "build";
  $("#cPickHex").textContent = S.base;
  const start = initial || S.base;
  $("#cText").value = start; cErr(""); syncColorUi(start);
  $("#colorDlg").showModal();
  if (mode.type === "build") {
    $("#cNative").focus({ preventScroll: true });
  } else {
    $("#cText").focus(); $("#cText").select();
  }
}
$("#cNative").addEventListener("input", (e) => { const hex = e.target.value.toUpperCase(); $("#cText").value = hex; cErr(""); syncColorUi(hex); });
$("#cText").addEventListener("input", (e) => { const hex = parseColor(e.target.value); if (hex) { cErr(""); syncColorUi(hex); } });
$("#cUsePick").addEventListener("click", () => { $("#cText").value = S.base; cErr(""); syncColorUi(S.base); });
$("#colorForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("#cText").value.trim(), hex = parseColor(v);
  if (!v) return cErr("Enter a color first, like #F4A259.");
  if (!hex) return cErr("That doesn’t look like a color. Try #F4A259, 244, 162, 89 or hsl(28, 89%, 64%).");
  if (cMode.type === "build") {
    const error = buildColorError(hex);
    if (error) return cErr(error);
    addBuild(hex);
    $("#colorDlg").close();
    return;
  }
  const P = S.palette;
  const others = P.colors.filter((_, i) => !(cMode.type === "edit" && i === cMode.index));
  if (others.includes(hex)) return cErr(`${hex} is already in this palette.`);
  if (cMode.type === "add") {
    if (P.colors.length >= 10) return cErr("A palette can have up to 10 colors.");
    P.colors.push(hex); P.locks.push(true);   // manual colors are locked so Generate keeps them
  } else {
    if (P.colors[cMode.index] === hex) { $("#colorDlg").close(); return; }
    P.colors[cMode.index] = hex;
  }
  pushHistory(); persist(); renderPalette(); renderStrips();
  $("#colorDlg").close();
  toast(cMode.type === "add" ? `Added ${hex}` : `Updated to ${hex}`, { action: "Undo", onAction: undo });
});
$("#addColor").addEventListener("click", () => {
  const P = S.palette; if (!P || P.colors.length >= 10) return;
  const idea = generateColors([P.colors[0], P.colors[0]], [true, false])[1];   // a friendly suggestion to start from
  openColorDialog({ type: "add" }, idea);
});
function newManualPalette() {
  replacePalette(() => {
    S.palette = { colors: [S.base], locks: [true], name: "My Palette" };
    S.history = []; S.hIndex = -1; pushHistory();
  }, "Blank palette ready. Add your first color.");
  setTimeout(() => $("#addColor").click(), 350);
}
$("#newPalBtn").addEventListener("click", newManualPalette);

$("#genBtn").addEventListener("click", () => { askMotion(); generateAgain(); });
$("#undoBtn").addEventListener("click", undo);
$("#redoBtn").addEventListener("click", redo);
$("#copyAll").addEventListener("click", (e) => doCopy(S.palette.colors.join(", "), e.currentTarget, "all HEX codes"));
$("#palName").addEventListener("change", (e) => {
  const v = e.target.value.trim().slice(0, 40);
  S.palette.name = titleCase(v) || autoName(S.palette.colors[0]);
  e.target.value = S.palette.name; persist();
  toast(`Renamed to “${S.palette.name}”`);
});
$("#palName").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); });
$("#hintOk").addEventListener("click", () => { S.hintDismissed = true; persist(); $("#hint").hidden = true; });

$("#savePal").addEventListener("click", () => {
  const P = S.palette; if (!P) return;
  if (!isSaved()) {
    savePaletteCopy(P.name || autoName(P.colors[0]), P.colors);
    renderPalette();
  }
  $("#sName").textContent = `“${P.name}” · ${P.colors.length} colors`;
  $("#sStrip").dataset.n = P.colors.length;
  $("#sStrip").innerHTML = P.colors.map((c) => `<div style="background:${c};color:${pickText(c)}">${c}</div>`).join("");
  $("#savedDlg").showModal();
});
$("#sView").addEventListener("click", () => { $("#savedDlg").close(); go("saved"); });
$("#sCheck").addEventListener("click", () => { $("#savedDlg").close(); S.checkColors = null; persist(); go("check"); });

/* color vision sheet */
let vType = "protanopia";
let visionColors = null;
function renderVision() {
  const colors = visionColors || S.palette.colors;
  $("#vOrig").dataset.n = colors.length; $("#vSim").dataset.n = colors.length;
  $("#vOrig").innerHTML = colors.map((c) => `<div style="background:${c};color:${pickText(c)}">${c}</div>`).join("");
  const sim = colors.map((c) => simulate(c, vType));
  $("#vSim").innerHTML = sim.map((c) => `<div style="background:${c};color:${pickText(c)}">${c}</div>`).join("");
  $("#vLabel").textContent = vType;
  $$("#vTabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.v === vType));
}
$("#visionBtn").addEventListener("click", () => { visionColors = null; renderVision(); $("#visionDlg").showModal(); });
$("#vTabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { vType = b.dataset.v; renderVision(); } });

const paintingDialog = $("#paintingDlg");
const paintingCanvas = $("#paintingCanvas");
const paintingRoles = [$("#paintingBackground"), $("#paintingSubject"), $("#paintingShadow"), $("#paintingAccent")];
const paintingFile = $("#paintingFile");
const paintingError = $("#paintingError");
const paintingOriginal = $("#paintingOriginal");
const samplePaintingRoles = ["Background", "Main subject", "Shadow", "Focal point"];
const referencePaintingRoles = [
  ["Tint"], ["Shadows", "Highlights"], ["Shadows", "Midtones", "Highlights"],
  ["Shadows", "Dark midtones", "Light midtones", "Highlights"],
];
const paintingChoices = { sample: [], reference: [] };
let paintingPalette = null;
let paintingReference = null;
let paintingUploadRequest = 0;

function drawPainting() {
  const colors = paintingRoles.filter(select => !select.parentElement.hidden).map(select => select.value);
  paintingRoles.forEach(select => select.parentElement.style.setProperty("--painting-swatch", select.value));
  const width = paintingReference?.original.width ?? 900;
  const height = paintingReference?.original.height ?? 510;
  if (paintingCanvas.width !== width) paintingCanvas.width = width;
  if (paintingCanvas.height !== height) paintingCanvas.height = height;
  if (paintingReference) {
    paintingCanvas.setAttribute("aria-label", paintingOriginal.checked ? "Original reference image" : "Reference image recolored with the palette");
    drawPaintingReference(colors);
    return;
  }
  paintingCanvas.setAttribute("aria-label", "Landscape with a mountain, a lake, and the sun");
  const [sky, mountain, shadow, sun] = colors;
  const ctx = paintingCanvas.getContext("2d");
  function fillLandform(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, paintingCanvas.width, paintingCanvas.height);
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(684, 128, 64, 0, Math.PI * 2);
  ctx.fill();

  fillLandform(mountain, [[0, 306], [96, 236], [157, 258], [245, 164], [303, 222], [405, 105], [506, 209], [553, 202], [655, 283], [733, 269], [900, 334], [900, 354], [0, 354]]);
  fillLandform(shadow, [[405, 105], [506, 209], [553, 202], [655, 283], [733, 269], [900, 334], [900, 354], [585, 354], [498, 310], [457, 241], [422, 225], [438, 188]]);
  fillLandform(sky, [[405, 105], [438, 188], [414, 173], [390, 184], [385, 167], [353, 182]]);

  ctx.fillStyle = mountain;
  ctx.fillRect(292, 386, 192, 3);
  ctx.fillRect(477, 436, 122, 3);
  ctx.fillStyle = sun;
  ctx.fillRect(638, 370, 92, 4);
  ctx.fillRect(607, 401, 154, 5);
  ctx.fillRect(646, 455, 98, 4);

  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.moveTo(0, 362);
  ctx.bezierCurveTo(128, 366, 142, 420, 302, 443);
  ctx.bezierCurveTo(386, 455, 432, 473, 488, 510);
  ctx.lineTo(0, 510);
  ctx.closePath();
  ctx.fill();
  fillLandform(mountain, [[900, 455], [846, 470], [789, 480], [750, 510], [900, 510]]);
}

function drawPaintingReference(colors) {
  const { original, texture } = paintingReference;
  const ctx = paintingCanvas.getContext("2d");
  if (paintingOriginal.checked) {
    ctx.putImageData(original, 0, 0);
    return;
  }
  if (colors.every(hex => hex === colors[0])) {
    drawPhotoTint(paintingCanvas, texture, colors[0]);
    return;
  }

  // Interpolate the palette between lightness levels, leaving the reference's opacity intact.
  const stops = colors.map(hexToRgb);
  const ramp = new Uint8ClampedArray(256 * 3);
  for (let tone = 0; tone <= 255; tone++) {
    const position = tone * (stops.length - 1) / 255;
    const index = Math.min(Math.floor(position), stops.length - 2);
    const blend = position - index;
    const start = stops[index], end = stops[index + 1];
    ramp[tone * 3] = start.r + (end.r - start.r) * blend;
    ramp[tone * 3 + 1] = start.g + (end.g - start.g) * blend;
    ramp[tone * 3 + 2] = start.b + (end.b - start.b) * blend;
  }
  const result = ctx.createImageData(texture.width, texture.height);
  for (let i = 0, offset = 0; i < texture.tones.length; i++, offset += 4) {
    const color = texture.tones[i] * 3;
    result.data[offset] = ramp[color];
    result.data[offset + 1] = ramp[color + 1];
    result.data[offset + 2] = ramp[color + 2];
    result.data[offset + 3] = texture.opacity[i];
  }
  ctx.putImageData(result, 0, 0);
}

function renderPainting() {
  if (!S.palette) return;
  const swatches = [...new Set(S.palette.colors.map(parseColor).filter(Boolean))];
  if (!swatches.length) return;
  if (paintingPalette !== S.palette) {
    paintingChoices.sample = [];
    paintingChoices.reference = [];
    paintingPalette = S.palette;
  }
  const isReference = Boolean(paintingReference);
  const roleLabels = isReference ? referencePaintingRoles[Math.min(swatches.length, 4) - 1] : samplePaintingRoles;
  const previous = paintingChoices[isReference ? "reference" : "sample"];
  const byValue = swatches.map(hex => {
    const { r, g, b } = hexToRgb(hex);
    return { hex, value: luminance(r, g, b) };
  }).sort((a, b) => a.value - b.value);
  const shadow = byValue[0].hex;
  const sky = byValue.at(-1).hex;
  const mountain = swatches.find(hex => hex !== sky && hex !== shadow) ?? shadow;
  const sun = swatches.find(hex => hex !== sky && hex !== mountain && hex !== shadow) ?? shadow;
  const defaults = isReference
    ? roleLabels.map((_, i) => byValue[Math.round(i * (byValue.length - 1) / Math.max(1, roleLabels.length - 1))].hex)
    : [sky, mountain, shadow, sun];
  const names = uniqueNames(swatches);
  const options = swatches.map((hex, i) => `<option value="${hex}">${esc(names[i])}</option>`).join("");
  paintingRoles.forEach((select, i) => {
    const label = select.parentElement;
    label.hidden = i >= roleLabels.length;
    if (label.hidden) return;
    $("span", label).textContent = roleLabels[i];
    select.innerHTML = options;
    select.value = previous.length === roleLabels.length && swatches.includes(previous[i]) ? previous[i] : defaults[i];
  });
  $("#paintingHint").textContent = isReference
    ? "The palette follows the reference’s light and dark areas. Adjust the colors below."
    : "Try your palette on this landscape or upload an image of your own.";
  $("#paintingUpload").textContent = isReference ? "Replace reference" : "Upload reference";
  $("#paintingSample").hidden = !isReference;
  $("#paintingOriginalControl").hidden = !isReference;
  paintingCanvas.classList.toggle("reference", isReference);
  $("#paintingSingleColor").hidden = swatches.length > 1;
  drawPainting();
}

$("#paintingBtn").addEventListener("click", () => {
  if (!S.palette) return;
  paintingUploadRequest++;
  paintingError.hidden = true;
  renderPainting();
  if (advanceGuidedTour("preview")) {
    paintingDialog.addEventListener("close", () => toast("Tutorial complete"), { once: true });
  }
  paintingDialog.showModal();
});
$("#paintingUpload").addEventListener("click", () => paintingFile.click());
paintingFile.addEventListener("change", () => {
  const [file] = paintingFile.files;
  paintingFile.value = "";
  if (!file) return;
  const request = ++paintingUploadRequest;
  paintingError.hidden = true;
  const isCurrent = () => paintingDialog.open && request === paintingUploadRequest;
  const showError = () => {
    if (!isCurrent()) return;
    paintingError.textContent = "Couldn’t open this image. Try a JPG, PNG, or WebP file.";
    paintingError.hidden = false;
  };
  if (file.type && !file.type.startsWith("image/")) { showError(); return; }
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    URL.revokeObjectURL(url);
    if (!isCurrent()) return;
    try {
      const original = readPhotoPixels(image, 900);
      paintingReference = { original, texture: readPhotoTones(original) };
    } catch { showError(); return; }
    paintingOriginal.checked = false;
    renderPainting();
  };
  image.onerror = () => { URL.revokeObjectURL(url); showError(); };
  image.src = url;
});
$("#paintingSample").addEventListener("click", () => {
  paintingUploadRequest++;
  paintingReference = null;
  paintingOriginal.checked = false;
  paintingError.hidden = true;
  renderPainting();
  $("#paintingUpload").focus({ preventScroll: true });
});
paintingRoles.forEach(select => select.addEventListener("change", () => {
  paintingChoices[paintingReference ? "reference" : "sample"] = paintingRoles
    .filter(role => !role.parentElement.hidden).map(role => role.value);
  paintingOriginal.checked = false;
  drawPainting();
}));
paintingOriginal.addEventListener("change", drawPainting);
$("#paintingGrayscale").addEventListener("change", e => {
  paintingCanvas.classList.toggle("grayscale", e.target.checked);
});

$$("dialog:not(#welcomeDlg)").forEach((d) => {
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
});

/* history popover */
$("#histBtn").addEventListener("click", (e) => {
  const items = S.history.map((h, i) => ({ h, i })).reverse();
  openPopover(e.currentTarget, `<p class="pop-title">Recent palettes</p>` + items.map(({ h, i }) =>
    `<button type="button" class="pop-item" data-hist="${i}" ${i === S.hIndex ? 'aria-current="true"' : ""}><span>${i === S.hIndex ? "Current" : `Version ${i + 1}`}</span><span class="mini">${h.colors.map((c) => `<i style="background:${c}"></i>`).join("")}</span></button>`).join(""));
});

/* shake to regenerate (phones) */
let motionAsked = false, lastShake = 0;
function askMotion() {
  if (motionAsked) return; motionAsked = true;
  if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
    DeviceMotionEvent.requestPermission().catch(() => {});
  }
}
window.addEventListener("devicemotion", (e) => {
  if (view !== "palette" || guidedIndex >= 0) return;
  const a = e.accelerationIncludingGravity; if (!a) return;
  const m = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
  const now = Date.now();
  if (m > 38 && now - lastShake > 900) { lastShake = now; generateAgain(); }
});
function updateGenHint() {
  const touch = matchMedia("(pointer: coarse)").matches;
  $("#hintText").textContent = touch ? "Lock the colors you like, then tap Generate again or shake your phone to refresh the rest." : "Lock the colors you like, then press Space to refresh the rest.";
}
document.addEventListener("keydown", (e) => {
  if (view !== "palette" || guidedIndex >= 0 || $("dialog[open]")) return;
  const t = e.target, typing = t.matches && t.matches("input, textarea, select, button, a");
  if (e.code === "Space" && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); generateAgain(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !(t.matches && t.matches("input, textarea"))) { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y" && !(t.matches && t.matches("input, textarea"))) { e.preventDefault(); redo(); }
});

/* ======================================================================
   SAVED
   ====================================================================== */
let editingId = null;
function savePaletteCopy(name, colors) {
  const created = Date.now();
  const baseId = created.toString(36);
  let id = baseId;
  for (let suffix = 2; S.saved.some(entry => entry.id === id); suffix++) id = `${baseId}-${suffix}`;
  const entry = { id, name, colors: [...colors], created };
  S.saved.unshift(entry);
  persist();
  return entry;
}
function findSavedPaletteByColors(colors) {
  const key = colors.join();
  return S.saved.find(entry => entry.colors.map(parseColor).join() === key);
}
function renderSaved() {
  const box = $("#savedGrid");
  if (!S.saved.length) {
    box.innerHTML = `<div class="empty"><div class="doodle" aria-hidden="true"><i style="background:#4B2E83"></i><i style="background:#F4A259"></i><i style="background:#5B8E7D"></i><i style="background:#BC4B51"></i><i style="background:#8CB369"></i></div>
      <h2>Your next favorite is waiting.</h2><p class="muted">Make a palette that feels like you, then save it here for later.</p>
      <button class="btn primary" type="button" data-act="new-manual">Create your first palette ${ic("arrow")}</button></div>`;
    return;
  }
  box.className = "saved-grid";
  box.innerHTML = S.saved.map((e, idx) => {
    const d = new Date(e.created || Date.now());
    const title = editingId === e.id
      ? `<label class="sr" for="rn-${e.id}">Palette name</label><input type="text" id="rn-${e.id}" maxlength="40" value="${esc(e.name)}" data-rename="${e.id}">`
      : `<h3>${esc(e.name)}</h3>`;
    return `<article class="saved-card" data-id="${e.id}" style="--i:${Math.min(idx, 8)}">
      <div class="sc-head"><div class="sc-title">${title}<p class="meta">${e.colors.length} colors · ${d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</p></div>
        <div class="sc-icons">
          <button class="icon-btn ghost" type="button" data-export="${e.id}" aria-label="Export ${esc(e.name)} as JSON" title="Export as JSON">${ic("download")}</button>
          <button class="icon-btn ghost danger" type="button" data-del="${e.id}" aria-label="Delete ${esc(e.name)}" title="Delete">${ic("trash")}</button>
        </div></div>
      <div class="mini">${e.colors.map((c) => `<button type="button" data-copy="${c}" style="background:${c}" aria-label="Copy ${c}" title="${c}"></button>`).join("")}</div>
      <div class="card-actions">
        <button class="btn primary sm" type="button" data-load="${e.id}">Load</button>
        <button class="btn sm" type="button" data-checkpal="${e.id}">Check</button>
        <button class="btn sm" type="button" data-share="${e.id}">${ic("copy")}Copy share link</button>
        <button class="btn sm" type="button" data-edit="${e.id}">${ic("pencil")}Rename</button>
      </div></article>`;
  }).join("");
  const input = $("[data-rename]", box);
  if (input) { input.focus(); input.select(); }
}
function commitRename(id, value, cancel) {
  const e = S.saved.find((x) => x.id === id);
  editingId = null;
  if (e && !cancel) { const v = titleCase(value.trim().slice(0, 40)); if (v && v !== e.name) { const old = e.name; e.name = v; persist(); toast(`Renamed to “${v}”`, { action: "Undo", onAction: () => { e.name = old; persist(); renderSaved(); } }); } }
  renderSaved();
}
$("#savedGrid").addEventListener("click", (ev) => {
  const t = ev.target.closest("button"); if (!t) return;
  const id = t.dataset.load || t.dataset.checkpal || t.dataset.share || t.dataset.edit || t.dataset.export || t.dataset.del;
  const e = S.saved.find((x) => x.id === id);
  if (t.dataset.load && e) replacePalette(() => newPalette(e.colors, e.name), `Loaded “${e.name}”`);
  else if (t.dataset.checkpal && e) { S.checkColors = [...e.colors]; persist(); go("check"); toast(`Checking “${e.name}”`); }
  else if (t.dataset.share && e) openPaletteShare(e);
  else if (t.dataset.edit) { editingId = id; renderSaved(); }
  else if (t.dataset.export && e) exportPalette(e);
  else if (t.dataset.del && e) {
    const idx = S.saved.indexOf(e);
    S.saved.splice(idx, 1); persist(); renderSaved();
    toast(`Deleted “${e.name}”`, { action: "Undo", onAction: () => { S.saved.splice(idx, 0, e); persist(); if (view === "saved") renderSaved(); } });
  }
});
$("#savedGrid").addEventListener("keydown", (ev) => {
  const i = ev.target.closest("[data-rename]"); if (!i) return;
  if (ev.key === "Enter") commitRename(i.dataset.rename, i.value);
  if (ev.key === "Escape") commitRename(i.dataset.rename, i.value, true);
});
$("#savedGrid").addEventListener("focusout", (ev) => {
  const i = ev.target.closest && ev.target.closest("[data-rename]");
  if (i && editingId === i.dataset.rename) commitRename(i.dataset.rename, i.value);
});
function exportPalette(e) {
  const blob = new Blob([JSON.stringify({ name: e.name, colors: e.colors, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${e.name.replace(/[^\w\- ]+/g, "").trim() || "palette"}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Exported “${e.name}”`);
}

const importPalFile = $("#importPalFile");
const importPalError = $("#importPalError");
const importPalDlg = $("#importPalDlg");
let importFileRequest = 0;
let importedPalette = null;

$("#importPalBtn").addEventListener("click", () => {
  importPalError.hidden = true;
  importPalFile.click();
});
importPalFile.addEventListener("change", async () => {
  const [file] = importPalFile.files;
  importPalFile.value = "";
  if (!file) return;
  importPalError.hidden = true;
  const request = ++importFileRequest;
  let palette = null;
  try {
    palette = JSON.parse(await file.text());
  } catch { /* Report an unreadable file below. */ }
  if (request !== importFileRequest || view !== "saved") return;
  const name = typeof palette?.name === "string" ? palette.name.trim() : "";
  if (!name || !validColors(palette.colors)) {
    importPalError.textContent = "Choose a ChromaView JSON file with a palette name and 1 to 10 valid colors.";
    importPalError.hidden = false;
    return;
  }
  const colors = palette.colors.map(parseColor);
  importedPalette = { name: titleCase(name), colors };
  $("#importPalName").textContent = importedPalette.name;
  renderPreviewSwatches($("#importPalSwatches"), colors);
  const save = $("#saveImportedPalette");
  save.disabled = Boolean(findSavedPaletteByColors(colors));
  save.textContent = save.disabled ? "Already saved" : "Save a copy";
  if (!importPalDlg.open) importPalDlg.showModal();
});
$("#saveImportedPalette").addEventListener("click", () => {
  if (!importPalDlg.open || !importedPalette || findSavedPaletteByColors(importedPalette.colors)) return;
  const { name, colors } = importedPalette;
  savePaletteCopy(name, colors);
  importPalDlg.close();
  renderSaved();
  toast(`Saved “${name}” to Saved`);
});

function openPaletteShare(entry) {
  const params = new URLSearchParams({
    v: "1",
    name: entry.name.trim().slice(0, 40) || "Untitled Palette",
    colors: entry.colors.map(color => parseColor(color).slice(1)).join(","),
  });
  const url = new URL(location.href);
  url.search = "";
  url.hash = `/share?${params}`;
  const canShare = /^https?:$/.test(url.protocol);
  $("#shareLinkField").hidden = !canShare;
  $("#shareLinkLocal").hidden = canShare;
  $("#copyShareUrl").hidden = !canShare;
  $("#shareLink").value = canShare ? url.href : "";
  $("#shareLinkStatus").textContent = "";
  $("#previewShareLink").href = url.href;
  $("#shareLinkDlg").showModal();
  if (canShare) copyShareUrl();
}
async function copyShareUrl() {
  const field = $("#shareLink");
  const link = field.value;
  if (!link) return;
  const copied = await copyText(link, field);
  if (!$("#shareLinkDlg").open || field.value !== link) return;
  $("#shareLinkStatus").textContent = copied
    ? "Link copied. Paste it into a message or browser address bar."
    : "Copy the selected link manually.";
  if (!copied) { field.focus(); field.select(); }
}
$("#copyShareUrl").addEventListener("click", copyShareUrl);

function readSharedPalette() {
  const hash = location.hash;
  if (!hash.startsWith("#/share?") || hash.length > 1000) return null;
  const params = new URLSearchParams(hash.slice("#/share?".length));
  const name = params.get("name")?.trim();
  const colors = params.get("colors")?.split(",") ?? [];
  if (params.get("v") !== "1" || !name || name.length > 40 || colors.length < 1 || colors.length > 10
      || colors.some(color => !/^[0-9a-f]{6}$/i.test(color))) return null;
  return { name, colors: colors.map(color => `#${color.toUpperCase()}`) };
}

function namedSwatchLabel(name, hex) {
  return `<span class="preview-swatch-name">${esc(name)}</span><span>${hex}</span>`;
}
function renderPreviewSwatches(container, colors, showNames = false) {
  const names = showNames ? uniqueNames(colors) : [];
  container.innerHTML = colors.map((hex, i) => `<button type="button" class="preview-swatch${showNames ? " named-swatch" : ""}" data-copy="${hex}" aria-label="Copy ${showNames ? esc(names[i]) + " " : ""}${hex}" style="background:${hex};color:${pickText(hex)}">${showNames ? namedSwatchLabel(names[i], hex) : hex}</button>`).join("");
}
function renderSharedPalette() {
  const palette = readSharedPalette();
  $("#sharedPalette").hidden = !palette;
  $("#invalidShare").hidden = Boolean(palette);
  if (!palette) return;
  $("#sharedName").textContent = palette.name;
  renderPreviewSwatches($("#sharedSwatches"), palette.colors);
  const save = $("#saveSharedPalette");
  save.disabled = Boolean(findSavedPaletteByColors(palette.colors));
  $("span", save).textContent = save.disabled ? "Saved ✓" : "Save a copy";
}
$("#saveSharedPalette").addEventListener("click", () => {
  const palette = readSharedPalette();
  if (!palette || findSavedPaletteByColors(palette.colors)) return;
  savePaletteCopy(palette.name, palette.colors);
  renderSharedPalette();
  $("#viewSharedSaved").focus();
  toast(`Saved “${palette.name}” to Saved`);
});

/* ======================================================================
   COLOR COMPARISONS
   ====================================================================== */
const drapeRounds = [
  { prompt: "Warm or cool?", options: [["Cream", "#F0DEB8", "Warm"], ["Cool white", "#DEE4FA", "Cool"]] },
  { prompt: "Muted or bright?", options: [["Dusty rose", "#B5879B", "Muted"], ["Bright pink", "#DE5998", "Bright"]] },
  { prompt: "Light or deep?", options: [["Light blue", "#ABC8EC", "Light"], ["Deep blue", "#263C73", "Deep"]] },
  { prompt: "Cool or warm?", options: [["Berry", "#AA577F", "Cool"], ["Terracotta", "#BD6E53", "Warm"]] },
  { prompt: "Bright or muted?", options: [["Bright teal", "#159E97", "Bright"], ["Muted teal", "#66908A", "Muted"]] },
  { prompt: "Deep or light?", options: [["Deep green", "#314E3D", "Deep"], ["Light green", "#B9D7AE", "Light"]] },
];
const seasonalPalettes = [
  { name: "Spring", traits: ["Warm", "Bright", "Light"], colors: ["#FFF0CB", "#FFC38E", "#F67E65", "#A8C957", "#45BAAA", "#559EE4"] },
  { name: "Summer", traits: ["Cool", "Muted", "Light"], colors: ["#EAE3EF", "#D1A9BE", "#A7B9DB", "#8696B2", "#779FA4", "#695873"] },
  { name: "Autumn", traits: ["Warm", "Muted", "Deep"], colors: ["#E0C497", "#BD7D35", "#B45436", "#757947", "#365B50", "#64432E"] },
  { name: "Winter", traits: ["Cool", "Bright", "Deep"], colors: ["#F1F5FF", "#E43E87", "#A2255C", "#005E56", "#2053BC", "#242642"] },
];
const drapeTiebreakers = [
  { seasons: ["Spring", "Summer"], options: [["Apricot", "#FFC38E"], ["Dusty rose", "#D1A9BE"]] },
  { seasons: ["Spring", "Autumn"], options: [["Bright coral", "#F67E65"], ["Warm brick", "#B45436"]] },
  { seasons: ["Spring", "Winter"], options: [["Spring teal", "#45BAAA"], ["Deep emerald", "#005E56"]] },
  { seasons: ["Summer", "Autumn"], options: [["Muted teal", "#779FA4"], ["Deep forest", "#365B50"]] },
  { seasons: ["Summer", "Winter"], options: [["Dusty rose", "#D1A9BE"], ["Cool berry", "#A2255C"]] },
  { seasons: ["Autumn", "Winter"], options: [["Warm brick", "#B45436"], ["Cool berry", "#A2255C"]] },
];
const drapeSwatchName = ([, hex]) => colorName(hex);
const comparisonState = {
  personal: { photo: "", source: null, crop: null, request: 0, height: 32, picks: [], tiebreakPicks: [] },
  fabric: { texture: null, request: 0, source: "", colors: ["#B55C3B", "#702B49"] },
};
let comparisonMode = "personal";
const comparisonCard = $(".comparison-card");
const comparisonFile = $("#comparisonFile");
const comparisonError = $("#comparisonError");
const comparisonOptions = $$(".comparison-option");
const fabricPreviews = comparisonOptions.map(option => $("canvas", option));
const fabricSource = $("#fabricSource");
const fabricInputs = [$("#fabricLeft"), $("#fabricRight")];
const fabricSwatches = [$("#fabricLeftSwatch"), $("#fabricRightSwatch")];
const fabricHexLabels = [$("#fabricLeftHex"), $("#fabricRightHex")];

function renderComparison() {
  const personal = comparisonMode === "personal";
  const state = comparisonState[comparisonMode];
  const hasPhoto = personal ? Boolean(state.photo) : Boolean(state.texture);
  comparisonCard.dataset.mode = comparisonMode;
  $$("[data-comparison-mode]").forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.comparisonMode === comparisonMode)));
  $("#comparisonUpload").textContent = hasPhoto ? "Change photo" : personal ? "Upload a selfie" : "Upload a fabric photo";
  $("#comparisonInstructions").textContent = personal
    ? "Use a front-facing photo in daylight with your shoulders visible."
    : "Use a close-up that fills the frame with fabric, then try two colors on the texture.";
  $("#comparisonCamera").hidden = !personal;
  $("#comparisonCrop").hidden = !personal || !state.source;
  $("#comparisonRemove").hidden = !hasPhoto;
  $("#comparisonWorkspace").hidden = !hasPhoto;
  const progress = personal ? getDrapeProgress() : null;
  const finished = personal && !progress.round;
  $("#drapeSettings").hidden = !personal || finished;
  $("#drapeActions").hidden = !personal || finished;
  $("#drapeRound").hidden = !personal || finished;
  $("#comparisonPreviews").hidden = finished;
  $("#drapeResults").hidden = !finished;
  $("#fabricSettings").hidden = personal;
  $("#fabricActions").hidden = personal;
  comparisonOptions.forEach((option, i) => {
    const img = $("img", option);
    if (state.photo && img.getAttribute("src") !== state.photo) img.src = state.photo;
    if (!state.photo) img.removeAttribute("src");
    img.hidden = !personal;
    fabricPreviews[i].hidden = personal;
    $(".comparison-drape", option).hidden = !personal;
  });
  if (!hasPhoto) return;
  if (!personal) {
    renderFabricSources();
    renderFabricColors();
    return;
  }
  $("#drapeHeight").value = state.height;
  comparisonCard.style.setProperty("--drape-height", `${state.height}%`);
  if (finished) {
    renderDrapeResults(progress);
  } else {
    const { round } = progress;
    $("#drapeRound").textContent = round.seasons ? "Tiebreaker · Which color suits you better?"
      : `Round ${state.picks.length + 1} of ${drapeRounds.length} · ${round.prompt}`;
    $("#drapePrevious").disabled = !state.picks.length;
    renderComparisonColors(round.options.map(option => [drapeSwatchName(option), option[1]]));
  }
}
function renderComparisonColors(options) {
  options.forEach(([name, hex], i) => {
    const option = comparisonOptions[i];
    option.style.setProperty("--comparison-color", hex);
    option.style.setProperty("--comparison-ink", pickText(hex));
    $("figcaption", option).textContent = `${name} · ${hex}`;
  });
}

$$("[data-comparison-mode]").forEach(button => button.addEventListener("click", () => {
  if (button.dataset.comparisonMode !== comparisonMode) leavePhotoFraming();
  comparisonMode = button.dataset.comparisonMode;
  comparisonError.hidden = true;
  renderComparison();
}));
$("#comparisonUpload").addEventListener("click", () => comparisonFile.click());
comparisonFile.addEventListener("change", () => {
  const [file] = comparisonFile.files;
  comparisonFile.value = "";
  if (!file) return;
  const mode = comparisonMode, state = comparisonState[mode];
  const request = ++state.request;
  comparisonError.hidden = true;
  const showError = () => {
    if (request !== state.request || mode !== comparisonMode || view !== "compare") return;
    showComparisonError("Couldn’t open this image. Try a JPG, PNG, or WebP photo.");
  };
  if (file.type && !file.type.startsWith("image/")) { showError(); return; }
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    URL.revokeObjectURL(url);
    if (request !== state.request) return;
    if (mode === "personal") {
      openPhotoFraming(image);
      return;
    }
    try { state.texture = readPhotoTones(readPhotoPixels(image, 720)); }
    catch { showError(); return; }
    if (mode === comparisonMode && view === "compare") renderComparison();
  };
  image.onerror = () => { URL.revokeObjectURL(url); showError(); };
  image.src = url;
});
$("#comparisonRemove").addEventListener("click", () => {
  const state = comparisonState[comparisonMode];
  state.request++;
  if (comparisonMode === "personal") {
    state.photo = "";
    state.source = null;
    state.crop = null;
    resetDrapeChoices();
  } else {
    state.texture = null;
    fabricPreviews.forEach(canvas => { canvas.width = 1; canvas.height = 1; });
  }
  comparisonError.hidden = true;
  renderComparison();
  $("#comparisonUpload").focus();
});

const framingDlg = $("#framingDlg");
const framingVideo = $("#framingVideo");
const framingCanvas = $("#framingCanvas");
const framingCtx = framingCanvas.getContext("2d");
const framingZoom = $("#framingZoom");
const framingX = $("#framingX");
const framingY = $("#framingY");
const framingTake = $("#framingTake");
const framingStatus = $("#framingStatus");
const defaultCrop = { zoom: 100, x: 50, y: 50 };
let framingSession = null;
let framingDrag = null;

function showComparisonError(message) {
  comparisonError.textContent = message;
  comparisonError.hidden = false;
}
function readCrop() {
  return { zoom: framingZoom.valueAsNumber, x: framingX.valueAsNumber, y: framingY.valueAsNumber };
}
function drawFramingCrop() {
  const source = framingSession.source;
  const { zoom, x, y } = readCrop();
  const width = source.naturalWidth || source.width;
  const height = source.naturalHeight || source.height;
  const { width: outputWidth, height: outputHeight } = framingCanvas;
  const scale = Math.max(outputWidth / width, outputHeight / height) * zoom / 100;
  const cropWidth = outputWidth / scale, cropHeight = outputHeight / scale;
  const panX = Math.max(0, width - cropWidth), panY = Math.max(0, height - cropHeight);
  framingX.disabled = panX < 0.01;
  framingY.disabled = panY < 0.01;
  framingCtx.clearRect(0, 0, outputWidth, outputHeight);
  framingCtx.drawImage(source, panX * x / 100, panY * y / 100, cropWidth, cropHeight, 0, 0, outputWidth, outputHeight);
  return { panX: panX / cropWidth, panY: panY / cropHeight };
}
function setFramingMode(camera) {
  framingVideo.hidden = !camera;
  framingCanvas.hidden = camera;
  $("#framingControls").hidden = camera;
  $("#framingUse").hidden = camera;
  framingTake.hidden = !camera;
  framingTake.disabled = true;
  framingStatus.hidden = true;
  $("#framingHint").textContent = camera
    ? "Fit your head inside the oval and keep your shoulders visible below it."
    : "Drag or use the sliders to fit your head inside the oval. Keep your shoulders visible below it.";
}
function openPhotoFraming(source, crop = defaultCrop) {
  framingSession = { source };
  comparisonError.hidden = true;
  setFramingMode(false);
  framingZoom.value = crop.zoom;
  framingX.value = crop.x;
  framingY.value = crop.y;
  drawFramingCrop();
  if (!framingDlg.open) framingDlg.showModal();
}
function stopFramingCamera() {
  framingVideo.srcObject?.getTracks().forEach(track => track.stop());
  framingVideo.srcObject = null;
}
function clearFraming() {
  stopFramingCamera();
  framingSession = null;
  framingDrag = null;
  framingCtx.clearRect(0, 0, framingCanvas.width, framingCanvas.height);
}
function leavePhotoFraming() {
  comparisonState.personal.request++;
  if (framingDlg.open) framingDlg.close();
  clearFraming();
}
framingDlg.addEventListener("close", () => { if (!framingDlg.open) clearFraming(); });
window.addEventListener("pagehide", leavePhotoFraming);

$("#comparisonCrop").addEventListener("click", () => {
  const state = comparisonState.personal;
  state.request++;
  openPhotoFraming(state.source, state.crop);
});
$("#comparisonCamera").addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    showComparisonError("Live camera is unavailable here. You can take a selfie with your camera app and upload it.");
    return;
  }
  comparisonState.personal.request++;
  comparisonError.hidden = true;
  const session = {};
  framingSession = session;
  setFramingMode(true);
  framingStatus.textContent = "Waiting for camera access…";
  framingStatus.hidden = false;
  framingDlg.showModal();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    if (framingSession !== session || !framingDlg.open) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    framingVideo.srcObject = stream;
    await framingVideo.play();
    if (framingSession !== session || !framingDlg.open) return;
    framingTake.disabled = false;
    framingStatus.hidden = true;
  } catch {
    if (framingSession !== session || !framingDlg.open) return;
    stopFramingCamera();
    framingStatus.textContent = "Couldn’t start the camera. Check your camera permissions or upload a selfie.";
    framingStatus.hidden = false;
  }
});
framingTake.addEventListener("click", () => {
  const { videoWidth, videoHeight } = framingVideo;
  if (!videoWidth || !videoHeight) return;
  const scale = Math.min(1, 1600 / Math.max(videoWidth, videoHeight));
  const snapshot = document.createElement("canvas");
  snapshot.width = Math.max(1, Math.round(videoWidth * scale));
  snapshot.height = Math.max(1, Math.round(videoHeight * scale));
  const ctx = snapshot.getContext("2d");
  ctx.translate(snapshot.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(framingVideo, 0, 0, snapshot.width, snapshot.height);
  stopFramingCamera();
  openPhotoFraming(snapshot);
  $("#framingUse").focus({ preventScroll: true });
});

[framingZoom, framingX, framingY].forEach(input => input.addEventListener("input", drawFramingCrop));
framingCanvas.addEventListener("pointerdown", e => {
  if (!e.isPrimary || e.button !== 0) return;
  const { width, height } = framingCanvas.getBoundingClientRect();
  const { panX, panY } = drawFramingCrop();
  framingDrag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, crop: readCrop(), xRoom: width * panX, yRoom: height * panY };
  framingCanvas.setPointerCapture(e.pointerId);
});
framingCanvas.addEventListener("pointermove", e => {
  if (framingDrag?.id !== e.pointerId) return;
  const { startX, startY, crop, xRoom, yRoom } = framingDrag;
  if (!framingX.disabled) framingX.value = clamp(crop.x - 100 * (e.clientX - startX) / xRoom, 0, 100);
  if (!framingY.disabled) framingY.value = clamp(crop.y - 100 * (e.clientY - startY) / yRoom, 0, 100);
  drawFramingCrop();
});
framingCanvas.addEventListener("lostpointercapture", e => { if (framingDrag?.id === e.pointerId) framingDrag = null; });

$("#framingUse").addEventListener("click", () => {
  const state = comparisonState.personal;
  const { source } = framingSession;
  const crop = readCrop();
  const old = state.crop;
  if (source !== state.source || crop.zoom !== old.zoom || crop.x !== old.x || crop.y !== old.y) {
    state.source = source;
    state.crop = crop;
    state.photo = framingCanvas.toDataURL("image/jpeg", 0.94);
    state.height = 32;
    resetDrapeChoices();
    renderComparison();
  }
  framingDlg.close();
});

$("#drapeHeight").addEventListener("input", (e) => {
  comparisonState.personal.height = Number(e.target.value);
  comparisonCard.style.setProperty("--drape-height", `${e.target.value}%`);
});
$$("[data-drape-choice]").forEach(button => button.addEventListener("click", () => {
  const state = comparisonState.personal;
  const { round } = getDrapeProgress();
  if (!round) return;
  const choice = button.dataset.drapeChoice === "skip" ? null : Number(button.dataset.drapeChoice);
  if (round.seasons) {
    state.tiebreakPicks.push({ round, choice });
  } else {
    state.picks.push(choice === null ? null : round.options[choice]);
  }
  renderComparison();
  if (!getDrapeProgress().round) $("#drapeResultTitle").focus();
}));
$("#drapePrevious").addEventListener("click", () => {
  const state = comparisonState.personal;
  if (state.tiebreakPicks.length) state.tiebreakPicks.pop();
  else state.picks.pop();
  renderComparison();
});
function resetDrapeChoices() {
  comparisonState.personal.picks = [];
  comparisonState.personal.tiebreakPicks = [];
}
$("#drapeRestart").addEventListener("click", () => {
  resetDrapeChoices();
  renderComparison();
  $("[data-drape-choice]").focus();
});

function chosenDrapeColors() {
  const { picks, tiebreakPicks } = comparisonState.personal;
  const colors = picks.filter(Boolean).map(([, hex]) => hex);
  for (const { round, choice } of tiebreakPicks) {
    if (choice !== null) colors.push(round.options[choice][1]);
  }
  return [...new Set(colors)];
}
function getDrapeProgress() {
  const { picks, tiebreakPicks } = comparisonState.personal;
  if (picks.length < drapeRounds.length) return { round: drapeRounds[picks.length] };
  const counts = new Map(["Warm", "Cool", "Muted", "Bright", "Light", "Deep"].map(trait => [trait, 0]));
  for (const pick of picks) {
    if (pick) counts.set(pick[2], counts.get(pick[2]) + 1);
  }
  const scores = seasonalPalettes.map(palette => palette.traits.reduce((score, trait) => score + counts.get(trait), 0));
  const best = Math.max(...scores);
  const contenders = new Set(best ? seasonalPalettes.filter((_, i) => scores[i] === best).map(palette => palette.name) : []);
  const compared = new Set();
  for (const { round, choice } of tiebreakPicks) {
    compared.add(round);
    if (choice !== null) contenders.delete(round.seasons[1 - choice]);
  }
  const round = drapeTiebreakers.find(pair => !compared.has(pair) && pair.seasons.every(name => contenders.has(name)));
  const match = contenders.size === 1 ? seasonalPalettes.find(palette => contenders.has(palette.name)) : null;
  return { round, match, counts };
}
function renderDrapeResults({ match, counts }) {
  const { picks, tiebreakPicks } = comparisonState.personal;
  $("#drapeResultTitle").textContent = match ? `${match.name} is your closest match`
    : tiebreakPicks.length ? "No clear match yet" : "No seasonal preference yet";
  const note = $("#drapeTieNote");
  note.hidden = !tiebreakPicks.length;
  if (tiebreakPicks.length) {
    const { round, choice } = tiebreakPicks.at(-1);
    note.textContent = match ? `Your tiebreaker pick was ${drapeSwatchName(round.options[choice])}.`
      : "Your choices still fit more than one season.";
  }
  $("#drapeSummary").innerHTML = [["Warm", "Cool"], ["Muted", "Bright"], ["Light", "Deep"]]
    .map(([a, b]) => `<li>${a} ${counts.get(a)} · ${b} ${counts.get(b)}</li>`).join("");
  const reviewed = drapeRounds.map(({ options }, i) => [options, picks[i]]);
  reviewed.push(...tiebreakPicks.map(({ round, choice }) => [round.options, choice === null ? null : round.options[choice]]));
  $("#drapeReviewList").innerHTML = reviewed.map(([options, pick]) =>
    `<li>${esc(drapeSwatchName(options[0]))} or ${esc(drapeSwatchName(options[1]))} · <strong>${pick ? esc(drapeSwatchName(pick)) : "No preference"}</strong></li>`).join("");
  const chosen = chosenDrapeColors();
  $("#saveDrapeChoices").hidden = !chosen.length;
  setComparisonSaveState($("#saveDrapeChoices"), chosen, "Save chosen colors");
  const colors = match?.colors ?? [];
  renderPreviewSwatches($("#drapeResultColors"), colors, true);
  $("#saveDrapeMatch").hidden = !match;
  setComparisonSaveState($("#saveDrapeMatch"), colors, "Save suggested palette");
}

function readPhotoPixels(image, maxSize) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
  const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}
function readPhotoTones({ data, width, height }) {
  const tones = new Uint8Array(width * height);
  const opacity = new Uint8Array(tones.length);
  let total = 0, weight = 0;
  for (let i = 0, offset = 0; i < tones.length; i++, offset += 4) {
    tones[i] = Math.round(0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2]);
    opacity[i] = data[offset + 3];
    total += tones[i] * opacity[i];
    weight += opacity[i];
  }
  return { width, height, tones, opacity, midtone: weight ? total / weight : 128 };
}
function drawPhotoTint(canvas, texture, hex) {
  const { width, height, tones, opacity, midtone } = texture;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  const pixels = ctx.createImageData(width, height);
  const { data } = pixels;
  const { r, g, b } = hexToRgb(hex);
  // Use the selected color at the photo’s average brightness, then restore its shadows and highlights.
  for (let i = 0, offset = 0; i < tones.length; i++, offset += 4) {
    const shade = (tones[i] - midtone) / 255;
    const endpoint = shade < 0 ? 0 : 255;
    const amount = Math.abs(shade);
    data[offset] = r + (endpoint - r) * amount;
    data[offset + 1] = g + (endpoint - g) * amount;
    data[offset + 2] = b + (endpoint - b) * amount;
    data[offset + 3] = opacity[i];
  }
  ctx.putImageData(pixels, 0, 0);
}

function selectedFabricPalette() {
  const source = comparisonState.fabric.source;
  if (source === "current") return S.palette;
  return S.saved.find(entry => `saved-${entry.id}` === source);
}
function renderFabricSources() {
  const state = comparisonState.fabric;
  const options = ['<option value="">Custom colors</option>'];
  if (S.palette) options.push('<option value="current">Current palette</option>');
  for (const entry of S.saved) options.push(`<option value="saved-${esc(entry.id)}">${esc(entry.name)}</option>`);
  fabricSource.innerHTML = options.join("");
  if (!selectedFabricPalette()) state.source = "";
  fabricSource.value = state.source;
  const colors = selectedFabricPalette()?.colors.map(parseColor) ?? [];
  const swatches = colors.map((hex, i) => `<option value="${hex}">${i + 1} · ${hex}</option>`).join("");
  fabricSwatches.forEach(select => {
    select.hidden = !colors.length;
    select.innerHTML = '<option value="" disabled>Custom color</option>' + swatches;
  });
}
function renderFabricColors(changedIndex) {
  const { colors, texture } = comparisonState.fabric;
  colors.forEach((hex, i) => {
    fabricInputs[i].value = hex.toLowerCase();
    fabricHexLabels[i].textContent = hex;
    fabricSwatches[i].value = [...fabricSwatches[i].options].some(option => option.value === hex) ? hex : "";
    if (texture && (changedIndex === undefined || changedIndex === i)) drawPhotoTint(fabricPreviews[i], texture, hex);
  });
  renderComparisonColors(colors.map(hex => [colorName(hex), hex]));
  setComparisonSaveState($("#saveFabricPair"), [...new Set(colors)], "Save fabric palette");
}
fabricSource.addEventListener("change", () => {
  const state = comparisonState.fabric;
  state.source = fabricSource.value;
  const colors = selectedFabricPalette()?.colors.map(parseColor);
  if (colors?.length) state.colors = [colors[0], colors[1] ?? colors[0]];
  renderFabricSources();
  renderFabricColors();
});
fabricInputs.forEach((input, i) => input.addEventListener("input", () => {
  comparisonState.fabric.colors[i] = input.value.toUpperCase();
  renderFabricColors(i);
}));
fabricSwatches.forEach((select, i) => select.addEventListener("change", () => {
  if (select.value) comparisonState.fabric.colors[i] = select.value;
  renderFabricColors(i);
}));

function setComparisonSaveState(button, colors, label) {
  const saved = Boolean(findSavedPaletteByColors(colors));
  button.disabled = saved || !colors.length;
  button.textContent = saved ? "Saved ✓" : label;
}
function saveComparisonPalette(name, colors) {
  if (!colors.length || findSavedPaletteByColors(colors)) return;
  savePaletteCopy(name, colors);
  renderComparison();
  toast(`Saved “${name}” to Saved`, { action: "View", onAction: () => go("saved") });
}
$("#saveDrapeMatch").addEventListener("click", () => {
  const { match } = getDrapeProgress();
  if (match) saveComparisonPalette(`${match.name} Palette`, match.colors);
});
$("#saveDrapeChoices").addEventListener("click", () => saveComparisonPalette("Personal Color Picks", chosenDrapeColors()));
$("#saveFabricPair").addEventListener("click", () => saveComparisonPalette("Fabric Color Palette", [...new Set(comparisonState.fabric.colors)]));

/* ======================================================================
   CHECK
   ====================================================================== */
const checkList = () => (S.checkColors ?? (S.palette ? S.palette.colors : [S.base])).map(parseColor);
const checkSample = $("#checkSample");
const normalTextAA = 4.5;
const swappedCheckPairs = new Set();
let onlyPass = false;

function updateCheckSaveButton(colors) {
  const saved = Boolean(findSavedPaletteByColors(colors));
  const button = $("#chkSave");
  button.disabled = colors.length === 0;
  button.classList.toggle("saved", saved);
  $("#chkSaveLabel").textContent = saved ? "Saved ✓" : "Save as new palette";
}
$("#chkSave").addEventListener("click", () => {
  const colors = checkList();
  if (!colors.length) return;
  let entry = findSavedPaletteByColors(colors);
  if (!entry) {
    const baseName = `${colorName(colors[0])} Contrast Palette`;
    let name = baseName;
    for (let suffix = 2; S.saved.some(palette => palette.name === name); suffix++) name = `${baseName} ${suffix}`;
    entry = savePaletteCopy(name, colors);
    updateCheckSaveButton(colors);
  }
  toast(`Saved “${entry.name}” to Saved`, { action: "View", onAction: () => go("saved") });
});

const layoutRoles = [$("#layoutBackground"), $("#layoutText"), $("#layoutAccent")];
const layoutChoices = new Map();

function renderLayoutOptions(swatches) {
  $("#layoutPreview").hidden = swatches.length < 2;
  if (swatches.length < 2) return;
  const names = uniqueNames(swatches);
  const options = swatches.map((hex, i) => `<option value="${hex}">${esc(names[i])} · ${hex}</option>`).join("");
  layoutRoles.forEach(select => { select.innerHTML = options; });
  renderLayoutPreview(swatches);
}

function renderLayoutPreview(swatches) {
  const [preferredBackground, preferredText, preferredAccent] = layoutRoles.map(select => {
    const choice = layoutChoices.get(select);
    return swatches.includes(choice) ? choice : null;
  });
  const background = preferredBackground ?? swatches[0];
  const byContrast = swatches.slice().sort((a, b) => contrastRatio(background, b) - contrastRatio(background, a));
  const textColor = preferredText ?? byContrast[0];
  const accent = preferredAccent ?? byContrast.find(hex => hex !== background && hex !== textColor) ?? textColor;
  const assignments = [background, textColor, accent];
  layoutRoles.forEach((select, i) => { select.value = assignments[i]; });
  // Use whichever assigned color gives the button label better contrast against its fill.
  const buttonText = contrastRatio(accent, textColor) >= contrastRatio(accent, background) ? textColor : background;
  const example = $("#layoutExample");
  example.style.setProperty("--layout-bg", background);
  example.style.setProperty("--layout-text", textColor);
  example.style.setProperty("--layout-accent", accent);
  example.style.setProperty("--layout-button-text", buttonText);
  const checks = [
    ["Card text", textColor, background],
    ["Button label", buttonText, accent],
    ["Link text", accent, background],
  ];
  $("#layoutContrast").innerHTML = checks.map(([name, fg, bg]) => {
    const ratio = contrastRatio(fg, bg);
    const passes = ratio >= normalTextAA;
    return `<div><dt>${name}</dt><dd><span class="mono">${formatCheckRatio(ratio)}</span>
      <span class="badge ${passes ? "ok" : "bad"}">${passes ? "Pass AA" : "Below AA"}</span></dd></div>`;
  }).join("");
}

layoutRoles.forEach(select => select.addEventListener("change", () => {
  layoutChoices.set(select, select.value);
  renderLayoutPreview(checkList());
}));

function setChecks(arr, msg) {
  const prev = S.checkColors;
  S.checkColors = arr; persist(); renderCheck();
  if (msg) toast(msg, { action: "Undo", onAction: () => { S.checkColors = prev; persist(); renderCheck(); } });
}
function ratingOf(r) {
  if (r >= 7) return { k: "ok", t: "AAA", n: "Great for all text", i: "✓" };
  if (r >= normalTextAA) return { k: "ok", t: "AA", n: "Good for normal text", i: "✓" };
  if (r >= 3) return { k: "warn", t: "AA Large", n: "Big text only", i: "!" };
  return { k: "bad", t: "Fail", n: "Hard to read", i: "✕" };
}
function formatCheckRatio(ratio) {
  const rounded = ratio.toFixed(2);
  return ratio < normalTextAA && Number(rounded) === normalTextAA ? "&lt;4.50:1" : `${rounded}:1`;
}
function suggestTextColor(background, foreground, colors) {
  const { h, s, l } = rgbToHsl(hexToRgb(foreground));
  const seen = new Set(colors);
  // Try progressively larger lightness adjustments in both directions.
  for (let step = 1; step <= 512; step++) {
    const delta = step / 512;
    for (const lightness of [Math.max(0, l - delta), Math.min(1, l + delta)]) {
      const hex = hslToHex(h, s, lightness);
      if (seen.has(hex)) continue;
      seen.add(hex);
      const ratio = contrastRatio(background, hex);
      if (ratio >= normalTextAA) return { hex, ratio };
    }
  }
  return null;
}
function checkPairSwapKey(colors, indices) {
  return indices.map(i => `${i}:${colors[i]}`).join(",");
}
function checkPairIndices(card, colors) {
  const indices = card.dataset.checkPair.split("-").map(Number);
  if (swappedCheckPairs.has(checkPairSwapKey(colors, indices))) indices.reverse();
  return indices;
}
function renderCheck() {
  const colors = checkList();
  renderLayoutOptions(colors);
  updateCheckSaveButton(colors);
  $("#chkChips").innerHTML = colors.map((c, i) => `<span class="cchip"><i style="background:${c}"></i><span>${c}</span><button type="button" data-rm="${i}" aria-label="Remove ${c}">${ic("x")}</button></span>`).join("");
  $("#chkReset").disabled = S.checkColors === null;
  $("#addColorBtn").disabled = colors.length >= 10;
  $("#onlyPass").checked = onlyPass;
  const box = $("#pairs");
  if (colors.length < 2) {
    box.innerHTML = `<div class="pairs-empty"><p>Add at least one more color to compare.</p><button class="btn primary" type="button" id="emptyAdd">${ic("plus")}Add a color</button></div>`;
    return;
  }
  let pairs = [];
  for (let i = 0; i < colors.length; i++) for (let j = i + 1; j < colors.length; j++) {
    const swapped = swappedCheckPairs.has(checkPairSwapKey(colors, [i, j]));
    const [bg, fg] = swapped ? [colors[j], colors[i]] : [colors[i], colors[j]];
    pairs.push({ bg, fg, ratio: contrastRatio(bg, fg), key: `${i}-${j}` });
  }
  pairs.sort((a, b) => b.ratio - a.ratio);
  const total = pairs.length;
  if (onlyPass) pairs = pairs.filter((p) => p.ratio >= normalTextAA);
  if (!pairs.length) {
    box.innerHTML = `<div class="pairs-empty"><p>None of the ${total} pairs reach AA (4.5:1) yet.</p><button class="btn" type="button" id="showAll">Show all pairs</button></div>`;
    return;
  }
  box.innerHTML = pairs.map((p, idx) => {
    const r = ratingOf(p.ratio);
    return `<article class="pair" data-check-pair="${p.key}" tabindex="-1" aria-label="Contrast check for ${p.fg} on ${p.bg}" style="--i:${Math.min(idx, 10)}"><div class="pair-demo" style="background:${p.bg};color:${p.fg}">
      <span class="aa" aria-hidden="true">Aa</span><div class="pair-copy"><strong>Sample text</strong><small>On this background</small></div>
      <span class="pair-hex" aria-live="polite" style="color:${pickText(p.bg)}">${p.fg} on ${p.bg}</span></div>
      <div class="pair-foot"><span class="muted tiny">Contrast ratio</span><span class="ratio">${formatCheckRatio(p.ratio)}</span>
      <span class="badge ${r.k}" title="${r.n}">${r.i} ${r.t}</span><span class="muted tiny" style="flex-basis:100%">${r.n}</span>
      <button class="btn sm ghost" type="button" data-swap-check>Swap text and background</button></div>
      ${p.ratio < normalTextAA ? '<details class="pair-suggestion"><summary>Suggest a passing text color</summary><div class="suggestion-result" role="region" aria-label="Suggested text color"></div></details>' : ""}</article>`;
  }).join("");
  updateCheckSample();
}
function updateCheckSample() {
  const sample = checkSample.value.trim();
  $("#layoutExampleText").textContent = sample || "A little color goes a long way.";
  $$(".pair-copy").forEach((copy) => {
    copy.querySelector("strong").textContent = sample || "Sample text";
    const caption = copy.querySelector("small");
    if (caption) caption.hidden = Boolean(sample);
  });
}
checkSample.addEventListener("input", updateCheckSample);
$("#chkChips").addEventListener("click", (e) => {
  const b = e.target.closest("[data-rm]"); if (!b) return;
  const colors = checkList(); const [rm] = colors.splice(+b.dataset.rm, 1);
  setChecks(colors, `Removed ${rm}`);
});
$("#chkReset").addEventListener("click", () => setChecks(null, "Back to your current palette"));
function renderSuggestionImpact(colors, bgIndex, fgIndex, suggested) {
  const foreground = colors[fgIndex];
  const losing = [], gaining = [];
  colors.forEach((other, index) => {
    if (index === bgIndex || index === fgIndex) return;
    const before = contrastRatio(foreground, other);
    const after = contrastRatio(suggested, other);
    const passedBefore = before >= normalTextAA;
    if (passedBefore === (after >= normalTextAA)) return;
    const group = passedBefore ? losing : gaining;
    group.push(`<li><span class="mono">${foreground} + ${other}</span>
      <span class="mono">${formatCheckRatio(before)} → ${formatCheckRatio(after)}</span></li>`);
  });
  const groups = [["Would stop passing AA", "bad", losing], ["Would start passing AA", "ok", gaining]];
  const changes = groups.map(([label, tone, entries]) => entries.length
    ? `<div class="suggestion-impact-group"><p class="badge ${tone}">${label}</p><ul>${entries.join("")}</ul></div>` : "").join("");
  return `<div class="suggestion-impact"><p><strong>Effect on other pairs</strong></p>
    ${changes || '<p class="muted">No other pairs would change their AA status.</p>'}</div>`;
}
function renderCheckSuggestion(details, colors) {
  const result = $(".suggestion-result", details);
  const [bgIndex, fgIndex] = checkPairIndices(details.closest(".pair"), colors);
  const background = colors[bgIndex], foreground = colors[fgIndex];
  const suggestion = suggestTextColor(background, foreground, colors);
  if (!suggestion) {
    result.innerHTML = '<p class="muted tiny">No unused shade of this text color reaches AA on this background.</p>';
    return;
  }
  result.innerHTML = `<div class="suggestion-sample pair-copy" style="background:${background};color:${suggestion.hex}"><strong></strong></div>
    <div class="suggestion-values"><span class="mono">${foreground} → ${suggestion.hex}</span>
    <span>Contrast ${formatCheckRatio(contrastRatio(background, foreground))} → <strong>${formatCheckRatio(suggestion.ratio)}</strong> (AA)</span></div>
    ${renderSuggestionImpact(colors, bgIndex, fgIndex, suggestion.hex)}
    <button class="btn sm" type="button" data-apply-suggestion="${suggestion.hex}">Apply to check</button>`;
  updateCheckSample();
}
$("#pairs").addEventListener("toggle", (e) => {
  const details = e.target;
  if (details.matches(".pair-suggestion[open]") && !$(".suggestion-result", details).firstElementChild) {
    renderCheckSuggestion(details, checkList());
  }
}, true);
$("#pairs").addEventListener("click", (e) => {
  const swap = e.target.closest("[data-swap-check]");
  if (swap) {
    const card = swap.closest(".pair");
    const colors = checkList();
    const [fgIndex, bgIndex] = checkPairIndices(card, colors);
    const key = checkPairSwapKey(colors, [Math.min(bgIndex, fgIndex), Math.max(bgIndex, fgIndex)]);
    if (!swappedCheckPairs.delete(key)) swappedCheckPairs.add(key);
    const background = colors[bgIndex], foreground = colors[fgIndex];
    const demo = $(".pair-demo", card);
    demo.style.background = background;
    demo.style.color = foreground;
    const label = $(".pair-hex", demo);
    label.style.color = pickText(background);
    label.textContent = `${foreground} on ${background}`;
    card.setAttribute("aria-label", `Contrast check for ${label.textContent}`);
    const details = $(".pair-suggestion", card);
    if (details?.open) renderCheckSuggestion(details, colors);
    else if (details) $(".suggestion-result", details).replaceChildren();
    return;
  }
  const apply = e.target.closest("[data-apply-suggestion]");
  if (apply) {
    const card = apply.closest(".pair");
    const colors = checkList();
    const [bgIndex, fgIndex] = checkPairIndices(card, colors);
    colors[fgIndex] = apply.dataset.applySuggestion;
    if (fgIndex < bgIndex) swappedCheckPairs.add(checkPairSwapKey(colors, [fgIndex, bgIndex]));
    setChecks(colors, `Text color updated to ${colors[fgIndex]}`);
    $(`[data-check-pair="${card.dataset.checkPair}"]`).focus();
    return;
  }
  if (e.target.closest("#showAll")) { onlyPass = false; renderCheck(); }
  if (e.target.closest("#emptyAdd")) openAddForm();
});
$("#onlyPass").addEventListener("change", (e) => { onlyPass = e.target.checked; renderCheck(); });

function openAddForm() { $("#addForm").hidden = false; $("#chkIn").focus(); $("#addForm").scrollIntoView({ block: "center", behavior: "smooth" }); }
$("#addColorBtn").addEventListener("click", openAddForm);
$("#addCancel").addEventListener("click", () => { $("#addForm").hidden = true; $("#chkIn").value = ""; clearChkErr(); });
const clearChkErr = () => { $("#chkErr").hidden = true; $("#chkIn").removeAttribute("aria-invalid"); };
$("#chkIn").addEventListener("input", clearChkErr);
$("#addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("#chkIn").value.trim(), hex = parseColor(v);
  const fail = (m) => { $("#chkErr").textContent = m; $("#chkErr").hidden = false; $("#chkIn").setAttribute("aria-invalid", "true"); $("#chkIn").focus(); };
  if (!v) return fail("Enter a color first, like #F4A259.");
  if (!hex) return fail("That doesn’t look like a color. Try #F4A259, 244, 162, 89 or hsl(28, 89%, 64%).");
  const cur = checkList();
  if (cur.includes(hex)) return fail(`${hex} is already in this check.`);
  if (cur.length >= 10) return fail("You can compare up to 10 colors.");
  clearChkErr(); $("#chkIn").value = "";
  setChecks([...cur, hex], `Added ${hex}`);
  $("#chkIn").focus();
});
$("#usePalBtn").addEventListener("click", (e) => {
  if (!S.saved.length) { openPopover(e.currentTarget, `<p class="pop-empty">No saved palettes yet. Save one from the Palette screen and it will show up here.</p>`); return; }
  openPopover(e.currentTarget, `<p class="pop-title">Saved palettes</p>` + S.saved.map((p) =>
    `<button type="button" class="pop-item" data-usepal="${p.id}"><span>${esc(p.name)}</span><span class="mini">${p.colors.map((c) => `<i style="background:${c}"></i>`).join("")}</span></button>`).join(""));
});

/* ======================================================================
   Popover
   ====================================================================== */
const pop = $("#pop");
let popAnchor = null;
function openPopover(anchor, html) {
  if (!pop.hidden && popAnchor === anchor) { closePopover(); return; }
  pop.innerHTML = html; pop.hidden = false; popAnchor = anchor;
  const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth;
  pop.style.left = clamp(r.right - pw, 12, innerWidth - pw - 12) + "px";
  const below = r.bottom + 8, h = pop.offsetHeight;
  pop.style.top = (below + h > innerHeight - 12 ? Math.max(12, r.top - h - 8) : below) + "px";
}
function closePopover() { pop.hidden = true; popAnchor = null; }
pop.addEventListener("click", (e) => {
  const h = e.target.closest("[data-hist]");
  if (h) { applySnapshot(+h.dataset.hist); closePopover(); return; }
  const th = e.target.closest("[data-theme-set]");
  if (th) { S.theme = th.dataset.themeSet; persist(); applyTheme(); closePopover(); toast(`Appearance: ${S.theme === "system" ? "Auto" : S.theme[0].toUpperCase() + S.theme.slice(1)}`); return; }
  const u = e.target.closest("[data-usepal]");
  if (u) { const p = S.saved.find((x) => x.id === u.dataset.usepal); closePopover(); if (p) setChecks([...p.colors], `Using “${p.name}”`); }
});
document.addEventListener("click", (e) => { if (!pop.hidden && !pop.contains(e.target) && !popAnchor.contains(e.target)) closePopover(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePopover(); });
window.addEventListener("resize", closePopover);

/* ======================================================================
   Global delegation: copy buttons, go buttons, make palette
   ====================================================================== */
document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-copy]");
  if (c && !c.closest("#stripes") && c.dataset.copy) { doCopy(c.dataset.copy, c, c.dataset.copy); return; }
  const sc = e.target.closest("[data-scroll]");
  if (sc) { e.preventDefault(); scrollToSection(sc.dataset.scroll); return; }
  const soon = e.target.closest("[data-soon]");
  if (soon) { e.preventDefault(); toast(soon.dataset.soon + " Coming soon."); return; }
  const g = e.target.closest("[data-go]");
  if (g) { go(g.dataset.go); return; }
  if (e.target.closest("[data-act='new-manual']")) { newManualPalette(); return; }
  const make = e.target.closest("[data-act='make-palette']");
  if (make) {
    if (guidedIndex < 0) askMotion();
    replacePalette(() => newPalette(), "Palette ready – lock any color you love");
    if (make === guidedTarget) advanceGuidedTour("generate");
  }
});

/* ---- Build your own palette (Pick tab) ---- */
const bHist = [];           // in-memory undo stack for the builder
let bNew = -1;
const bSaved = () => S.build.length > 0 && S.saved.some((e) => e.colors.join() === S.build.join());
function bSnapshot() { bHist.push([...S.build]); if (bHist.length > 20) bHist.shift(); }
function bError(msg) { const e = $("#bErr"); e.hidden = !msg; e.textContent = msg || ""; $("#bIn").setAttribute("aria-invalid", msg ? "true" : "false"); }
function renderBuild() {
  const n = S.build.length;
  $("#bCount").textContent = `${n} of 10`;
  $("#bRow").innerHTML = S.build.map((c, i) =>
    `<div class="b-item${i === bNew ? " new" : ""}" role="listitem"><button type="button" class="b-sw" data-copy="${c}" style="background:${c}" aria-label="Copy ${c}" title="Copy ${c}"></button><button type="button" class="b-rm" data-b-rm="${i}" aria-label="Remove ${c}" title="Remove">${ic("x")}</button><span class="b-hex">${c}</span></div>`).join("");
  bNew = -1;
  $("#bEmpty").hidden = n > 0;
  $("#bUndo").disabled = bHist.length === 0;
  $("#bReset").disabled = n === 0;
  $("#bSave").disabled = n === 0;
  $("#bSave").classList.toggle("saved", bSaved());
  $("#bSaveLbl").textContent = bSaved() ? "Saved ✓" : "Save";
  $("#bVision").disabled = n === 0;
  $("#bCheck").disabled = n < 2;
  $("#bHint").textContent = n === 1 ? "Add one more color to check contrast." : "";
  const full = n >= 10;
  $("#bIn").disabled = full; $("#bForm .btn.primary").disabled = full; $("#bPicked").disabled = full; $("#bChoose").disabled = full;
}
function buildColorError(hex) {
  if (S.build.length >= 10) return "A palette can have up to 10 colors.";
  if (S.build.includes(hex)) return `${hex} is already in your palette.`;
  return "";
}
function addBuild(hex) {
  const error = buildColorError(hex);
  if (error) { bError(error); return false; }
  bSnapshot(); S.build.push(hex); bNew = S.build.length - 1; bError(""); persist(); renderBuild(); return true;
}
$("#bForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("#bIn").value.trim();
  if (!v) { bError("Type a color first, like #FF909E or 255, 144, 158."); return; }
  const hex = parseColor(v);
  if (!hex) { bError("That doesn't look like a color. Try #FF909E or 255, 144, 158."); return; }
  if (addBuild(hex)) { $("#bIn").value = ""; $("#bIn").focus(); }
});
$("#bIn").addEventListener("input", () => bError(""));
$("#bPicked").addEventListener("click", () => addBuild(S.base));
$("#bChoose").addEventListener("click", () => openColorDialog({ type: "build" }));
$("#bRow").addEventListener("click", (e) => {
  const rm = e.target.closest("[data-b-rm]"); if (!rm) return;
  const i = +rm.dataset.bRm, [gone] = S.build.slice(i, i + 1);
  bSnapshot(); S.build.splice(i, 1); persist(); renderBuild();
  toast(`Removed ${gone}`, { action: "Undo", onAction: bUndo });
});
function bUndo() { if (!bHist.length) return; S.build = bHist.pop(); bError(""); persist(); renderBuild(); }
$("#bUndo").addEventListener("click", bUndo);
$("#bReset").addEventListener("click", () => {
  if (!S.build.length) return;
  bSnapshot(); S.build = []; persist(); renderBuild();
  toast("Palette reset", { action: "Undo", onAction: bUndo });
});
$("#bSave").addEventListener("click", () => {
  if (!S.build.length) return;
  const colors = [...S.build];
  const name = autoName(colors[0]);
  if (!bSaved()) { savePaletteCopy(name, colors); renderBuild(); renderSaved(); }
  toast(`Saved “${S.saved.find((e) => e.colors.join() === colors.join()).name}” to Saved`, { action: "View", onAction: () => go("saved") });
});
$("#bCheck").addEventListener("click", () => { if (S.build.length < 2) return; S.checkColors = [...S.build]; persist(); go("check"); });
$("#bVision").addEventListener("click", () => { if (!S.build.length) return; visionColors = [...S.build]; renderVision(); $("#visionDlg").showModal(); });
renderBuild();

/* ======================================================================
   Theme + offline support
   ====================================================================== */
function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
  const ico = { light: "sun", dark: "moon", system: "monitor" }[S.theme];
  $("#themeCycle").innerHTML = ic(ico);
  $("#themeCycle").setAttribute("aria-label", `Appearance: ${S.theme === "system" ? "Auto" : S.theme}. Tap to change.`);
  requestAnimationFrame(() => {
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    $("meta[name=theme-color]").setAttribute("content", bg);
  });
}
$("#themeCycle").setAttribute("aria-haspopup", "true");
$("#themeCycle").addEventListener("click", (e) => {
  const opts = [["light", "Light", "sun"], ["dark", "Dark", "moon"], ["system", "Auto (match my device)", "monitor"]];
  openPopover(e.currentTarget, `<p class="pop-title">Appearance</p>` + opts.map(([k, l, i]) =>
    `<button type="button" class="pop-item" data-theme-set="${k}" ${S.theme === k ? 'aria-current="true"' : ""}><span class="row">${ic(i)}${l}${S.theme === k ? " ✓" : ""}</span></button>`).join(""));
});
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);

if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  const serviceWorker = navigator.serviceWorker;
  let controller = serviceWorker.controller;
  let updateReady = false;

  const showUpdate = () => {
    if (!updateReady || document.visibilityState !== "visible") return;
    updateReady = false;
    if (view === "home" && window.scrollY === 0 && !$("dialog[open]")) {
      location.reload();
      return;
    }
    toast("ChromaView update ready", { action: "Reload", onAction: () => location.reload() });
  };

  serviceWorker.addEventListener("controllerchange", () => {
    const next = serviceWorker.controller;
    if (controller && next && controller !== next) updateReady = true;
    controller = next;
    showUpdate();
  });
  const registration = serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => null);
  const checkForUpdate = () => {
    if (document.visibilityState !== "visible") return;
    showUpdate();
    registration.then(worker => worker?.update()).catch(() => {});
  };
  document.addEventListener("visibilitychange", checkForUpdate);
  window.addEventListener("pageshow", event => { if (event.persisted) checkForUpdate(); });
}

/* Install-on-this-device button (shown only when the browser offers it) */
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; $("#installBtn").hidden = false; });
$("#installBtn").addEventListener("click", async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  try { await deferredInstall.userChoice; } catch { /* ignore */ }
  deferredInstall = null; $("#installBtn").hidden = true;
});
window.addEventListener("appinstalled", () => { $("#installBtn").hidden = true; toast("ChromaView is installed"); });

/* Scroll reveal: landing sections and cards fade up as they come into view */
(function () {
  const items = $$(".reveal, .stagger");
  if (!("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("in")); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  items.forEach((el) => io.observe(el));
})();

/* ======================================================================
   Boot
   ====================================================================== */
loadState();
harmonyPickers.forEach(select => { select.value = S.harmony; });
pick = rgbToHsv(hexToRgb(S.base));
buildNav();
applyTheme();
window.addEventListener("hashchange", route);
route();
document.documentElement.classList.remove("booting", "cold-launch");
showWelcome();
})();
