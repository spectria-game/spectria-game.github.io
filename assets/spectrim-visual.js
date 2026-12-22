/*
 * Spectria — imagem pixel art única de cada Spectrim.
 *
 * A identidade visual é determinística e reproduzível a partir de:
 *   chainId + endereço do contrato SpectrimNFT + tokenId
 *   + raridade/velocidade/ímã/brilho gravados no token.
 *
 * O mesmo contrato+token sempre gera exatamente a mesma imagem e os
 * mesmos metadados. Outro token, ou o mesmo número em outro contrato,
 * gera outra combinação. Uma fileira de pixels-assinatura no rodapé do
 * retrato codifica o hash da seed, garantindo unicidade visual mesmo se
 * duas combinações de traços principais coincidirem.
 */
(function (global) {
  "use strict";

  var VERSION = "spectrim-visual-v1";
  var GRID = 40;
  var RARITIES = [
    { name: "Comum", color: "#e5e7eb", aura: "#aeb8d8", spectrite: "Baishu" },
    { name: "Incomum", color: "#34d399", aura: "#2ee6a8", spectrite: "Feicui" },
    { name: "Raro", color: "#60a5fa", aura: "#38bdf8", spectrite: "Zijing" },
    { name: "Épico", color: "#c084fc", aura: "#a855f7", spectrite: "Hongbao" },
    { name: "Lendário", color: "#fbbf24", aura: "#ff9f2e", spectrite: "Zuanshi" }
  ];
  var PALETTES = [
    ["Neve lunar", "#ffffff", "#dbeafe", "#fda4af"],
    ["Menta", "#ccfbf1", "#5eead4", "#f9a8d4"],
    ["Rosa chiclete", "#fce7f3", "#f9a8d4", "#fb7185"],
    ["Azul céu", "#dbeafe", "#93c5fd", "#fda4af"],
    ["Lilás", "#ede9fe", "#c4b5fd", "#f472b6"],
    ["Creme", "#fef3c7", "#fcd34d", "#fb923c"],
    ["Pêssego", "#ffedd5", "#fdba74", "#fb7185"],
    ["Lavanda azul", "#e0e7ff", "#a5b4fc", "#f9a8d4"],
    ["Verde água", "#cffafe", "#67e8f9", "#fda4af"],
    ["Rosa névoa", "#fdf2f8", "#fbcfe8", "#e879f9"],
    ["Amarelo estrela", "#fef9c3", "#fde047", "#fb923c"],
    ["Violeta gelo", "#f5f3ff", "#ddd6fe", "#38bdf8"],
    ["Turquesa leite", "#ecfeff", "#99f6e4", "#f472b6"],
    ["Coral suave", "#fff1f2", "#fda4af", "#f59e0b"],
    ["Azul hortênsia", "#eff6ff", "#bfdbfe", "#c084fc"],
    ["Verde primavera", "#f0fdf4", "#86efac", "#f9a8d4"],
    ["Roxo aurora", "#fae8ff", "#e879f9", "#67e8f9"],
    ["Dourado pálido", "#fffbeb", "#fde68a", "#fb7185"]
  ];
  var PATTERNS = ["liso", "pintas", "estrelas", "listras", "corações", "luas", "losangos", "nebulosa"];
  var EYES = ["redondos", "felizes", "piscando", "sonolentos", "estrela", "curiosos"];
  var MOUTHS = ["sorriso", "boquinha", "gatinho", "dentinho", "surpreso", "risada"];
  var CRESTS = ["sem crista", "mecha", "duas mechas", "chifrinho de luz", "antena estrela", "laço", "folhinha"];
  var CHEEKS = ["rosadas", "redondas", "listrinhas", "brilhantes"];
  var AURAS = ["halo", "anel", "faíscas", "órbita", "chamas suaves", "constelação"];
  var BACKGROUNDS = ["noite roxa", "nebulosa azul", "aurora verde", "crepúsculo rosa", "céu dourado", "mar de estrelas", "portal violeta", "amanhecer"];
  var SPECTRITES = [
    ["Baishu", "#f8fafc", "#cbd5e1"],
    ["Zijing", "#c084fc", "#7e22ce"],
    ["Feicui", "#34d399", "#047857"],
    ["Hongbao", "#fb7185", "#be123c"],
    ["Zuanshi", "#fbbf24", "#ea580c"]
  ];


  /* Nome próprio oficial: um nome só, sem nome composto e sem epíteto.
     São 2.000 nomes únicos, fixos pelo número do token (1..2000):
     os 50 primeiros são os nomes-base e os demais são nomes simples
     de uma palavra só, gerados de raízes curtas + terminações curtas
     em ordem embaralhada, sem repetir nenhum. O mesmo número sempre
     tem o mesmo nome, em todas as páginas. */
  var GIVEN_NAMES = ['Lumi', 'Nix', 'Vela', 'Orbe', 'Mira', 'Teco', 'Luna', 'Pipo', 'Zéfi', 'Nina', 'Bruma', 'Sopro', 'Aurora', 'Bento', 'Céu', 'Duna', 'Ébano', 'Fada', 'Gael', 'Hana', 'Íris', 'Jade', 'Kai', 'Lia', 'Milo', 'Noa', 'Olívia', 'Pérola', 'Quim', 'Ravi', 'Sora', 'Téo', 'Uma', 'Vivi', 'Wren', 'Xan', 'Yara', 'Zoe', 'Alba', 'Briza', 'Cora', 'Dante', 'Elisa', 'Félix', 'Gaya', 'Hugo', 'Inês', 'Jonas', 'Clara', 'Mauro'];
  var NAME_ROOTS = ['Lum','Nix','Vel','Orb','Mir','Tec','Lun','Pip','Zef','Nin','Bru','Sop','Aur','Ben','Cel','Dun','Eba','Fad','Gal','Han','Iri','Jad','Kai','Lia','Mil','Noa','Oli','Per','Qui','Rav','Sor','Teo','Uma','Viv','Wre','Xan','Yar','Zoe','Alb','Bri','Cor','Dan','Eli','Fel','Gay','Hug','Ine','Jon','Cla','Mau'];
  var NAME_ENDINGS = ['a','o','ia','io','ina','ino','ara','aro','ila','ilo','una','uno','eta','eto','isa','iso','ora','oro','ala','alo','ela','elo','ira','iro','uma','umo','ana','ano','ena','eno','ona','ono','ura','uro','eza','ezo','ixa','ixo','axa','axo'];
  var ALL_NAMES = GIVEN_NAMES.slice();
  (function buildNames() {
    var seen = {};
    ALL_NAMES.forEach(function (name) { seen[name.toLowerCase()] = true; });
    for (var p = 0; p < NAME_ROOTS.length * NAME_ENDINGS.length && ALL_NAMES.length < 2000; p++) {
      var rootIndex = p % NAME_ROOTS.length;
      var block = Math.floor(p / NAME_ROOTS.length);
      var endingIndex = (block + rootIndex * 7) % NAME_ENDINGS.length;
      var candidate = NAME_ROOTS[rootIndex] + NAME_ENDINGS[endingIndex];
      if (!seen[candidate.toLowerCase()]) {
        seen[candidate.toLowerCase()] = true;
        ALL_NAMES.push(candidate);
      }
    }
  })();
  function nameFor(tokenId) {
    var n = Math.max(1, Math.round(Number(tokenId)) || 1);
    return ALL_NAMES[(n - 1) % ALL_NAMES.length];
  }
  function displayName(tokenId) { return nameFor(tokenId) + " · Spectrim #" + tokenId; }

  function normalizeAddress(value) {
    var text = String(value || "").trim().toLowerCase();
    return /^0x[0-9a-f]{40}$/.test(text) ? text : "0x0000000000000000000000000000000000000000";
  }
  function clampInt(value, min, max, fallback) {
    var n = Math.round(Number(value));
    if (!isFinite(n)) n = fallback;
    return Math.max(min, Math.min(max, n));
  }
  function normalizeInput(input) {
    input = input || {};
    return {
      chainId: clampInt(input.chainId, 1, 999999999, 202601),
      contract: normalizeAddress(input.contract || input.contractAddress),
      tokenId: String(input.tokenId == null ? (input.id == null ? 1 : input.id) : input.tokenId),
      rarity: clampInt(input.rarity, 0, 4, 0),
      speed: clampInt(input.speed == null ? input.velocidade : input.speed, 1, 5, 1),
      magnet: clampInt(input.magnet == null ? input.ima : input.magnet, 1, 5, 1),
      shine: clampInt(input.shine == null ? input.brilho : input.shine, 0, 100000, 100)
    };
  }
  function seedText(input) {
    var n = normalizeInput(input);
    return [VERSION, n.chainId, n.contract, n.tokenId, n.rarity, n.speed, n.magnet, n.shine].join(":");
  }
  function cyrb53(str, seed) {
    var h1 = 0xdeadbeef ^ (seed || 0), h2 = 0x41c6ce57 ^ (seed || 0);
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  function hashHex(text) {
    var a = cyrb53(text, 0), b = cyrb53(text, 0x9e3779b9);
    function part(n) { return Math.floor(n).toString(16).padStart(14, "0").slice(-14); }
    return part(a) + part(b);
  }
  function rngFrom(text) {
    var state = cyrb53(text, 1234567) % 4294967296;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }

  function traitsFor(input) {
    var n = normalizeInput(input);
    var seed = seedText(n);
    function dim(name) { var v = cyrb53(seed + ":" + name, 987654321) % 1000003 / 1000003; return function () { return v; }; }
    var palette = pick(dim("palette"), PALETTES);
    var spectrite = SPECTRITES[(n.rarity + Math.floor(dim("spectrite")() * 2)) % SPECTRITES.length];
    if (n.rarity === 4) spectrite = SPECTRITES[4];
    return {
      version: VERSION,
      chainId: n.chainId,
      contract: n.contract,
      tokenId: n.tokenId,
      rarity: n.rarity,
      rarityName: RARITIES[n.rarity].name,
      name: nameFor(n.tokenId),
      properName: nameFor(n.tokenId),
      displayName: displayName(n.tokenId),
      speed: n.speed,
      magnet: n.magnet,
      shine: n.shine,
      seed: seed,
      fingerprint: hashHex(seed),
      paletteName: palette[0],
      body: palette[1],
      shade: palette[2],
      cheekColor: palette[3],
      pattern: pick(dim("pattern"), PATTERNS),
      eyes: pick(dim("eyes"), EYES),
      mouth: pick(dim("mouth"), MOUTHS),
      crest: pick(dim("crest"), CRESTS),
      cheeks: pick(dim("cheeks"), CHEEKS),
      aura: pick(dim("aura"), AURAS),
      background: pick(dim("background"), BACKGROUNDS),
      spectriteName: spectrite[0],
      typeName: palette[0] + " · Spectrite " + spectrite[0],
      spectriteColor: spectrite[1],
      spectriteDark: spectrite[2],
      bodyWidth: 21 + Math.floor(dim("bodyWidth")() * 5),       // 21..25
      bodyHeight: 23 + Math.floor(dim("bodyHeight")() * 4),      // 23..26
      tailWaves: 3 + Math.floor(dim("tailWaves")() * 4),        // 3..6
      orbitCount: Math.max(1, n.magnet + Math.floor(dim("orbit")() * 3) - 1),
      sparkleCount: 5 + Math.floor((n.shine % 500) / 55) + n.rarity * 3
    };
  }

  function pixelsFor(input, options) {
    options = options || {};
    var t = traitsFor(input);
    var rng = rngFrom(t.seed + ":pixels");
    var px = [];
    function rect(x, y, w, h, color) {
      if (w > 0 && h > 0) px.push({ x: x, y: y, w: w, h: h, color: color });
    }
    function dot(x, y, color) { rect(x, y, 1, 1, color); }

    var bgColors = {
      "noite roxa": ["#160a33", "#2e1065"], "nebulosa azul": ["#071a3a", "#164e7e"],
      "aurora verde": ["#052e2b", "#14532d"], "crepúsculo rosa": ["#2b0a2e", "#7e225f"],
      "céu dourado": ["#2b1603", "#7c4a03"], "mar de estrelas": ["#050816", "#1e1b4b"],
      "portal violeta": ["#1b0636", "#5b21b6"], "amanhecer": ["#25103d", "#9a3412"]
    }[t.background];
    if (options.background !== false) {
      rect(0, 0, GRID, GRID, bgColors[0]);
      rect(0, 27, GRID, 13, bgColors[1]);
      rect(0, 31, GRID, 9, "rgba(0,0,0,.28)");
      for (var s = 0; s < 20; s++) {
        var sx = Math.floor(rng() * GRID), sy = Math.floor(rng() * 30);
        dot(sx, sy, rng() > .82 ? "#ffffff" : "rgba(255,255,255,.55)");
        if (rng() > .9) { dot(sx - 1, sy, "rgba(255,255,255,.35)"); dot(sx + 1, sy, "rgba(255,255,255,.35)"); }
      }
      // lua / planeta determinístico
      var mx = 3 + Math.floor(rng() * 29), my = 2 + Math.floor(rng() * 6);
      rect(mx, my, 4, 4, "rgba(255,255,255,.82)");
      rect(mx + 3, my, 2, 4, bgColors[0]);
    }

    var aura = RARITIES[t.rarity].aura;
    var cx = 20, cy = 20;
    // aura atrás do corpo
    if (t.aura === "halo" || t.rarity >= 3) {
      for (var a = 0; a < 28; a++) {
        var ang = a / 28 * Math.PI * 2;
        dot(Math.round(cx + Math.cos(ang) * 15), Math.round(9 + Math.sin(ang) * 3), aura);
      }
    }
    if (t.aura === "anel" || t.aura === "órbita") {
      for (var b = 0; b < 36; b++) {
        var ba = b / 36 * Math.PI * 2;
        if (b % 2 === 0) dot(Math.round(cx + Math.cos(ba) * 16), Math.round(cy + 7 + Math.sin(ba) * 5), aura);
      }
    }
    for (var o = 0; o < t.orbitCount; o++) {
      var oa = rng() * Math.PI * 2, orad = 14 + rng() * 4;
      var ox = Math.round(cx + Math.cos(oa) * orad), oy = Math.round(cy + Math.sin(oa) * 12);
      rect(ox, oy, 2, 2, t.spectriteColor); dot(ox, oy, "#ffffff");
    }
    for (var f = 0; f < t.sparkleCount; f++) {
      var fx = 2 + Math.floor(rng() * 36), fy = 2 + Math.floor(rng() * 32);
      dot(fx, fy, aura);
      if (f % 3 === 0) { dot(fx - 1, fy, aura); dot(fx + 1, fy, aura); dot(fx, fy - 1, aura); dot(fx, fy + 1, aura); }
    }

    // máscara do corpo: fantasminha arredondado, largura/altura e cauda próprias
    var left = Math.round(cx - t.bodyWidth / 2), top = 8;
    var bottom = top + t.bodyHeight;
    var mask = {};
    function inside(x, y) { return !!mask[x + "," + y]; }
    for (var y = top; y < bottom; y++) {
      var v = (y - top) / t.bodyHeight;
      var half = t.bodyWidth / 2 * (v < .22 ? Math.sqrt(Math.max(.08, 1 - Math.pow((.22-v)/.22,2))) : 1);
      if (v > .86) half *= .96;
      for (var x = left; x < left + t.bodyWidth; x++) {
        if (Math.abs(x - cx + .5) <= half) mask[x + "," + y] = true;
      }
    }
    // cauda ondulada: remove triângulos entre as ondas
    for (var tx = left; tx < left + t.bodyWidth; tx++) {
      var wave = Math.abs(((tx - left) / t.bodyWidth * t.tailWaves) % 1 - .5) * 2;
      var cut = Math.round(wave * 3);
      for (var k = 0; k < cut; k++) delete mask[tx + "," + (bottom - 1 - k)];
    }
    // contorno + corpo + sombra lateral
    Object.keys(mask).forEach(function (key) {
      var p = key.split(","), x = +p[0], y = +p[1];
      if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) dot(x, y, "#241a4d");
      else dot(x, y, x > cx + t.bodyWidth * .38 && y > top + 7 ? t.shade : t.body);
    });

    // padrão interno, sempre recortado pelo corpo
    function patternDot(x, y, color) { if (inside(x, y) && y > top + 3) dot(x, y, color); }
    var patternColor = t.shade;
    if (t.pattern !== "liso") {
      for (var i = 0; i < 8; i++) {
        var px0 = left + 2 + Math.floor(rng() * (t.bodyWidth - 4));
        var py0 = top + 17 + Math.floor(rng() * Math.max(2, t.bodyHeight - 20));
        if (t.pattern === "pintas") { patternDot(px0, py0, patternColor); patternDot(px0 + 1, py0, patternColor); }
        else if (t.pattern === "listras") { for (var j = 0; j < 5; j++) patternDot(px0 + j, py0, patternColor); }
        else if (t.pattern === "estrelas" || t.pattern === "nebulosa") {
          patternDot(px0, py0, patternColor); patternDot(px0 - 1, py0, patternColor);
          patternDot(px0 + 1, py0, patternColor); patternDot(px0, py0 - 1, patternColor); patternDot(px0, py0 + 1, patternColor);
        } else if (t.pattern === "corações") {
          patternDot(px0, py0, t.cheekColor); patternDot(px0 + 2, py0, t.cheekColor);
          patternDot(px0, py0 + 1, t.cheekColor); patternDot(px0 + 1, py0 + 1, t.cheekColor); patternDot(px0 + 2, py0 + 1, t.cheekColor);
          patternDot(px0 + 1, py0 + 2, t.cheekColor);
        } else if (t.pattern === "luas") {
          patternDot(px0 + 1, py0, patternColor); patternDot(px0 + 1, py0 + 1, patternColor);
          patternDot(px0, py0 + 2, patternColor); patternDot(px0 + 1, py0 + 3, patternColor);
        } else {
          patternDot(px0, py0 - 1, patternColor); patternDot(px0 - 1, py0, patternColor);
          patternDot(px0 + 1, py0, patternColor); patternDot(px0, py0 + 1, patternColor);
        }
      }
    }

    // crista / enfeite nato (não é item equipável)
    var crestColor = RARITIES[t.rarity].color;
    if (t.crest === "mecha") { rect(cx - 1, top - 3, 2, 4, t.shade); rect(cx + 1, top - 2, 2, 2, t.shade); }
    else if (t.crest === "duas mechas") { rect(cx - 5, top - 2, 2, 4, t.shade); rect(cx + 3, top - 2, 2, 4, t.shade); }
    else if (t.crest === "chifrinho de luz") { rect(cx - 6, top - 3, 2, 4, crestColor); rect(cx + 4, top - 3, 2, 4, crestColor); }
    else if (t.crest === "antena estrela") {
      rect(cx, top - 5, 1, 5, crestColor);
      dot(cx, top - 6, "#fff7ad"); dot(cx - 1, top - 5, "#fff7ad"); dot(cx + 1, top - 5, "#fff7ad"); dot(cx, top - 4, "#fff7ad");
    } else if (t.crest === "laço") {
      rect(cx + 3, top - 3, 4, 3, t.cheekColor); rect(cx + 8, top - 3, 4, 3, t.cheekColor); rect(cx + 7, top - 2, 2, 2, "#ffffff");
    } else if (t.crest === "folhinha") {
      rect(cx, top - 4, 1, 4, "#22c55e"); rect(cx + 1, top - 5, 3, 2, "#4ade80"); rect(cx - 3, top - 4, 3, 2, "#86efac");
    }

    // rosto
    var eyeY = top + 8, eyeL = cx - 7, eyeR = cx + 4, dark = "#2a1b4d";
    var blink = !!options.blink;
    function eye(x, side) {
      if (blink || t.eyes === "sonolentos") { rect(x, eyeY + 2, 3, 1, dark); return; }
      if (t.eyes === "felizes") { dot(x, eyeY + 2, dark); dot(x + 1, eyeY + 1, dark); dot(x + 2, eyeY + 2, dark); return; }
      if (t.eyes === "piscando" && side > 0) { rect(x, eyeY + 2, 3, 1, dark); return; }
      if (t.eyes === "estrela") {
        dot(x + 1, eyeY, dark); rect(x, eyeY + 1, 3, 2, dark); dot(x + 1, eyeY + 3, dark); dot(x + 1, eyeY + 1, "#ffffff"); return;
      }
      rect(x, eyeY, 3, 5, dark);
      dot(x + (options.facing < 0 ? 0 : 2), eyeY, "#ffffff");
      if (t.eyes === "curiosos") dot(x + 1, eyeY + 2, "#ffffff");
    }
    eye(eyeL, -1); eye(eyeR, 1);
    // bochechas
    if (t.cheeks === "listrinhas") {
      rect(cx - 10, eyeY + 5, 4, 1, t.cheekColor); rect(cx + 7, eyeY + 5, 4, 1, t.cheekColor);
      rect(cx - 9, eyeY + 7, 3, 1, t.cheekColor); rect(cx + 7, eyeY + 7, 3, 1, t.cheekColor);
    } else {
      rect(cx - 10, eyeY + 5, t.cheeks === "redondas" ? 4 : 3, 2, t.cheekColor);
      rect(cx + 7, eyeY + 5, t.cheeks === "redondas" ? 4 : 3, 2, t.cheekColor);
      if (t.cheeks === "brilhantes") { dot(cx - 9, eyeY + 5, "#ffffff"); dot(cx + 8, eyeY + 5, "#ffffff"); }
    }
    // boca
    var my = eyeY + 7;
    if (t.mouth === "sorriso") { dot(cx - 2, my, dark); rect(cx - 1, my + 1, 3, 1, dark); dot(cx + 2, my, dark); }
    else if (t.mouth === "boquinha") { rect(cx - 1, my, 2, 2, dark); }
    else if (t.mouth === "gatinho") { dot(cx - 2, my, dark); dot(cx - 1, my + 1, dark); dot(cx, my, dark); dot(cx + 1, my + 1, dark); dot(cx + 2, my, dark); }
    else if (t.mouth === "dentinho") { rect(cx - 2, my, 5, 2, dark); rect(cx, my + 2, 2, 2, "#ffffff"); }
    else if (t.mouth === "surpreso") { rect(cx - 1, my, 3, 3, dark); dot(cx, my + 1, t.cheekColor); }
    else { rect(cx - 3, my, 7, 2, dark); rect(cx - 2, my + 2, 5, 1, t.cheekColor); }

    // Spectrite segurado, cor/tipo próprios
    var gx = cx - 2, gy = bottom - 6;
    rect(gx, gy + 1, 5, 3, t.spectriteDark);
    rect(gx + 1, gy, 3, 4, t.spectriteColor);
    dot(gx + 1, gy + 1, "#ffffff"); dot(gx + 2, gy + 2, "#ffffff");

    if (options.scarf) {
      rect(left + 1, bottom - 7, t.bodyWidth - 2, 3, "#8a5cff");
      rect(left + 1, bottom - 5, t.bodyWidth - 2, 1, "#6d3fe0");
      rect(cx + 6, bottom - 4, 3, 5, "#8a5cff");
      rect(cx + 6, bottom, 3, 1, "#ffd94d");
    }

    // assinatura visual: bits do fingerprint, como código de DNA do token
    if (options.background !== false && options.signature !== false) {
      var bits = "";
      for (var h = 0; h < t.fingerprint.length; h++) bits += parseInt(t.fingerprint[h], 16).toString(2).padStart(4, "0");
      for (var bi = 0; bi < 32; bi++) {
        dot(4 + bi, 38, bits[bi] === "1" ? aura : "rgba(255,255,255,.16)");
      }
    }
    return { traits: t, width: GRID, height: GRID, pixels: px };
  }

  function draw(ctx, cx, cy, size, input, options) {
    options = options || {};
    var art = pixelsFor(input, options);
    var u = size / GRID, ox = cx - size / 2, oy = cy - size / 2;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    art.pixels.forEach(function (p) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(ox + p.x * u), Math.round(oy + p.y * u),
        Math.ceil(p.w * u), Math.ceil(p.h * u));
    });
    ctx.restore();
    return art.traits;
  }

  function drawPortrait(canvas, input) {
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return draw(ctx, canvas.width / 2, canvas.height / 2,
      Math.min(canvas.width, canvas.height), input, { background: true });
  }

  function svgFor(input, pixelSize) {
    var art = pixelsFor(input, { background: true });
    var scale = pixelSize || 16, size = GRID * scale;
    var body = art.pixels.map(function (p) {
      return '<rect x="' + p.x * scale + '" y="' + p.y * scale + '" width="' + p.w * scale +
        '" height="' + p.h * scale + '" fill="' + p.color + '"/>';
    }).join("");
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size +
      '" viewBox="0 0 ' + size + " " + size + '" shape-rendering="crispEdges">' + body + "</svg>";
  }

  function metadataFor(input) {
    var t = traitsFor(input);
    var svg = svgFor(input, 16);
    var image = "data:image/svg+xml;base64," +
      (typeof btoa === "function" ? btoa(unescape(encodeURIComponent(svg)))
        : Buffer.from(svg, "utf8").toString("base64"));
    function attr(name, value) { return { trait_type: name, value: value }; }
    return {
      name: t.displayName,
      description: "Spectrim original e único da Spectria. A imagem em pixel art é gerada de forma determinística a partir do endereço do contrato e do número do token; o mesmo token sempre reproduz a mesma imagem.",
      image: image,
      external_url: "https://spectria-game.github.io/",
      attributes: [
        attr("Nome próprio", t.name),
        attr("Tipo", t.typeName),
        attr("Raridade", t.rarityName),
        attr("Velocidade", t.speed),
        attr("Ímã", t.magnet),
        attr("Brilho", t.shine),
        attr("Cor do corpo", t.paletteName),
        attr("Padrão", t.pattern),
        attr("Olhos", t.eyes),
        attr("Boca", t.mouth),
        attr("Crista", t.crest),
        attr("Bochechas", t.cheeks),
        attr("Aura", t.aura),
        attr("Fundo", t.background),
        attr("Spectrite", t.spectriteName),
        attr("Contrato", t.contract),
        attr("Token", t.tokenId),
        attr("Assinatura visual", t.fingerprint),
        attr("Gerador", t.version)
      ]
    };
  }

  var api = {
    VERSION: VERSION, GRID: GRID, RARITIES: RARITIES,
    GIVEN_NAMES: GIVEN_NAMES, NAME_ROOTS: NAME_ROOTS, NAME_ENDINGS: NAME_ENDINGS, NAMES: ALL_NAMES,
    nameFor: nameFor, displayName: displayName,
    normalizeInput: normalizeInput, seedText: seedText,
    traitsFor: traitsFor, pixelsFor: pixelsFor,
    draw: draw, drawPortrait: drawPortrait,
    svgFor: svgFor, metadataFor: metadataFor
  };
  global.SpectrimVisual = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
