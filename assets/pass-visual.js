/* Spectria — arte lisa do Passe de Temporada, sem pixel art.
 * Único por contrato+número: constelação, aurora, acessório e assinatura
 * luminosa mudam deterministicamente, sem prejudicar a leitura. */
(function (global) {
  "use strict";
  var VERSION = "pass-visual-v2-smooth";
  var THEMES = [
    { name: "Aurora Violeta", a: "#7c3aed", b: "#c084fc", c: "#67e8f9", gem: "#a855f7" },
    { name: "Noite Turquesa", a: "#0e7490", b: "#67e8f9", c: "#c084fc", gem: "#22d3ee" },
    { name: "Crepúsculo Rosa", a: "#be185d", b: "#f9a8d4", c: "#a78bfa", gem: "#ec4899" },
    { name: "Jardim Esmeralda", a: "#047857", b: "#6ee7b7", c: "#67e8f9", gem: "#10b981" },
    { name: "Reino Dourado", a: "#b45309", b: "#fcd34d", c: "#f0abfc", gem: "#f59e0b" }
  ];
  var ACCESSORIES = ["estrela", "lua", "coroa", "gema", "laço"];
  function norm(input) {
    input = input || {};
    var c = String(input.contract || "").trim().toLowerCase();
    return {
      chainId: Number(input.chainId) || 202601,
      contract: /^0x[0-9a-f]{40}$/.test(c) ? c : "0x0000000000000000000000000000000000000000",
      tokenId: String(input.tokenId == null ? 1 : input.tokenId),
      season: Math.max(1, Math.round(Number(input.season) || 1)),
      active: input.active !== false
    };
  }
  function seedText(t) { return [VERSION, t.chainId, t.contract, t.tokenId, t.season].join(":"); }
  function hash(str, seed) {
    var h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return [h2 >>> 0, h1 >>> 0];
  }
  function rngFrom(text) {
    var a = hash(text, 7)[0];
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function traitsFor(input) {
    var t = norm(input), rng = rngFrom(seedText(t));
    return {
      input: t,
      theme: THEMES[Math.floor(rng() * THEMES.length)],
      accessory: ACCESSORIES[Math.floor(rng() * ACCESSORIES.length)],
      fingerprint: hash(seedText(t), 13).map(function (n) { return n.toString(16).padStart(8, "0"); }).join(""),
      version: VERSION
    };
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function star(ctx, x, y, r, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var ang = i * Math.PI / 4 - Math.PI / 2, rad = i % 2 ? r * .32 : r;
      var px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function gem(ctx, x, y, w, h, color) {
    var g = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
    g.addColorStop(0, "#ffffff"); g.addColorStop(.28, color); g.addColorStop(1, "#3b0764");
    ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 24; ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y - h / 2); ctx.lineTo(x + w / 2, y - h * .08);
    ctx.lineTo(x, y + h / 2); ctx.lineTo(x - w / 2, y - h * .08); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - w / 2, y - h * .08); ctx.lineTo(x + w / 2, y - h * .08);
    ctx.moveTo(x, y - h / 2); ctx.lineTo(x, y + h / 2);
    ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.stroke(); ctx.restore();
  }
  function drawGhost(ctx, x, y, s, tr) {
    var theme = tr.theme;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    var aura = ctx.createRadialGradient(0, 0, 20, 0, 0, 150);
    aura.addColorStop(0, theme.b + "66"); aura.addColorStop(.55, theme.a + "33"); aura.addColorStop(1, "transparent");
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, 150, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.42)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 8, 118, 42, -.28, 0, Math.PI * 2); ctx.stroke();
    var body = ctx.createLinearGradient(-80, -110, 80, 120);
    body.addColorStop(0, "#ffffff"); body.addColorStop(.48, "#f3e8ff"); body.addColorStop(1, "#c4b5fd");
    ctx.shadowColor = theme.b; ctx.shadowBlur = 34; ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-78, 92);
    ctx.bezierCurveTo(-86, 18, -82, -72, -42, -102);
    ctx.bezierCurveTo(-14, -124, 34, -122, 58, -94);
    ctx.bezierCurveTo(86, -62, 84, 24, 78, 92);
    ctx.bezierCurveTo(62, 72, 50, 104, 34, 86);
    ctx.bezierCurveTo(18, 68, 4, 104, -12, 86);
    ctx.bezierCurveTo(-28, 68, -42, 104, -58, 86);
    ctx.bezierCurveTo(-66, 76, -72, 84, -78, 92);
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath(); ctx.ellipse(-42, -58, 18, 42, -.35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ede9fe"; ctx.lineWidth = 24; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-72, 18); ctx.quadraticCurveTo(-104, 38, -88, 62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(72, 18); ctx.quadraticCurveTo(104, 34, 88, 58); ctx.stroke();
    ctx.fillStyle = "#2e1065";
    ctx.beginPath(); ctx.ellipse(-30, -28, 10, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(30, -28, 10, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(-33, -34, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(27, -34, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#7e22ce"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, -2, 17, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    ctx.fillStyle = "rgba(244,114,182,.5)";
    ctx.beginPath(); ctx.ellipse(-52, -2, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(52, -2, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
    gem(ctx, 0, 48, 52, 68, theme.gem);
    if (tr.accessory === "estrela") star(ctx, 48, -104, 24, "#fbbf24", 1);
    else if (tr.accessory === "lua") {
      ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(52, -102, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f3e8ff"; ctx.beginPath(); ctx.arc(63, -110, 19, 0, Math.PI * 2); ctx.fill();
    } else if (tr.accessory === "coroa") {
      var cg = ctx.createLinearGradient(0, -138, 0, -96);
      cg.addColorStop(0, "#fef3c7"); cg.addColorStop(1, "#d97706");
      ctx.fillStyle = cg; ctx.beginPath();
      ctx.moveTo(-42, -96); ctx.lineTo(-48, -132); ctx.lineTo(-18, -108); ctx.lineTo(0, -140);
      ctx.lineTo(20, -108); ctx.lineTo(48, -132); ctx.lineTo(42, -96); ctx.closePath(); ctx.fill();
      gem(ctx, 0, -108, 18, 24, theme.gem);
    } else if (tr.accessory === "gema") gem(ctx, 0, -116, 34, 46, theme.gem);
    else {
      ctx.fillStyle = "#f472b6";
      ctx.beginPath(); ctx.ellipse(42, -104, 24, 13, -.55, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(72, -104, 24, 13, .55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.arc(57, -104, 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawCard(canvas, input) {
    var tr = traitsFor(input), t = tr.input, theme = tr.theme;
    var ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
    var rng = rngFrom(seedText(t) + ":art");
    ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = true;
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#2a0a5e"); bg.addColorStop(.48, "#17063d"); bg.addColorStop(1, "#0b0221");
    rr(ctx, 2, 2, W - 4, H - 4, 42); ctx.fillStyle = bg; ctx.fill();
    ctx.save(); rr(ctx, 2, 2, W - 4, H - 4, 42); ctx.clip();
    for (var k = 0; k < 3; k++) {
      var y0 = 70 + k * 72 + rng() * 35, amp = 34 + rng() * 42;
      var ag = ctx.createLinearGradient(0, 0, W, 0);
      ag.addColorStop(0, "transparent");
      ag.addColorStop(.35, (k % 2 ? theme.c : theme.b) + "55");
      ag.addColorStop(.72, theme.a + "44"); ag.addColorStop(1, "transparent");
      ctx.fillStyle = ag; ctx.beginPath(); ctx.moveTo(-40, y0);
      ctx.bezierCurveTo(W * .28, y0 - amp, W * .55, y0 + amp, W + 40, y0 - amp * .45);
      ctx.lineTo(W + 40, y0 + 54);
      ctx.bezierCurveTo(W * .58, y0 + amp + 48, W * .3, y0 - amp + 58, -40, y0 + 66);
      ctx.closePath(); ctx.fill();
    }
    for (var i = 0; i < 90; i++) {
      ctx.globalAlpha = .35 + rng() * .65;
      ctx.fillStyle = rng() > .72 ? theme.c : "#ffffff";
      ctx.beginPath(); ctx.arc(rng() * W, rng() * H * .78, .8 + rng() * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    var pts = [];
    for (var j = 0; j < 7; j++) pts.push([W * .55 + rng() * W * .4, 54 + rng() * 210]);
    ctx.strokeStyle = "rgba(255,255,255,.34)"; ctx.lineWidth = 1.6; ctx.beginPath();
    pts.forEach(function (p, idx) { idx ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
    ctx.stroke();
    pts.forEach(function (p) { star(ctx, p[0], p[1], 7, "#ffffff", .9); });
    ctx.fillStyle = "rgba(76,29,149,.72)"; ctx.beginPath(); ctx.moveTo(0, H * .82);
    ctx.bezierCurveTo(W * .22, H * .68, W * .38, H * .9, W * .58, H * .8);
    ctx.bezierCurveTo(W * .78, H * .7, W * .9, H * .86, W, H * .8);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = "rgba(24,6,54,.92)"; ctx.beginPath(); ctx.moveTo(0, H * .9);
    ctx.bezierCurveTo(W * .3, H * .79, W * .62, H * .98, W, H * .87);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ["#f8fafc", "#a855f7", "#22c55e", "#ef4444", "#f59e0b"].forEach(function (c, idx) {
      gem(ctx, W * .58 + idx * W * .085, H * .82, 30, 42, c);
    });
    drawGhost(ctx, W * .255, H * .55, Math.min(W, H) / 430, tr);
    ctx.restore();
    var border = ctx.createLinearGradient(0, 0, W, H);
    border.addColorStop(0, "#fde68a"); border.addColorStop(.38, theme.b);
    border.addColorStop(.72, "#f59e0b"); border.addColorStop(1, theme.c);
    rr(ctx, 7, 7, W - 14, H - 14, 38); ctx.strokeStyle = border; ctx.lineWidth = 5; ctx.stroke();
    rr(ctx, 20, 20, W - 40, H - 40, 30);
    ctx.strokeStyle = "rgba(255,255,255,.2)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 " + Math.round(H * .082) + "px 'Cinzel Decorative', Georgia, serif";
    ctx.shadowColor = theme.b; ctx.shadowBlur = 18;
    ctx.fillText("SPECTRIA", W * .47, H * .19); ctx.shadowBlur = 0;
    ctx.fillStyle = "#fde68a";
    ctx.font = "900 " + Math.round(H * .052) + "px Nunito, Arial, sans-serif";
    ctx.fillText("PASSE DE TEMPORADA", W * .475, H * .285);
    ctx.fillStyle = "#e9d5ff";
    ctx.font = "800 " + Math.round(H * .04) + "px Nunito, Arial, sans-serif";
    ctx.fillText("Temporada " + t.season + " · O Despertar", W * .475, H * .355);
    var bx = W * .475, by = H * .42, bw = W * .2, bh = H * .13;
    var seal = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    seal.addColorStop(0, "#fde68a"); seal.addColorStop(1, "#f59e0b");
    rr(ctx, bx, by, bw, bh, 22); ctx.fillStyle = seal; ctx.fill();
    ctx.fillStyle = "#451a03"; ctx.textAlign = "center";
    ctx.font = "900 " + Math.round(H * .055) + "px Nunito, Arial, sans-serif";
    ctx.fillText("50 NÍVEIS", bx + bw / 2, by + bh * .68);
    ctx.textAlign = "left"; ctx.fillStyle = "#ffffff";
    ctx.font = "900 " + Math.round(H * .068) + "px Nunito, Arial, sans-serif";
    ctx.fillText("#" + String(t.tokenId).padStart(4, "0"), W * .71, H * .52);
    ctx.fillStyle = t.active ? "#86efac" : "#fde68a";
    ctx.font = "900 " + Math.round(H * .036) + "px Nunito, Arial, sans-serif";
    ctx.fillText(t.active ? "● ATIVO" : "● PRÉVIA", W * .715, H * .585);
    ctx.fillStyle = "rgba(233,213,255,.82)";
    ctx.font = "700 " + Math.round(H * .03) + "px Nunito, Arial, sans-serif";
    ctx.fillText(tr.theme.name + " · " + tr.accessory, W * .475, H * .67);
    for (var x = 0; x < 32; x++) {
      var v = parseInt(tr.fingerprint[x], 16);
      ctx.fillStyle = x % 3 ? theme.c : "#fbbf24"; ctx.globalAlpha = .55 + v / 34;
      ctx.beginPath();
      ctx.arc(W * .475 + x * W * .0135, H * .735 - v * H * .004, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return tr;
  }
  global.PassVisual = { VERSION: VERSION, THEMES: THEMES, traitsFor: traitsFor, drawCard: drawCard };
  if (typeof module !== "undefined" && module.exports) module.exports = global.PassVisual;
})(typeof window !== "undefined" ? window : globalThis);
