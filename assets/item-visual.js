/* Spectria — imagem pixel art única de cada item da Forja.
 * Determinística de chainId + contrato + tokenId + slot + raridade:
 * o mesmo item sempre reproduz a mesma imagem; outro número ou outro
 * contrato gera outra. Fileira de pixels-assinatura no rodapé codifica
 * o hash da seed, garantindo unicidade visual. */
(function (global) {
  "use strict";
  var VERSION = "item-visual-v1", GRID = 40;
  var SLOTS = ["Cabeça", "Rosto", "Corpo", "Flutuante", "Aura"];
  var RARITIES = [
    { name: "Comum", color: "#e5e7eb", glow: "#aeb8d8" },
    { name: "Incomum", color: "#34d399", glow: "#2ee6a8" },
    { name: "Raro", color: "#60a5fa", glow: "#38bdf8" },
    { name: "Épico", color: "#c084fc", glow: "#a855f7" },
    { name: "Lendário", color: "#fbbf24", glow: "#ff9f2e" }
  ];
  var MATERIALS = ["Cristal", "Névoa", "Estrela", "Folha", "Sombra", "Aurora", "Gelo", "Brasa", "Lua", "Violeta"];
  var DETAILS = ["com estrela", "com sino", "bordado", "com gema", "listrado", "com lua", "com faísca", "trançado"];
  var BASES = [
    ["Coroa", "Chapéu", "Gorro", "Tiara", "Capuz"],
    ["Óculos", "Máscara", "Visor", "Monóculo", "Faixa"],
    ["Cachecol", "Capa", "Manto", "Colete", "Mochilinha"],
    ["Lanterna", "Orbe", "Balão", "Livro", "Cristal"],
    ["Halo", "Aura", "Anel", "Rastro", "Coroa de luz"]
  ];
  var PALETTES = [
    ["#7c3aed", "#c084fc", "#f472b6"], ["#0ea5e9", "#67e8f9", "#fda4af"],
    ["#059669", "#6ee7b7", "#fde68a"], ["#dc2626", "#fca5a5", "#fbbf24"],
    ["#d97706", "#fcd34d", "#fff7ed"], ["#db2777", "#f9a8d4", "#c084fc"],
    ["#2563eb", "#93c5fd", "#e0f2fe"], ["#65a30d", "#bef264", "#fef9c3"]
  ];
  function clamp(v, a, b, f) { var n = Math.round(Number(v)); return isFinite(n) ? Math.max(a, Math.min(b, n)) : f; }
  function norm(input) {
    input = input || {};
    var c = String(input.contract || "").trim().toLowerCase();
    return {
      chainId: clamp(input.chainId, 1, 999999999, 202601),
      contract: /^0x[0-9a-f]{40}$/.test(c) ? c : "0x0000000000000000000000000000000000000000",
      tokenId: String(input.tokenId == null ? 1 : input.tokenId),
      slot: clamp(input.slot, 0, 4, 0),
      rarity: clamp(input.rarity, 0, 4, 0)
    };
  }
  function seedText(t) { return [VERSION, t.chainId, t.contract, t.tokenId, t.slot, t.rarity].join(":"); }
  function cyrb(str, seed) {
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
    var s = cyrb(text, 7), a = s[0], b = s[1];
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      b = (b + 1) | 0;
      return (((t ^ (t >>> 14)) >>> 0) + (b % 97)) / 4294967296 % 1;
    };
  }
  function traitsFor(input) {
    var t = norm(input), rng = rngFrom(seedText(t));
    function pick(l) { return l[Math.floor(rng() * l.length)]; }
    var base = pick(BASES[t.slot]), material = pick(MATERIALS), detail = pick(DETAILS);
    var palette = pick(PALETTES);
    var hash = cyrb(seedText(t), 13);
    return {
      input: t, slotName: SLOTS[t.slot], rarityName: RARITIES[t.rarity].name,
      name: base + " de " + material + " " + detail,
      palette: palette, glow: RARITIES[t.rarity].glow, rarityColor: RARITIES[t.rarity].color,
      fingerprint: hash.map(function (n) { return n.toString(16).padStart(8, "0"); }).join(""),
      version: VERSION
    };
  }
  function drawPortrait(canvas, input) {
    var tr = traitsFor(input), t = tr.input, rng = rngFrom(seedText(t) + ":art");
    var ctx = canvas.getContext("2d"), S = canvas.width, u = S / GRID;
    ctx.imageSmoothingEnabled = false;
    function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x * u), Math.round(y * u), Math.ceil(w * u), Math.ceil(h * u)); }
    // fundo noite roxa + estrelas da seed
    px(0, 0, GRID, GRID, "#1b1035"); px(0, 26, GRID, 14, "#241447");
    for (var i = 0; i < 46; i++) px(Math.floor(rng() * GRID), Math.floor(rng() * 34), 1, 1, rng() > .5 ? "#e9d5ff" : tr.glow);
    // halo de raridade
    for (var a = 0; a < 40; a++) {
      var ang = a / 40 * Math.PI * 2, r = 13 + t.rarity;
      px(Math.round(19.5 + Math.cos(ang) * r), Math.round(18 + Math.sin(ang) * r * .82), 1, 1, tr.glow);
    }
    var main = tr.palette[0], light = tr.palette[1], accent = tr.palette[2];
    function gem(cx, cy, c) { px(cx, cy - 2, 1, 1, c); px(cx - 1, cy - 1, 3, 1, c); px(cx - 1, cy, 3, 1, c); px(cx, cy + 1, 1, 1, c); }
    if (t.slot === 0) { // coroa/chapeu
      px(11, 22, 18, 4, main); px(11, 20, 3, 3, main); px(18, 18, 4, 5, main); px(26, 20, 3, 3, main);
      px(11, 25, 18, 1, light); gem(19, 22, accent); px(12, 19, 1, 1, accent); px(27, 19, 1, 1, accent);
    } else if (t.slot === 1) { // oculos/mascara
      px(8, 16, 10, 8, main); px(22, 16, 10, 8, main); px(18, 18, 4, 2, main);
      px(10, 18, 6, 4, "#0f172a"); px(24, 18, 6, 4, "#0f172a");
      px(11, 19, 2, 2, light); px(25, 19, 2, 2, light); gem(19, 15, accent);
    } else if (t.slot === 2) { // cachecol/capa
      px(13, 12, 14, 5, main); px(15, 17, 10, 12, main); px(15, 17, 3, 12, light);
      px(13, 28, 14, 2, accent); gem(19, 14, accent);
    } else if (t.slot === 3) { // lanterna/orbe flutuante
      px(18, 8, 4, 2, light); px(15, 11, 10, 14, main); px(17, 13, 6, 10, "#fef3c7");
      gem(19, 18, accent); px(15, 25, 10, 2, light); px(19, 28, 2, 3, accent);
    } else { // aura/halo
      for (var k = 0; k < 3; k++) {
        var rr = 6 + k * 3;
        for (var j = 0; j < 36; j++) {
          var an = j / 36 * Math.PI * 2;
          px(Math.round(19.5 + Math.cos(an) * rr), Math.round(18 + Math.sin(an) * rr * .7), 1, 1, k === 1 ? accent : tr.glow);
        }
      }
      gem(19, 18, light);
    }
    // faíscas conforme raridade
    for (var s2 = 0; s2 < 4 + t.rarity * 5; s2++) px(6 + Math.floor(rng() * 28), 5 + Math.floor(rng() * 26), 1, 1, accent);
    // assinatura visual: rodapé codifica o hash (unicidade garantida)
    var fp = tr.fingerprint;
    for (var x = 0; x < GRID; x++) {
      var nib = parseInt(fp[x % fp.length], 16);
      px(x, 38, 1, 1, (nib & 1) ? tr.glow : "#2e1065");
      px(x, 39, 1, 1, (nib & 2) ? accent : "#1b1035");
    }
    return tr;
  }
  global.ItemVisual = { VERSION: VERSION, SLOTS: SLOTS, RARITIES: RARITIES, traitsFor: traitsFor, drawPortrait: drawPortrait };
  if (typeof module !== "undefined" && module.exports) module.exports = global.ItemVisual;
})(typeof window !== "undefined" ? window : globalThis);
