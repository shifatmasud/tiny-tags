(function(w){
const activeArtStages = new Set();
let artRafId = null;
function rr(ctx, x, y, w, h, r) {
ctx.beginPath();
ctx.roundRect(x, y, w, h, r);
}
function drawStudioBackdrop(ctx, w, h, c0, c1, c2, glowX, glowY, glowCol, px, py) {
const bg = ctx.createRadialGradient(w * (0.5 + px * 0.08), h * (0.36 + py * 0.08), w * 0.04, w * 0.5, h * 0.5, w * 0.85);
bg.addColorStop(0, c0);
bg.addColorStop(0.55, c1);
bg.addColorStop(1, c2);
ctx.fillStyle = bg;
ctx.fillRect(0, 0, w, h);
const gl = ctx.createRadialGradient(glowX - px * 14, glowY - py * 10, 4, glowX - px * 14, glowY - py * 10, w * 0.44);
gl.addColorStop(0, glowCol);
gl.addColorStop(1, 'rgba(0,0,0,0)');
ctx.fillStyle = gl;
ctx.fillRect(0, 0, w, h);
ctx.save();
ctx.strokeStyle = 'rgba(255,255,255,0.045)';
ctx.lineWidth = 1;
const step = 28;
const ox = (-px * 4) % step;
const oy = (-py * 4) % step;
for (let x = ox; x < w; x += step) {
ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
}
for (let y = oy; y < h; y += step) {
ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
}
ctx.restore();
}
function drawGlassBox(ctx, x, y, w, h, r, cTop, cBot, rimCol, shadowAlpha) {
ctx.save();
ctx.shadowColor = 'rgba(0,0,0,' + (shadowAlpha || 0.45) + ')';
ctx.shadowBlur = 22;
ctx.shadowOffsetY = 12;
const grad = ctx.createLinearGradient(x, y, x + w, y + h);
grad.addColorStop(0, cTop);
grad.addColorStop(1, cBot);
rr(ctx, x, y, w, h, r);
ctx.fillStyle = grad;
ctx.fill();
ctx.restore();
ctx.save();
rr(ctx, x, y, w, h, r);
ctx.clip();
const sheen = ctx.createLinearGradient(x, y, x, y + h * 0.55);
sheen.addColorStop(0, 'rgba(255,255,255,0.42)');
sheen.addColorStop(0.45, 'rgba(255,255,255,0.06)');
sheen.addColorStop(1, 'rgba(255,255,255,0)');
ctx.fillStyle = sheen;
ctx.fillRect(x, y, w, h * 0.6);
ctx.restore();
ctx.save();
rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
const rim = ctx.createLinearGradient(x, y, x + w, y + h);
rim.addColorStop(0, rimCol || 'rgba(255,255,255,0.65)');
rim.addColorStop(0.5, 'rgba(255,255,255,0.14)');
rim.addColorStop(1, 'rgba(255,255,255,0.32)');
ctx.strokeStyle = rim;
ctx.lineWidth = 1.25;
ctx.stroke();
ctx.restore();
}
function drawLuminousOrb(ctx, cx, cy, r, cCore, cMid, cEdge, glowCol) {
ctx.save();
const aura = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.4);
aura.addColorStop(0, glowCol);
aura.addColorStop(1, 'rgba(0,0,0,0)');
ctx.fillStyle = aura;
ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2); ctx.fill();
ctx.shadowColor = 'rgba(0,0,0,0.48)';
ctx.shadowBlur = 20;
ctx.shadowOffsetY = 10;
const sp = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.34, r * 0.08, cx, cy, r);
sp.addColorStop(0, cCore);
sp.addColorStop(0.48, cMid);
sp.addColorStop(1, cEdge);
ctx.fillStyle = sp;
ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
ctx.restore();
ctx.save();
ctx.fillStyle = 'rgba(255,255,255,0.78)';
ctx.beginPath();
ctx.ellipse(cx - r * 0.3, cy - r * 0.32, r * 0.24, r * 0.13, -0.6, 0, Math.PI * 2);
ctx.fill();
ctx.strokeStyle = 'rgba(255,255,255,0.38)';
ctx.lineWidth = 1.4;
ctx.beginPath();
ctx.arc(cx, cy, r - 0.7, 0.35, 2.3);
ctx.stroke();
ctx.restore();
}
function drawTagArt(ctx, w, h, id, t, px, py) {
const cx = w * 0.5;
const cy = h * 0.5;
const mx = px * 10;
const my = py * 7;
switch (id) {
case 'IPOS': {
drawStudioBackdrop(ctx, w, h, '#172E6E', '#0A1432', '#040814', cx + mx, cy + my, 'rgba(56,189,248,0.28)', px, py);
const bw = w * 0.165, bh = h * 0.34, gap = w * 0.048;
const totalW = bw * 4 + gap * 3;
const startX = (w - totalW) * 0.5;
const by = cy - bh * 0.5;
const busGrad = ctx.createLinearGradient(startX, cy, startX + totalW, cy);
busGrad.addColorStop(0, 'rgba(56,189,248,0.15)');
busGrad.addColorStop(0.5, 'rgba(103,232,249,0.75)');
busGrad.addColorStop(1, 'rgba(99,102,241,0.25)');
ctx.fillStyle = busGrad;
rr(ctx, startX + bw * 0.5, cy - 3 + my * 0.3, totalW - bw, 6, 3);
ctx.fill();
const wave = (Math.sin(t * 1.15 - Math.PI / 2) + 1) * 0.5;
const pos = wave * 3;
for (let i = 0; i < 4; i++) {
const x = startX + i * (bw + gap) + mx * 0.35;
const prox = Math.max(0, 1 - Math.abs(pos - i));
const lift = -prox * 7;
drawGlassBox(ctx, x, by + lift + my * 0.35, bw, bh, 14,
'rgba(56,189,248,' + (0.14 + prox * 0.28).toFixed(2) + ')',
'rgba(30,64,175,' + (0.28 + prox * 0.3).toFixed(2) + ')',
'rgba(186,230,253,' + (0.32 + prox * 0.55).toFixed(2) + ')', 0.45);
}
const orbX = startX + bw * 0.5 + pos * (bw + gap) + mx * 0.85;
drawLuminousOrb(ctx, orbX, cy - 4 + my * 0.75, Math.min(bw, bh) * 0.34, '#FFFFFF', '#38BDF8', '#1D4ED8', 'rgba(56,189,248,0.58)');
break;
}
case 'RE': {
drawStudioBackdrop(ctx, w, h, '#3B1178', '#170833', '#070312', cx, cy, 'rgba(236,72,153,0.34)', px, py);
const spread = 24 + Math.sin(t * 1.3) * 14 + py * 8;
const drawIsoPlate = (offsetY, fillA, fillB, rim) => {
ctx.save();
ctx.translate(cx + mx * (offsetY === 0 ? 0.8 : 0.4), cy + offsetY + my * 0.4);
ctx.beginPath();
ctx.moveTo(0, -28); ctx.lineTo(74, 0); ctx.lineTo(0, 28); ctx.lineTo(-74, 0); ctx.closePath();
ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 10;
const g = ctx.createLinearGradient(-74, -28, 74, 28);
g.addColorStop(0, fillA); g.addColorStop(1, fillB);
ctx.fillStyle = g; ctx.fill();
ctx.strokeStyle = rim; ctx.lineWidth = 1.3; ctx.stroke();
ctx.restore();
};
drawIsoPlate(spread, 'rgba(139,92,246,0.28)', 'rgba(88,28,135,0.45)', 'rgba(216,180,254,0.45)');
drawLuminousOrb(ctx, cx + mx * 0.9, cy + my * 0.8, 20, '#FFF1F2', '#F472B6', '#9333EA', 'rgba(244,114,182,0.65)');
drawIsoPlate(-spread, 'rgba(192,132,252,0.34)', 'rgba(124,58,237,0.25)', 'rgba(255,255,255,0.65)');
break;
}
case 'ELI5': {
drawStudioBackdrop(ctx, w, h, '#92400E', '#451A03', '#160801', cx, cy, 'rgba(251,191,36,0.42)', px, py);
const breath = Math.sin(t * 1.25);
[74 + breath * 5, 50 - breath * 4].forEach((rad, idx) => {
ctx.save();
ctx.translate(cx + mx * (0.3 + idx * 0.25), cy + my * (0.3 + idx * 0.25));
const rg = ctx.createLinearGradient(-rad, -rad, rad, rad);
rg.addColorStop(0, 'rgba(254,240,138,0.52)');
rg.addColorStop(1, 'rgba(245,158,11,0.12)');
ctx.fillStyle = rg;
ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = 'rgba(255,251,235,0.45)'; ctx.lineWidth = 1.25; ctx.stroke();
ctx.restore();
});
drawLuminousOrb(ctx, cx + mx * 0.95, cy + my * 0.85, 26, '#FFFFFF', '#FDE047', '#EA580C', 'rgba(253,224,71,0.72)');
break;
}
case 'TLDR': {
drawStudioBackdrop(ctx, w, h, '#065F46', '#042F2E', '#021614', cx, cy, 'rgba(52,211,153,0.34)', px, py);
const comp = (Math.sin(t * 1.25) + 1) * 0.5; // 0..1
const sep = 18 + comp * 24;
const bw = w * 0.62;
drawGlassBox(ctx, cx - bw * 0.45 + mx * 0.35, cy - sep - 12 + my * 0.35, bw * 0.9, 14, 7, 'rgba(167,243,208,0.28)', 'rgba(16,185,129,0.16)', 'rgba(209,250,229,0.4)', 0.3);
drawGlassBox(ctx, cx - bw * 0.38 + mx * 0.35, cy + sep - 2 + my * 0.35, bw * 0.76, 14, 7, 'rgba(167,243,208,0.28)', 'rgba(16,185,129,0.16)', 'rgba(209,250,229,0.4)', 0.3);
drawGlassBox(ctx, cx - bw * 0.5 + mx * 0.85, cy - 15 + my * 0.75, bw, 30, 15, '#6EE7B7', '#059669', 'rgba(255,255,255,0.82)', 0.52);
break;
}
case 'TOC': {
drawStudioBackdrop(ctx, w, h, '#2E2A85', '#151342', '#08071C', cx - 30, cy, 'rgba(129,140,248,0.34)', px, py);
const rows = [
{ x: 0.28, w: 0.48 },
{ x: 0.35, w: 0.38 },
{ x: 0.35, w: 0.30 },
{ x: 0.28, w: 0.44 }
];
const wave = (Math.sin(t * 1.15 - Math.PI / 2) + 1) * 0.5;
const activeRow = wave * 3;
const topY = cy - 48;
rows.forEach((r, i) => {
const prox = Math.max(0, 1 - Math.abs(activeRow - i));
const ry = topY + i * 28 + my * 0.4;
drawGlassBox(ctx, w * r.x + mx * (0.4 + prox * 0.45), ry, w * r.w, 18, 9,
'rgba(199,210,254,' + (0.2 + prox * 0.52).toFixed(2) + ')',
'rgba(99,102,241,' + (0.22 + prox * 0.45).toFixed(2) + ')',
'rgba(255,255,255,' + (0.25 + prox * 0.65).toFixed(2) + ')', 0.4);
});
const indY = topY + activeRow * 28 + 9 + my * 0.8;
drawLuminousOrb(ctx, w * 0.20 + mx * 0.9, indY, 11, '#FFFFFF', '#38BDF8', '#4F46E5', 'rgba(56,189,248,0.7)');
break;
}
case 'WDYM': {
drawStudioBackdrop(ctx, w, h, '#0E6278', '#082F49', '#031320', cx, cy, 'rgba(34,211,238,0.32)', px, py);
const drift = Math.sin(t * 1.2) * 16;
drawLuminousOrb(ctx, cx - 28 + drift + mx * 0.45, cy + my * 0.45, 42, 'rgba(207,250,254,0.82)', 'rgba(6,182,212,0.55)', 'rgba(8,145,178,0.22)', 'rgba(34,211,238,0.42)');
drawLuminousOrb(ctx, cx + 28 - drift + mx * 0.75, cy + my * 0.75, 42, 'rgba(254,240,138,0.9)', 'rgba(249,115,22,0.68)', 'rgba(225,29,72,0.28)', 'rgba(251,146,60,0.48)');
drawLuminousOrb(ctx, cx + mx * 1.0, cy + my * 0.9, 13, '#FFFFFF', '#FFF7ED', '#38BDF8', 'rgba(255,255,255,0.85)');
break;
}
case 'RCA': {
drawStudioBackdrop(ctx, w, h, '#7F1D1D', '#3B0808', '#140202', cx, cy + 32, 'rgba(244,63,94,0.45)', px, py);
const nodes = [cx - 66, cx, cx + 66];
ctx.save();
ctx.strokeStyle = 'rgba(253,164,175,0.42)';
ctx.lineWidth = 3;
nodes.forEach(nx => {
ctx.beginPath();
ctx.moveTo(nx + mx * 0.35, 44 + my * 0.35);
ctx.quadraticCurveTo(nx + mx * 0.35, cy, cx + mx * 0.8, cy + 38 + my * 0.75);
ctx.stroke();
drawGlassBox(ctx, nx - 18 + mx * 0.35, 34 + my * 0.35, 36, 16, 8, 'rgba(254,205,211,0.38)', 'rgba(225,29,72,0.25)', 'rgba(255,241,242,0.55)', 0.3);
});
ctx.restore();
const pulse = (Math.sin(t * 1.6 - Math.PI / 2) + 1) * 0.5;
const ty = 46 + pulse * (cy + 34 - 46);
drawLuminousOrb(ctx, cx + mx * 0.7, ty + my * 0.6, 7, '#FFFFFF', '#FDA4AF', '#E11D48', 'rgba(251,113,133,0.75)');
drawLuminousOrb(ctx, cx + mx * 0.95, cy + 38 + my * 0.85, 25 + Math.sin(t * 1.6) * 2.5, '#FFF1F2', '#FB7185', '#BE123C', 'rgba(244,63,94,0.75)');
break;
}
case 'MCDA': {
drawStudioBackdrop(ctx, w, h, '#115E59', '#0B3533', '#031717', cx + 20, cy, 'rgba(45,212,191,0.3)', px, py);
const trackW = w * 0.64;
const leftX = (w - trackW) * 0.5;
const s1 = 0.72 + Math.sin(t * 1.1) * 0.16 + px * 0.08;
const s2 = 0.58 + Math.sin(t * 1.1 + 2.1) * 0.18 - px * 0.06;
const s3 = 0.48 + Math.sin(t * 1.1 + 4.2) * 0.14 + px * 0.04;
const bars = [
{ y: cy - 42, f: s1, c0: '#5EEAD4', c1: '#0284C7' },
{ y: cy - 10, f: s2, c0: '#FDE047', c1: '#EA580C' },
{ y: cy + 22, f: s3, c0: '#F472B6', c1: '#7C3AED' }
];
bars.forEach(b => {
drawGlassBox(ctx, leftX + mx * 0.35, b.y + my * 0.35, trackW, 20, 10, 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.18)', 0.25);
drawGlassBox(ctx, leftX + mx * 0.75, b.y + my * 0.7, trackW * Math.max(0.22, Math.min(0.98, b.f)), 20, 10, b.c0, b.c1, 'rgba(255,255,255,0.75)', 0.45);
});
break;
}
case 'SOTA': {
drawStudioBackdrop(ctx, w, h, '#7C2D12', '#3B1206', '#140602', cx + 52, cy - 28, 'rgba(251,146,60,0.42)', px, py);
const heights = [36, 58, 82, 114];
const bw = 34, gap = 16;
const startX = cx - (bw * 4 + gap * 3) * 0.5;
const baseY = h * 0.78;
heights.forEach((bh, i) => {
const isPeak = i === 3;
const x = startX + i * (bw + gap) + mx * (0.35 + i * 0.14);
const y = baseY - bh + my * (0.35 + i * 0.12);
drawGlassBox(ctx, x, y, bw, bh, 10,
isPeak ? '#FDE047' : 'rgba(253,186,116,' + (0.22 + i * 0.12).toFixed(2) + ')',
isPeak ? '#EA580C' : 'rgba(154,52,18,0.45)',
isPeak ? 'rgba(255,255,255,0.88)' : 'rgba(254,215,170,0.4)', 0.5);
});
const climb = (Math.sin(t * 1.25 - Math.PI / 2) + 1) * 0.5;
const bx = startX + bw * 0.5 + climb * (bw + gap) * 3 + mx * 0.9;
const by = baseY - (36 + climb * 78) - 14 + my * 0.85;
drawLuminousOrb(ctx, bx, by, 10, '#FFFFFF', '#FEF08A', '#F97316', 'rgba(253,224,71,0.8)');
break;
}
case 'OKR': {
drawStudioBackdrop(ctx, w, h, '#831843', '#3D071E', '#14020B', cx + 56, cy, 'rgba(244,63,94,0.42)', px, py);
const p1 = 0.45 + (Math.sin(t * 1.2) + 1) * 0.25;
const p2 = 0.35 + (Math.sin(t * 1.2 + 1.5) + 1) * 0.3;
drawGlassBox(ctx, 44 + mx * 0.35, cy - 30 + my * 0.35, 134, 18, 9, 'rgba(251,207,232,0.16)', 'rgba(157,23,77,0.2)', 'rgba(255,255,255,0.2)', 0.3);
drawGlassBox(ctx, 44 + mx * 0.7, cy - 30 + my * 0.65, 134 * p1, 18, 9, '#F9A8D4', '#E11D48', 'rgba(255,255,255,0.75)', 0.45);
drawGlassBox(ctx, 44 + mx * 0.35, cy + 12 + my * 0.35, 134, 18, 9, 'rgba(251,207,232,0.16)', 'rgba(157,23,77,0.2)', 'rgba(255,255,255,0.2)', 0.3);
drawGlassBox(ctx, 44 + mx * 0.7, cy + 12 + my * 0.65, 134 * p2, 18, 9, '#FDE047', '#F43F5E', 'rgba(255,255,255,0.75)', 0.45);
drawLuminousOrb(ctx, cx + 68 + mx * 0.95, cy + my * 0.85, 30, '#FFFBEB', '#FB7185', '#BE123C', 'rgba(244,63,94,0.72)');
drawLuminousOrb(ctx, cx + 68 + mx * 1.05, cy + my * 0.95, 10, '#FFFFFF', '#FEF08A', '#F59E0B', 'rgba(255,255,255,0.6)');
break;
}
case 'ADR': {
drawStudioBackdrop(ctx, w, h, '#2E2A85', '#151342', '#07061A', cx + 36, cy, 'rgba(74,222,128,0.34)', px, py);
const railW = w * 0.64, leftX = (w - railW) * 0.5;
drawGlassBox(ctx, leftX + mx * 0.35, cy - 34 + my * 0.35, railW, 28, 14, 'rgba(199,210,254,0.18)', 'rgba(67,56,202,0.2)', 'rgba(255,255,255,0.28)', 0.35);
drawGlassBox(ctx, leftX + mx * 0.35, cy + 8 + my * 0.35, railW, 28, 14, 'rgba(199,210,254,0.18)', 'rgba(67,56,202,0.2)', 'rgba(255,255,255,0.28)', 0.35);
const sw = (Math.sin(t * 1.1) + 1) * 0.5;
const sy = cy - 34 + sw * 42 + my * 0.8;
drawGlassBox(ctx, cx - 2 + mx * 0.9, sy, railW * 0.52, 28, 14, '#BEF264', '#16A34A', 'rgba(255,255,255,0.88)', 0.52);
drawLuminousOrb(ctx, cx - 2 + railW * 0.52 - 14 + mx * 0.95, sy + 14, 7, '#FFFFFF', '#DCFCE7', '#22C55E', 'rgba(134,239,172,0.8)');
break;
}
case 'PRD':
default: {
drawStudioBackdrop(ctx, w, h, '#1D4ED8', '#172554', '#070E26', cx, cy, 'rgba(56,189,248,0.34)', px, py);
const sep = (Math.sin(t * 1.25) + 1) * 0.5 * 12;
const bw = 78, bh = 44;
drawGlassBox(ctx, cx - bw - 6 - sep + mx * 0.85, cy - bh - 6 + my * 0.8, bw, bh, 14, '#38BDF8', '#4F46E5', 'rgba(255,255,255,0.82)', 0.5);
drawGlassBox(ctx, cx + 6 + sep + mx * 0.45, cy - bh - 6 + my * 0.45, bw, bh, 14, 'rgba(255,255,255,0.24)', 'rgba(148,163,184,0.12)', 'rgba(255,255,255,0.45)', 0.35);
drawGlassBox(ctx, cx - bw - 6 - sep + mx * 0.45, cy + 6 + my * 0.45, bw, bh, 14, 'rgba(255,255,255,0.24)', 'rgba(148,163,184,0.12)', 'rgba(255,255,255,0.45)', 0.35);
drawGlassBox(ctx, cx + 6 + sep + mx * 0.85, cy + 6 + my * 0.8, bw, bh, 14, '#FB923C', '#E11D48', 'rgba(255,255,255,0.82)', 0.5);
break;
}
}
}
function createArtStageCanvas(tagId) {
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-hidden', 'true');
const entry = {
canvas: canvas,
tagId: tagId,
tx: 0, ty: 0,
px: 0, py: 0,
phaseOffset: (tagId.charCodeAt(0) + tagId.length * 13) * 0.35
};
canvas._artEntry = entry;
activeArtStages.add(entry);
startArtLoop();
return canvas;
}
function startArtLoop() {
if (artRafId) return;
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function tick(now) {
const t = reduced ? 0.6 : now * 0.001;
activeArtStages.forEach(function (entry) {
if (!document.body.contains(entry.canvas)) {
activeArtStages.delete(entry);
return;
}
const rect = entry.canvas.getBoundingClientRect();
if (rect.width < 4 || rect.height < 4) return;
const dpr = Math.min(window.devicePixelRatio || 1, 2);
const cw = Math.round(rect.width * dpr);
const ch = Math.round(rect.height * dpr);
if (entry.canvas.width !== cw || entry.canvas.height !== ch) {
entry.canvas.width = cw;
entry.canvas.height = ch;
}
entry.px += (entry.tx - entry.px) * 0.1;
entry.py += (entry.ty - entry.py) * 0.1;
const ctx = entry.canvas.getContext('2d');
ctx.save();
ctx.scale(dpr, dpr);
drawTagArt(ctx, rect.width, rect.height, entry.tagId, t + entry.phaseOffset, entry.px, entry.py);
ctx.restore();
});
if (activeArtStages.size > 0) {
artRafId = requestAnimationFrame(tick);
} else {
artRafId = null;
}
}
artRafId = requestAnimationFrame(tick);
}
function mountArtStage(stageEl, tagId, onActivate) {
stageEl.innerHTML = '';
const canvas = createArtStageCanvas(tagId);
stageEl.appendChild(canvas);
let touchStartX = 0;
let touchStartY = 0;
let touchIntent = null; // null | 'scrub' | 'scroll'
let didScrub = false;
function updateCoords(clientX, clientY) {
const rect = stageEl.getBoundingClientRect();
if (rect.width < 1 || rect.height < 1) return;
const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width - 0.5) * 2));
const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height - 0.5) * 2));
canvas._artEntry.tx = nx;
canvas._artEntry.ty = ny;
}
stageEl.onpointermove = function (e) {
if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
updateCoords(e.clientX, e.clientY);
}
};
stageEl.onpointerleave = function (e) {
if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
canvas._artEntry.tx = 0;
canvas._artEntry.ty = 0;
}
};
stageEl.addEventListener('touchstart', function (e) {
if (!e.touches || !e.touches.length) return;
touchStartX = e.touches[0].clientX;
touchStartY = e.touches[0].clientY;
touchIntent = null;
didScrub = false;
}, { passive: true });
stageEl.addEventListener('touchmove', function (e) {
if (!e.touches || !e.touches.length) return;
const t0 = e.touches[0];
const dx = t0.clientX - touchStartX;
const dy = t0.clientY - touchStartY;
if (!touchIntent) {
if (Math.hypot(dx, dy) < 6) return;
touchIntent = Math.abs(dx) > Math.abs(dy) ? 'scrub' : 'scroll';
}
if (touchIntent === 'scrub') {
e.preventDefault();
didScrub = true;
updateCoords(t0.clientX, t0.clientY);
}
}, { passive: false });
function endTouch() {
touchIntent = null;
canvas._artEntry.tx = 0;
canvas._artEntry.ty = 0;
}
stageEl.addEventListener('touchend', endTouch, { passive: true });
stageEl.addEventListener('touchcancel', endTouch, { passive: true });
stageEl.onclick = function () {
if (didScrub) {
didScrub = false;
return;
}
window.TinySound && window.TinySound.kinetic();
if (onActivate) onActivate();
};
}
function prewarmAllStages() {
activeArtStages.forEach(function (entry) {
const rect = entry.canvas.getBoundingClientRect();
const w = rect.width > 4 ? rect.width : 320;
const h = rect.height > 4 ? rect.height : 200;
const dpr = Math.min(window.devicePixelRatio || 1, 2);
entry.canvas.width = Math.round(w * dpr);
entry.canvas.height = Math.round(h * dpr);
const ctx = entry.canvas.getContext('2d');
ctx.save();
ctx.scale(dpr, dpr);
drawTagArt(ctx, w, h, entry.tagId, entry.phaseOffset, 0, 0);
ctx.restore();
});
}

w.TinyArt = { mountArtStage, prewarmAllStages };
})(window);
