// src/lands.js
var LAND_TIERS = Object.freeze({
  common: Object.freeze({ key: "common", label: "Comum", royaltyWeight: 0.25, squares: 4, size: "2x2" }),
  rare: Object.freeze({ key: "rare", label: "Rara", royaltyWeight: 0.5, squares: 8, size: "2x4" }),
  epic: Object.freeze({ key: "epic", label: "\xC9pica", royaltyWeight: 1, squares: 16, size: "4x4" })
});
var LAND_AREAS = Object.freeze([
  Object.freeze({ id: "nevoa-baixa", name: "N\xE9voa Baixa" }),
  Object.freeze({ id: "lago-violeta", name: "Lago Violeta" }),
  Object.freeze({ id: "bosque-dos-sussurros", name: "Bosque dos Sussurros" }),
  Object.freeze({ id: "colinas-de-cristal", name: "Colinas de Cristal" }),
  Object.freeze({ id: "vale-da-aurora", name: "Vale da Aurora" }),
  Object.freeze({ id: "ruinas-do-farol", name: "Ru\xEDnas do Farol" }),
  Object.freeze({ id: "pantano-luminoso", name: "P\xE2ntano Luminoso" }),
  Object.freeze({ id: "jardim-sereno", name: "Jardim Sereno" }),
  Object.freeze({ id: "pico-da-lua", name: "Pico da Lua" })
]);
var EPIC_AREA_INDEXES = /* @__PURE__ */ new Set([3, 4, 5]);
function tierPatternForArea(areaIndex) {
  return EPIC_AREA_INDEXES.has(areaIndex) ? ["common", "common", "rare", "epic"] : ["common", "common", "common", "rare"];
}
var TEST_LANDS = Object.freeze(
  LAND_AREAS.flatMap(
    (area, areaIndex) => tierPatternForArea(areaIndex).map((tierKey, slot) => {
      const number = areaIndex * 4 + slot + 1;
      return Object.freeze({
        id: `land-${String(number).padStart(2, "0")}`,
        label: `Parcela L-${String(number).padStart(2, "0")}`,
        areaId: area.id,
        areaName: area.name,
        tier: tierKey,
        tierLabel: LAND_TIERS[tierKey].label,
        royaltyWeight: LAND_TIERS[tierKey].royaltyWeight,
        squares: LAND_TIERS[tierKey].squares,
        size: LAND_TIERS[tierKey].size
      });
    })
  )
);
var RENTAL_DURATIONS_HOURS = Object.freeze([1, 12]);
var RENTAL_SPLITS = Object.freeze([
  Object.freeze({ key: "50/50", ownerPercent: 50, playerPercent: 50 }),
  Object.freeze({ key: "70/30", ownerPercent: 70, playerPercent: 30 })
]);
var LAND_WORLD_CELL = 180;
var LAND_QUAD_ORIGINS = [[0, 0], [10, 0], [0, 10], [10, 10]];
var LAND_COMMON_OFFSETS = [[2, 2], [6, 3], [3, 6], [6, 6], [2, 5], [5, 2]];
function landMapRect(areaIndex, slot, tierKey) {
  const ax = areaIndex % 3 * 20;
  const ay = Math.floor(areaIndex / 3) * 20;
  const [qx, qy] = LAND_QUAD_ORIGINS[slot];
  let w;
  let h;
  let ox;
  let oy;
  if (tierKey === "common") {
    w = 2;
    h = 2;
    [ox, oy] = LAND_COMMON_OFFSETS[(areaIndex + slot * 2) % LAND_COMMON_OFFSETS.length];
  } else if (tierKey === "rare") {
    if (slot === 2) {
      w = 2;
      h = 4;
      ox = 3 + areaIndex % 3;
      oy = 3;
    } else {
      w = 4;
      h = 2;
      ox = 3;
      oy = 4 + areaIndex % 3;
    }
  } else {
    w = 4;
    h = 4;
    ox = 3;
    oy = 3;
  }
  return { x: ax + qx + ox, y: ay + qy + oy, w, h };
}
var LAND_PLOTS = Object.freeze(
  LAND_AREAS.flatMap(
    (area, areaIndex) => tierPatternForArea(areaIndex).map((tierKey, slot) => {
      const number = areaIndex * 4 + slot + 1;
      const rect = landMapRect(areaIndex, slot, tierKey);
      const cx = (rect.x + rect.w / 2) * 7200;
      const cy = (rect.y + rect.h / 2) * 7200;
      const width = rect.w * LAND_WORLD_CELL;
      const height = rect.h * LAND_WORLD_CELL;
      return Object.freeze({
        id: `land-${String(number).padStart(2, "0")}`,
        number,
        tier: tierKey,
        variant: number % 2 + 1,
        cx,
        cy,
        width,
        height,
        x: cx - width / 2,
        y: cy - height / 2,
        forSale: true
      });
    })
  )
);
function isInsideLand(x, y, margin = 0) {
  return LAND_PLOTS.some((land) => x > land.x - margin && x < land.x + land.width + margin && y > land.y - margin && y < land.y + land.height + margin);
}
function resolveLandCollision(x, y, radius = 26) {
  let px = x;
  let py = y;
  for (const land of LAND_PLOTS) {
    const closestX = Math.max(land.x, Math.min(land.x + land.width, px));
    const closestY = Math.max(land.y, Math.min(land.y + land.height, py));
    const dx = px - closestX;
    const dy = py - closestY;
    const dist = Math.hypot(dx, dy);
    if (dist >= radius) continue;
    if (dist > 0) {
      px = closestX + dx / dist * radius;
      py = closestY + dy / dist * radius;
    } else {
      const exits = [
        { d: px - land.x, x: land.x - radius, y: py },
        { d: land.x + land.width - px, x: land.x + land.width + radius, y: py },
        { d: py - land.y, x: px, y: land.y - radius },
        { d: land.y + land.height - py, x: px, y: land.y + land.height + radius }
      ].sort((a, b) => a.d - b.d);
      px = exits[0].x;
      py = exits[0].y;
    }
  }
  return { x: px, y: py };
}

// src/rules.js
var WORLD_SIZE = 432e3;
var DAILY_SPECTRE_CAP = 2e3;
var COLLECTOR_RADIUS = 420;
var RARITIES = Object.freeze({
  common: { label: "Comum", speed: 308, magnet: 50 },
  uncommon: { label: "Incomum", speed: 339, magnet: 70 },
  rare: { label: "Raro", speed: 370, magnet: 100 },
  epic: { label: "\xC9pico", speed: 407, magnet: 120 },
  legendary: { label: "Lend\xE1rio", speed: 446, magnet: 150 }
});
var PEBBLE_TYPES = Object.freeze([
  { type: "baishu", name: "Baishu", rarity: "common", value: 1, weight: 70 },
  { type: "zijing", name: "Zijing", rarity: "uncommon", value: 2, weight: 18 },
  { type: "feicui", name: "Feicui", rarity: "rare", value: 5, weight: 8 },
  { type: "hongbao", name: "Hongbao", rarity: "epic", value: 10, weight: 3 },
  { type: "zuanshi", name: "Zuanshi", rarity: "legendary", value: 25, weight: 1 }
]);
var COLLECTORS = Object.freeze(
  [72e3, 216e3, 36e4].flatMap(
    (y, row) => [72e3, 216e3, 36e4].map((x, col) => ({
      id: `collector-${row * 3 + col + 1}`,
      x,
      y,
      radius: COLLECTOR_RADIUS
    }))
  )
);
function emptyInventory() {
  return Object.fromEntries(PEBBLE_TYPES.map(({ type }) => [type, 0]));
}
function inventoryPoints(inventory) {
  return PEBBLE_TYPES.reduce(
    (total, pebble) => total + (Number(inventory?.[pebble.type]) || 0) * pebble.value,
    0
  );
}
function clampWorld(value) {
  return Math.min(WORLD_SIZE, Math.max(0, value));
}
function movePlayer(player, intent, elapsedMs) {
  const rarity = RARITIES[player.rarity] ?? RARITIES.common;
  const dx = Number(intent?.dx) || 0;
  const dy = Number(intent?.dy) || 0;
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length === 0) return { ...player };
  const cappedElapsedMs = Math.min(250, Math.max(0, Number(elapsedMs) || 0));
  const effectiveSpeed = Number(player.effectiveWorldSpeed) > 0 ? Number(player.effectiveWorldSpeed) : rarity.speed;
  const distance = effectiveSpeed * (cappedElapsedMs / 1e3);
  const moved = resolveLandCollision(
    clampWorld(player.x + dx / length * distance),
    clampWorld(player.y + dy / length * distance),
    26
  );
  return { ...player, x: clampWorld(moved.x), y: clampWorld(moved.y) };
}
function canCollect(player, pebble) {
  const rarity = RARITIES[player.rarity] ?? RARITIES.common;
  const effectiveMagnet = Number(player.effectiveMagnetRadius) > 0 ? Number(player.effectiveMagnetRadius) : rarity.magnet;
  return Math.hypot(player.x - pebble.x, player.y - pebble.y) <= effectiveMagnet;
}
function collectNearby(player, pebbles) {
  const collected = [];
  const remaining = [];
  const carried = { ...emptyInventory(), ...player.carried ?? {} };
  for (const pebble of pebbles) {
    if (canCollect(player, pebble)) {
      collected.push(pebble);
      carried[pebble.type] = (carried[pebble.type] || 0) + 1;
    } else {
      remaining.push(pebble);
    }
  }
  return { player: { ...player, carried }, collected, remaining };
}
function nearestCollector(player) {
  let nearest = null;
  for (const collector of COLLECTORS) {
    const distance = Math.hypot(player.x - collector.x, player.y - collector.y);
    if (!nearest || distance < nearest.distance) nearest = { collector, distance };
  }
  return nearest;
}
function deliverToCollector(player) {
  const nearest = nearestCollector(player);
  if (!nearest || nearest.distance > nearest.collector.radius) {
    return { ok: false, reason: "too_far_from_collector", player, deliveredPoints: 0 };
  }
  const carried = { ...emptyInventory(), ...player.carried ?? {} };
  const delivered = { ...emptyInventory(), ...player.delivered ?? {} };
  let deliveredPoints = 0;
  for (const pebble of PEBBLE_TYPES) {
    const amount = Number(carried[pebble.type]) || 0;
    delivered[pebble.type] += amount;
    deliveredPoints += amount * pebble.value;
    carried[pebble.type] = 0;
  }
  return {
    ok: true,
    collectorId: nearest.collector.id,
    deliveredPoints,
    player: { ...player, carried, delivered }
  };
}
function maxGrossForPlayerAmount(playerAmount) {
  if (playerAmount <= 0) return 0;
  return Math.floor(((playerAmount + 1) * 10 - 1) / 9);
}
function convertDelivered(player, requestedPoints, dayKey2) {
  const delivered = { ...emptyInventory(), ...player.delivered ?? {} };
  const availablePoints = inventoryPoints(delivered);
  const alreadyConvertedToday = player.conversionDay === dayKey2 ? Number(player.convertedToday) || 0 : 0;
  const remainingCap = Math.max(0, DAILY_SPECTRE_CAP - alreadyConvertedToday);
  const requested = requestedPoints === void 0 ? availablePoints : Math.max(0, Math.floor(Number(requestedPoints) || 0));
  const grossWanted = Math.min(availablePoints, requested);
  const gross = Math.min(grossWanted, maxGrossForPlayerAmount(remainingCap));
  const playerAmount = Math.floor(gross * 0.9);
  const houseAmount = gross - playerAmount;
  let pointsToConsume = gross;
  for (const pebble of PEBBLE_TYPES) {
    if (pointsToConsume <= 0) break;
    const available = Number(delivered[pebble.type]) || 0;
    const consume = Math.min(available, Math.floor(pointsToConsume / pebble.value));
    delivered[pebble.type] -= consume;
    pointsToConsume -= consume * pebble.value;
  }
  if (pointsToConsume > 0) {
    const pebble = PEBBLE_TYPES.find((item) => item.value >= pointsToConsume && delivered[item.type] > 0);
    if (pebble) {
      delivered[pebble.type] -= 1;
      delivered.baishu += pebble.value - pointsToConsume;
      pointsToConsume = 0;
    }
  }
  return {
    gross,
    playerAmount,
    houseAmount,
    remainingCap: remainingCap - playerAmount,
    player: {
      ...player,
      delivered,
      spectre: (Number(player.spectre) || 0) + playerAmount,
      conversionDay: dayKey2,
      convertedToday: alreadyConvertedToday + playerAmount
    }
  };
}
function reserveDeliveredPoints(player, grossPoints) {
  const gross = Math.floor(Number(grossPoints) || 0);
  const delivered = { ...emptyInventory(), ...player.delivered ?? {} };
  if (gross <= 0 || gross > inventoryPoints(delivered)) {
    return { ok: false, reason: "insufficient_delivered_points", player };
  }
  let pointsToConsume = gross;
  for (const pebble of PEBBLE_TYPES) {
    if (pointsToConsume <= 0) break;
    const available = Number(delivered[pebble.type]) || 0;
    const consume = Math.min(available, Math.floor(pointsToConsume / pebble.value));
    delivered[pebble.type] -= consume;
    pointsToConsume -= consume * pebble.value;
  }
  if (pointsToConsume > 0) {
    const pebble = PEBBLE_TYPES.find((item) => item.value >= pointsToConsume && delivered[item.type] > 0);
    if (!pebble) return { ok: false, reason: "insufficient_delivered_points", player };
    delivered[pebble.type] -= 1;
    delivered.baishu += pebble.value - pointsToConsume;
  }
  return { ok: true, gross, player: { ...player, delivered } };
}
function refundDeliveredPoints(player, grossPoints) {
  const gross = Math.max(0, Math.floor(Number(grossPoints) || 0));
  const delivered = { ...emptyInventory(), ...player.delivered ?? {} };
  delivered.baishu += gross;
  return { ...player, delivered };
}
function pickPebbleType(randomValue) {
  const totalWeight = PEBBLE_TYPES.reduce((sum, pebble) => sum + pebble.weight, 0);
  let cursor = Math.min(0.999999, Math.max(0, randomValue)) * totalWeight;
  for (const pebble of PEBBLE_TYPES) {
    cursor -= pebble.weight;
    if (cursor < 0) return pebble;
  }
  return PEBBLE_TYPES[0];
}
function spawnPebble(id, random = Math.random, center = null) {
  const definition = pickPebbleType(random());
  let x = 100;
  let y = 100;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (center && random() < 0.85) {
      const angle = random() * Math.PI * 2;
      const dist = 170 + Math.sqrt(random()) * 1330;
      x = clampWorld(center.x + Math.cos(angle) * dist);
      y = clampWorld(center.y + Math.sin(angle) * dist);
    } else if (random() < 0.75) {
      const collector = COLLECTORS[Math.floor(random() * COLLECTORS.length) % COLLECTORS.length];
      const angle = random() * Math.PI * 2;
      const dist = 240 + Math.sqrt(random()) * 5200;
      x = clampWorld(collector.x + Math.cos(angle) * dist);
      y = clampWorld(collector.y + Math.sin(angle) * dist);
    } else {
      x = random() * WORLD_SIZE;
      y = random() * WORLD_SIZE;
    }
    if (!isInsideLand(x, y, 40)) break;
    x = 100;
    y = 100;
  }
  return {
    id,
    type: definition.type,
    name: definition.name,
    rarity: definition.rarity,
    value: definition.value,
    x: Math.round(x),
    y: Math.round(y)
  };
}
function validateJoin(message) {
  const id = String(message?.id ?? "").trim();
  const name = String(message?.name ?? "").trim().slice(0, 32);
  const rarity = String(message?.rarity ?? "common");
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(id)) return { ok: false, reason: "invalid_id" };
  if (name.length < 2) return { ok: false, reason: "invalid_name" };
  if (!RARITIES[rarity]) return { ok: false, reason: "invalid_rarity" };
  return { ok: true, id, name, rarity };
}
function validateMessage(raw) {
  if (typeof raw !== "string" || raw.length > 4096) return { ok: false, reason: "invalid_size" };
  let message;
  try {
    message = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return { ok: false, reason: "invalid_message" };
  }
  if (!["join", "move", "deliver", "convert", "ping"].includes(message.type)) {
    return { ok: false, reason: "unknown_type" };
  }
  if (message.type === "move") {
    if (!Number.isFinite(Number(message.dx)) || !Number.isFinite(Number(message.dy))) {
      return { ok: false, reason: "invalid_move" };
    }
  }
  if (message.type === "convert" && message.points !== void 0) {
    const points = Number(message.points);
    if (!Number.isFinite(points) || points < 0 || points > 1e6) {
      return { ok: false, reason: "invalid_points" };
    }
  }
  return { ok: true, message };
}

// src/effective-config.js
var RARITY_KEYS = Object.freeze(["common", "uncommon", "rare", "epic", "legendary"]);
var RARITY_LABELS = Object.freeze(["Comum", "Incomum", "Raro", "\xC9pico", "Lend\xE1rio"]);
var ITEM_SLOTS = Object.freeze([
  Object.freeze({ slot: 0, key: "head", label: "Cabe\xE7a", status: "experience", statusLabel: "experi\xEAncia" }),
  Object.freeze({ slot: 1, key: "face", label: "Rosto", status: "shine", statusLabel: "brilho" }),
  Object.freeze({ slot: 2, key: "body", label: "Corpo", status: "speed", statusLabel: "velocidade" }),
  Object.freeze({ slot: 3, key: "floating", label: "Flutuante", status: "magnet", statusLabel: "\xEDm\xE3" }),
  Object.freeze({ slot: 4, key: "aura", label: "Aura", status: "bond", statusLabel: "v\xEDnculo" })
]);
function itemBonusForRarity(rarity) {
  const value = Number(rarity);
  if (!Number.isInteger(value) || value < 0 || value > 4) {
    throw new RangeError("item rarity must be an integer from 0 to 4");
  }
  return (value + 1) / 10;
}
function finiteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}
function normalizeTraits(traits = {}) {
  const rarity = Math.min(4, Math.max(0, Math.trunc(finiteNumber(traits.rarity, 0))));
  return {
    rarity,
    rarityKey: RARITY_KEYS[rarity],
    rarityLabel: RARITY_LABELS[rarity],
    speed: Math.min(5, Math.max(1, finiteNumber(traits.speed, 1))),
    magnet: Math.min(5, Math.max(1, finiteNumber(traits.magnet, 1))),
    shine: Math.max(0, finiteNumber(traits.shine, 0)),
    bond: Math.max(0, finiteNumber(traits.bond, 0)),
    xp: Math.max(0, finiteNumber(traits.xp, 0))
  };
}
function normalizeEquippedItems(equippedItems = []) {
  const bySlot = /* @__PURE__ */ new Map();
  for (const raw of equippedItems ?? []) {
    if (!raw || Number(raw.itemId ?? raw.id ?? 0) === 0) continue;
    const slot = Number(raw.slot);
    if (!Number.isInteger(slot) || slot < 0 || slot > 4) {
      throw new RangeError("equipped item slot must be an integer from 0 to 4");
    }
    if (bySlot.has(slot)) throw new Error(`duplicate equipped item in slot ${slot}`);
    const rarity = Number(raw.rarity);
    const definition = ITEM_SLOTS[slot];
    bySlot.set(slot, {
      itemId: String(raw.itemId ?? raw.id),
      slot,
      slotKey: definition.key,
      slotLabel: definition.label,
      status: definition.status,
      statusLabel: definition.statusLabel,
      rarity,
      rarityKey: RARITY_KEYS[rarity],
      rarityLabel: RARITY_LABELS[rarity],
      bonus: itemBonusForRarity(rarity)
    });
  }
  return [...bySlot.values()].sort((a, b) => a.slot - b.slot);
}
function calculateEffectiveConfig({ spectrimId = null, owner = null, traits = {}, equippedItems = [] } = {}) {
  const base = normalizeTraits(traits);
  const items = normalizeEquippedItems(equippedItems);
  const unlockedSlots = base.rarity + 1;
  if (items.length > unlockedSlots) {
    throw new Error(`equipped item count ${items.length} exceeds unlocked slots ${unlockedSlots}`);
  }
  const bonuses = { experience: 0, shine: 0, speed: 0, magnet: 0, bond: 0 };
  for (const item of items) bonuses[item.status] += item.bonus;
  const rarityRules = RARITIES[base.rarityKey];
  const effectiveSpeedStat = base.speed + bonuses.speed;
  const effectiveMagnetStat = base.magnet + bonuses.magnet;
  const worldSpeed = rarityRules.speed + bonuses.speed * 20;
  const magnetRadius = rarityRules.magnet + bonuses.magnet * 20;
  return {
    spectrimId: spectrimId === null ? null : String(spectrimId),
    owner,
    rarity: base.rarity,
    rarityKey: base.rarityKey,
    rarityLabel: base.rarityLabel,
    unlockedSlots,
    equippedCount: items.length,
    equippedItems: items,
    base: {
      speed: base.speed,
      magnet: base.magnet,
      shine: base.shine,
      bond: base.bond,
      xp: base.xp,
      worldSpeed: rarityRules.speed,
      magnetRadius: rarityRules.magnet
    },
    bonuses,
    effective: {
      speed: effectiveSpeedStat,
      magnet: effectiveMagnetStat,
      shine: base.shine + bonuses.shine,
      bond: base.bond + bonuses.bond,
      experienceMultiplier: 1 + bonuses.experience,
      worldSpeed,
      magnetRadius,
      sprint: false
    },
    authority: {
      contractStores: "ownership and equipped configuration",
      serverApplies: "visual/status effect, movement maximum and magnet radius"
    }
  };
}

// src/chain.js
var SAIGON_CHAIN_ID = 202601;
var SAIGON_CHAIN_ID_HEX = "0x31769";
var SAIGON_RPC_URL = "https://saigon-testnet.roninchain.com/rpc";
var SAIGON_EXPLORER_URL = "https://saigon-explorer.roninchain.com";
var SAIGON_CONTRACTS = Object.freeze({
  SpectreToken: "0x3D6A7E154C9E6D5688348C4AED57d290e6Aa2E51",
  SpectrimNFT: "0xf60Ef5116DFA76Fc85703f293f7Ad36526a8238c",
  SpectriaItems: "0xa66C2De99F9Aa7a0226180b65955eAbb2163Fb5C",
  PebbleConverter: "0x15268f1cA93D193e27f134CEbBA4795a1EdAE302",
  SpectreVesting: "0x453533B2F0342af66560c5E939aB9015Fd18Ac8C",
  SpectriaEquipment: "0x8CBE39584f17A611602d306DBF4aab3Db3BC9322"
});
var SELECTORS = Object.freeze({
  balanceOf: "0x70a08231",
  cap: "0x355274ea",
  totalSupply: "0x18160ddd",
  ownerOf: "0x6352211e",
  traitsOf: "0x5efab6e4",
  unlockedSlots: "0x35f7c4a0",
  totalMinted: "0xa2309ff8",
  maxSupply: "0xd5abeb01",
  items: "0xbfb231d2",
  itemBalanceOf: "0x00fdd58e",
  dailyCapPlayerAmount: "0x801c1672",
  houseWallet: "0x77818f02",
  serverSigner: "0x31af1908",
  convertedPlayerOnDay: "0xa8f814e6",
  usedReceipt: "0xcd275dbf",
  getEquipped: "0xf2ae16bb",
  equippedCount: "0x1e964910"
});
function isAddress(value) {
  return typeof value === "string" && /^0x[0-9a-fA-F]{40}$/.test(value);
}
function normalizeAddress(value) {
  if (!isAddress(value)) throw new TypeError("invalid EVM address");
  return `0x${value.slice(2).toLowerCase()}`;
}
function word(value) {
  const bigint = typeof value === "bigint" ? value : BigInt(value);
  if (bigint < 0n) throw new RangeError("ABI word cannot be negative");
  return bigint.toString(16).padStart(64, "0");
}
function addressWord(address) {
  return normalizeAddress(address).slice(2).padStart(64, "0");
}
function bytes32Word(value) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(value)) throw new TypeError("invalid bytes32");
  return value.slice(2).toLowerCase();
}
function words(hex) {
  if (typeof hex !== "string" || !hex.startsWith("0x")) throw new Error("invalid eth_call result");
  const body = hex.slice(2);
  if (body.length % 64 !== 0) throw new Error("invalid ABI word length");
  const result = [];
  for (let i = 0; i < body.length; i += 64) result.push(body.slice(i, i + 64));
  return result;
}
function uintWord(hexWord) {
  return BigInt(`0x${hexWord}`);
}
function addressFromWord(hexWord) {
  return `0x${hexWord.slice(24).toLowerCase()}`;
}
function formatEther(value) {
  const bigint = BigInt(value);
  const whole = bigint / 10n ** 18n;
  const fraction = (bigint % 10n ** 18n).toString().padStart(18, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}
var SaigonChainReader = class {
  constructor({ rpcUrl = SAIGON_RPC_URL, contracts = SAIGON_CONTRACTS, fetchImpl = globalThis.fetch } = {}) {
    if (typeof fetchImpl !== "function") throw new TypeError("fetch implementation is required");
    this.rpcUrl = rpcUrl;
    this.contracts = { ...SAIGON_CONTRACTS, ...contracts };
    this.fetchImpl = fetchImpl === globalThis.fetch ? fetchImpl.bind(globalThis) : fetchImpl;
    this.nextId = 1;
    this.chainChecked = false;
  }
  async rpc(method, params = []) {
    const response = await this.fetchImpl(this.rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: this.nextId++, method, params })
    });
    if (!response.ok) throw new Error(`Saigon RPC HTTP ${response.status}`);
    const payload = await response.json();
    if (payload.error) throw new Error(`Saigon RPC error: ${payload.error.message ?? "unknown"}`);
    return payload.result;
  }
  async assertSaigon() {
    if (this.chainChecked) return SAIGON_CHAIN_ID;
    const chainIdHex = await this.rpc("eth_chainId");
    const chainId = Number(BigInt(chainIdHex));
    if (chainId !== SAIGON_CHAIN_ID) {
      throw new Error(`refusing non-Saigon chain ${chainId}; expected ${SAIGON_CHAIN_ID}`);
    }
    this.chainChecked = true;
    return chainId;
  }
  async call(contractName, data) {
    await this.assertSaigon();
    const to = this.contracts[contractName];
    if (!isAddress(to)) throw new Error(`${contractName} address is not configured`);
    return this.rpc("eth_call", [{ to, data }, "latest"]);
  }
  async spectreBalance(address) {
    const result = await this.call("SpectreToken", SELECTORS.balanceOf + addressWord(address));
    return uintWord(words(result)[0]);
  }
  async spectrimBalance(address) {
    const result = await this.call("SpectrimNFT", SELECTORS.balanceOf + addressWord(address));
    return uintWord(words(result)[0]);
  }
  async itemBalance(address, itemId) {
    const result = await this.call(
      "SpectriaItems",
      SELECTORS.itemBalanceOf + addressWord(address) + word(itemId)
    );
    return uintWord(words(result)[0]);
  }
  async itemInfo(itemId) {
    const result = await this.call("SpectriaItems", SELECTORS.items + word(itemId));
    const [slot, rarity, cap, minted, exists] = words(result).map(uintWord);
    return {
      itemId: String(itemId),
      slot: Number(slot),
      rarity: Number(rarity),
      cap: cap.toString(),
      minted: minted.toString(),
      exists: exists !== 0n
    };
  }
  async spectrim(spectrimId) {
    const [ownerResult, traitsResult, unlockedResult] = await Promise.all([
      this.call("SpectrimNFT", SELECTORS.ownerOf + word(spectrimId)),
      this.call("SpectrimNFT", SELECTORS.traitsOf + word(spectrimId)),
      this.call("SpectrimNFT", SELECTORS.unlockedSlots + word(spectrimId))
    ]);
    const traitWords = words(traitsResult).map(uintWord);
    return {
      spectrimId: String(spectrimId),
      owner: addressFromWord(words(ownerResult)[0]),
      traits: {
        rarity: Number(traitWords[0]),
        speed: Number(traitWords[1]),
        magnet: Number(traitWords[2]),
        shine: Number(traitWords[3]),
        bond: Number(traitWords[4]),
        xp: Number(traitWords[5])
      },
      unlockedSlots: Number(uintWord(words(unlockedResult)[0]))
    };
  }
  async equippedItems(spectrimId) {
    if (!isAddress(this.contracts.SpectriaEquipment)) {
      return { configured: false, itemIds: [0, 0, 0, 0, 0], items: [] };
    }
    const result = await this.call("SpectriaEquipment", SELECTORS.getEquipped + word(spectrimId));
    const itemIds = words(result).map((item) => uintWord(item));
    const items = [];
    for (const itemId of itemIds) {
      if (itemId === 0n) continue;
      const info = await this.itemInfo(itemId);
      if (!info.exists) throw new Error(`equipped item ${itemId} does not exist in SpectriaItems`);
      items.push(info);
    }
    return {
      configured: true,
      itemIds: itemIds.map((itemId) => itemId.toString()),
      items
    };
  }
  async converterState(address, day = Math.floor(Date.now() / 864e5)) {
    const [capResult, houseResult, signerResult, convertedResult, pool] = await Promise.all([
      this.call("PebbleConverter", SELECTORS.dailyCapPlayerAmount),
      this.call("PebbleConverter", SELECTORS.houseWallet),
      this.call("PebbleConverter", SELECTORS.serverSigner),
      address ? this.call(
        "PebbleConverter",
        SELECTORS.convertedPlayerOnDay + addressWord(address) + word(day)
      ) : Promise.resolve(`0x${word(0)}`),
      this.spectreBalance(this.contracts.PebbleConverter)
    ]);
    const dailyCap = uintWord(words(capResult)[0]);
    const convertedToday = uintWord(words(convertedResult)[0]);
    return {
      address: this.contracts.PebbleConverter,
      dailyCapPlayerSpectre: formatEther(dailyCap),
      convertedTodaySpectre: formatEther(convertedToday),
      remainingTodaySpectre: formatEther(dailyCap > convertedToday ? dailyCap - convertedToday : 0n),
      houseWallet: addressFromWord(words(houseResult)[0]),
      serverSigner: addressFromWord(words(signerResult)[0]),
      poolSpectre: formatEther(pool),
      day
    };
  }
  async usedReceipt(receiptId) {
    const result = await this.call("PebbleConverter", SELECTORS.usedReceipt + bytes32Word(receiptId));
    return uintWord(words(result)[0]) !== 0n;
  }
  async summary() {
    const [blockHex, capResult, supplyResult, mintedResult, maxSupplyResult, converter] = await Promise.all([
      this.rpc("eth_blockNumber"),
      this.call("SpectreToken", SELECTORS.cap),
      this.call("SpectreToken", SELECTORS.totalSupply),
      this.call("SpectrimNFT", SELECTORS.totalMinted),
      this.call("SpectrimNFT", SELECTORS.maxSupply),
      this.converterState(null)
    ]);
    return {
      network: "Ronin Saigon testnet",
      chainId: SAIGON_CHAIN_ID,
      chainIdHex: SAIGON_CHAIN_ID_HEX,
      block: Number(BigInt(blockHex)),
      realMoney: false,
      contracts: this.contracts,
      spectre: {
        cap: formatEther(uintWord(words(capResult)[0])),
        totalSupply: formatEther(uintWord(words(supplyResult)[0]))
      },
      spectrim: {
        totalMinted: uintWord(words(mintedResult)[0]).toString(),
        maxSupply: uintWord(words(maxSupplyResult)[0]).toString()
      },
      converter,
      explorer: SAIGON_EXPLORER_URL
    };
  }
  async playerState({ address, spectrimId = null, itemIds = [] } = {}) {
    const normalized = normalizeAddress(address);
    const [spectre, spectrimCount, converter] = await Promise.all([
      this.spectreBalance(normalized),
      this.spectrimBalance(normalized),
      this.converterState(normalized)
    ]);
    const itemBalances = [];
    for (const itemId of itemIds) {
      const [info, balance] = await Promise.all([
        this.itemInfo(itemId),
        this.itemBalance(normalized, itemId)
      ]);
      itemBalances.push({ ...info, balance: balance.toString() });
    }
    let spectrim = null;
    let equipment = null;
    let effectiveConfig = null;
    if (spectrimId !== null && spectrimId !== void 0 && spectrimId !== "") {
      spectrim = await this.spectrim(spectrimId);
      equipment = await this.equippedItems(spectrimId);
      effectiveConfig = calculateEffectiveConfig({
        spectrimId,
        owner: spectrim.owner,
        traits: spectrim.traits,
        equippedItems: equipment.items
      });
    }
    return {
      network: "Ronin Saigon testnet",
      chainId: SAIGON_CHAIN_ID,
      realMoney: false,
      address: normalized,
      spectreBalance: formatEther(spectre),
      spectrimBalance: spectrimCount.toString(),
      itemBalances,
      spectrim,
      equipment,
      effectiveConfig,
      converter
    };
  }
};
function chainReaderFromEnv(env = {}) {
  return new SaigonChainReader({
    rpcUrl: env.SAIGON_RPC_URL || SAIGON_RPC_URL,
    contracts: {
      SpectriaEquipment: env.SPECTRIA_EQUIPMENT_ADDRESS || SAIGON_CONTRACTS.SpectriaEquipment
    }
  });
}

// src/conversion-receipt.js
var MASK_64 = (1n << 64n) - 1n;
var KECCAK_ROUND_CONSTANTS = [
  0x0000000000000001n,
  0x0000000000008082n,
  0x800000000000808an,
  0x8000000080008000n,
  0x000000000000808bn,
  0x0000000080000001n,
  0x8000000080008081n,
  0x8000000000008009n,
  0x000000000000008an,
  0x0000000000000088n,
  0x0000000080008009n,
  0x000000008000000an,
  0x000000008000808bn,
  0x800000000000008bn,
  0x8000000000008089n,
  0x8000000000008003n,
  0x8000000000008002n,
  0x8000000000000080n,
  0x000000000000800an,
  0x800000008000000an,
  0x8000000080008081n,
  0x8000000000008080n,
  0x0000000080000001n,
  0x8000000080008008n
];
var KECCAK_ROTATION = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14]
];
function rotateLeft64(value, shift) {
  if (shift === 0) return value & MASK_64;
  const s = BigInt(shift);
  return (value << s | value >> 64n - s) & MASK_64;
}
function keccakF1600(state) {
  for (const roundConstant of KECCAK_ROUND_CONSTANTS) {
    const c = [];
    const d = [];
    for (let x = 0; x < 5; x++) {
      c[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    for (let x = 0; x < 5; x++) {
      d[x] = c[(x + 4) % 5] ^ rotateLeft64(c[(x + 1) % 5], 1);
    }
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) state[x + 5 * y] ^= d[x];
    }
    const b = new Array(25).fill(0n);
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotateLeft64(
          state[x + 5 * y],
          KECCAK_ROTATION[x][y]
        );
      }
    }
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        state[x + 5 * y] = b[x + 5 * y] ^ ~b[(x + 1) % 5 + 5 * y] & MASK_64 & b[(x + 2) % 5 + 5 * y];
      }
    }
    state[0] ^= roundConstant;
  }
}
function keccak256(bytes) {
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const rate = 136;
  const state = new Array(25).fill(0n);
  function absorb(block) {
    for (let i = 0; i < block.length; i++) {
      const lane = Math.floor(i / 8);
      state[lane] ^= BigInt(block[i]) << BigInt(i % 8 * 8);
    }
    keccakF1600(state);
  }
  let offset = 0;
  while (offset + rate <= input.length) {
    absorb(input.slice(offset, offset + rate));
    offset += rate;
  }
  const finalBlock = new Uint8Array(rate);
  finalBlock.set(input.slice(offset));
  finalBlock[input.length - offset] ^= 1;
  finalBlock[rate - 1] ^= 128;
  absorb(finalBlock);
  const output = new Uint8Array(32);
  for (let i = 0; i < output.length; i++) {
    output[i] = Number(state[Math.floor(i / 8)] >> BigInt(i % 8 * 8) & 0xffn);
  }
  return output;
}
function bytesToHex(bytes) {
  return `0x${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}
function hexToBytes(hex) {
  if (typeof hex !== "string" || !/^0x(?:[0-9a-fA-F]{2})*$/.test(hex)) {
    throw new TypeError("invalid hex bytes");
  }
  const body = hex.slice(2);
  const bytes = new Uint8Array(body.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(body.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}
function keccak256Hex(bytes) {
  return bytesToHex(keccak256(bytes));
}
var FIELD_P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
var CURVE_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
var GENERATOR = Object.freeze({
  x: 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
  y: 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n
});
function mod(value, modulus = FIELD_P) {
  const result = value % modulus;
  return result >= 0n ? result : result + modulus;
}
function modInverse(value, modulus) {
  let [oldR, r] = [mod(value, modulus), modulus];
  let [oldS, s] = [1n, 0n];
  while (r !== 0n) {
    const quotient = oldR / r;
    [oldR, r] = [r, oldR - quotient * r];
    [oldS, s] = [s, oldS - quotient * s];
  }
  if (oldR !== 1n) throw new Error("value is not invertible");
  return mod(oldS, modulus);
}
function pointAdd(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.x === b.x && mod(a.y + b.y) === 0n) return null;
  const slope = a.x === b.x && a.y === b.y ? mod(3n * a.x * a.x * modInverse(2n * a.y, FIELD_P)) : mod((b.y - a.y) * modInverse(b.x - a.x, FIELD_P));
  const x = mod(slope * slope - a.x - b.x);
  const y = mod(slope * (a.x - x) - a.y);
  return { x, y };
}
function pointMultiply(scalar, point = GENERATOR) {
  let result = null;
  let addend = point;
  let k = mod(scalar, CURVE_N);
  while (k > 0n) {
    if (k & 1n) result = pointAdd(result, addend);
    addend = pointAdd(addend, addend);
    k >>= 1n;
  }
  return result;
}
function bigintToBytes(value, length = 32) {
  const hex = value.toString(16).padStart(length * 2, "0");
  return hexToBytes(`0x${hex}`);
}
function bytesToBigint(bytes) {
  return BigInt(bytesToHex(bytes));
}
function parsePrivateKey(privateKey) {
  const bytes = typeof privateKey === "string" ? hexToBytes(privateKey) : privateKey;
  if (!(bytes instanceof Uint8Array) || bytes.length !== 32) {
    throw new TypeError("server signer private key must be 32 bytes");
  }
  const value = bytesToBigint(bytes);
  if (value <= 0n || value >= CURVE_N) throw new RangeError("invalid secp256k1 private key");
  return { bytes: new Uint8Array(bytes), value };
}
function privateKeyToAddress(privateKey) {
  const { value } = parsePrivateKey(privateKey);
  const publicPoint = pointMultiply(value);
  const publicBytes = new Uint8Array(64);
  publicBytes.set(bigintToBytes(publicPoint.x), 0);
  publicBytes.set(bigintToBytes(publicPoint.y), 32);
  return `0x${bytesToHex(keccak256(publicBytes)).slice(-40)}`;
}
async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, dataBytes));
}
function concatBytes(...parts) {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}
async function deterministicNonce(privateKeyBytes, messageHashBytes) {
  const reducedHash = bigintToBytes(mod(bytesToBigint(messageHashBytes), CURVE_N));
  let v = new Uint8Array(32).fill(1);
  let k = new Uint8Array(32).fill(0);
  k = await hmacSha256(k, concatBytes(v, Uint8Array.of(0), privateKeyBytes, reducedHash));
  v = await hmacSha256(k, v);
  k = await hmacSha256(k, concatBytes(v, Uint8Array.of(1), privateKeyBytes, reducedHash));
  v = await hmacSha256(k, v);
  while (true) {
    v = await hmacSha256(k, v);
    const candidate = bytesToBigint(v);
    if (candidate > 0n && candidate < CURVE_N) return candidate;
    k = await hmacSha256(k, concatBytes(v, Uint8Array.of(0)));
    v = await hmacSha256(k, v);
  }
}
async function signHash(privateKey, messageHashBytes) {
  const { bytes, value: privateValue } = parsePrivateKey(privateKey);
  const z = bytesToBigint(messageHashBytes);
  const nonce = await deterministicNonce(bytes, messageHashBytes);
  const point = pointMultiply(nonce);
  const r = mod(point.x, CURVE_N);
  if (r === 0n) throw new Error("invalid ECDSA r");
  let s = mod(modInverse(nonce, CURVE_N) * (z + r * privateValue), CURVE_N);
  if (s === 0n) throw new Error("invalid ECDSA s");
  let recoveryId = Number(point.y & 1n) | (point.x >= CURVE_N ? 2 : 0);
  if (s > CURVE_N / 2n) {
    s = CURVE_N - s;
    recoveryId ^= 1;
  }
  const signature = new Uint8Array(65);
  signature.set(bigintToBytes(r), 0);
  signature.set(bigintToBytes(s), 32);
  signature[64] = 27 + recoveryId;
  return bytesToHex(signature);
}
function abiWord(value) {
  return bigintToBytes(BigInt(value));
}
function abiAddress(address) {
  const bytes = new Uint8Array(32);
  bytes.set(hexToBytes(normalizeAddress(address)), 12);
  return bytes;
}
function conversionDigest({ chainId = SAIGON_CHAIN_ID, converter, player, grossPoints, receiptId, expiry }) {
  if (Number(chainId) !== SAIGON_CHAIN_ID) {
    throw new Error(`refusing conversion receipt for non-Saigon chain ${chainId}`);
  }
  if (!isAddress(converter) || !isAddress(player)) throw new TypeError("converter/player address required");
  if (!/^0x[0-9a-fA-F]{64}$/.test(receiptId)) throw new TypeError("receiptId must be bytes32");
  const gross = BigInt(grossPoints);
  const expiryValue = BigInt(expiry);
  if (gross <= 0n) throw new RangeError("grossPoints must be positive");
  if (expiryValue <= 0n) throw new RangeError("expiry must be positive");
  const encoded = concatBytes(
    abiWord(chainId),
    abiAddress(converter),
    abiAddress(player),
    abiWord(gross),
    hexToBytes(receiptId),
    abiWord(expiryValue)
  );
  return keccak256Hex(encoded);
}
function createReceiptId({ player, grossPoints, nonce }) {
  const material = new TextEncoder().encode(
    `spectria-saigon-conversion:${normalizeAddress(player)}:${grossPoints}:${nonce}`
  );
  return keccak256Hex(material);
}
async function signConversionReceipt({
  privateKey,
  chainId = SAIGON_CHAIN_ID,
  converter,
  player,
  grossPoints,
  receiptId,
  expiry,
  nowSeconds = Math.floor(Date.now() / 1e3)
}) {
  if (BigInt(expiry) <= BigInt(nowSeconds)) throw new RangeError("conversion receipt already expired");
  const digest = conversionDigest({ chainId, converter, player, grossPoints, receiptId, expiry });
  const prefix = new TextEncoder().encode("Ethereum Signed Message:\n32");
  const signedHash = keccak256(concatBytes(prefix, hexToBytes(digest)));
  const signature = await signHash(privateKey, signedHash);
  return {
    chainId: SAIGON_CHAIN_ID,
    converter: normalizeAddress(converter),
    player: normalizeAddress(player),
    grossPoints: Number(grossPoints),
    receiptId: receiptId.toLowerCase(),
    expiry: Number(expiry),
    digest,
    signer: privateKeyToAddress(privateKey),
    signature
  };
}

// src/pass-rewards.js
var PASS_REWARDS_ADDRESS = "0xfFbA35788232BCaFb261F855C2945E775b038F7E";
var PASS_REWARDS_ADDRESSES = [
  PASS_REWARDS_ADDRESS,
  "0x678c099d866cB46796F3EDCabbfC33F01De1C596",
  "0x30ce3815470f8119384e5310D752f831ad7B19AA"
];
var SPECTRITE_CREDITED_TOPIC = "0x5ddcd254a9b59737dd010d85912b2d1f86c0aa0770b17c8422fbc4ca3945e590";
var SPECTRITE_TYPES = ["", "Baishu", "Zijing", "Feicui", "Hongbao", "Zuanshi"];
function emptySpectriteBalance() {
  return { Baishu: 0, Zijing: 0, Feicui: 0, Hongbao: 0, Zuanshi: 0 };
}
function parseSpectriteCredits(receipt, contractAddress = PASS_REWARDS_ADDRESSES) {
  if (!receipt || receipt.status !== "0x1" || !Array.isArray(receipt.logs)) return [];
  const credits = [];
  for (const log of receipt.logs) {
    const allowed = (Array.isArray(contractAddress) ? contractAddress : [contractAddress]).map((a) => String(a).toLowerCase());
    if (!allowed.includes(String(log.address).toLowerCase())) continue;
    if (!log.topics || log.topics[0] !== SPECTRITE_CREDITED_TOPIC) continue;
    const wallet = `0x${String(log.topics[1]).slice(-40).toLowerCase()}`;
    const data = String(log.data).replace(/^0x/, "");
    const words2 = [];
    for (let i = 0; i + 64 <= data.length; i += 64) words2.push(BigInt(`0x${data.slice(i, i + 64)}`));
    const [type, amount, level, track] = words2;
    const typeName = SPECTRITE_TYPES[Number(type)];
    if (!typeName || amount <= 0n) continue;
    credits.push({
      wallet,
      type: typeName,
      amount: Number(amount),
      level: Number(level),
      track: Number(track),
      txHash: receipt.transactionHash,
      logIndex: Number(BigInt(log.logIndex))
    });
  }
  return credits;
}

// src/spectrim-visual.js
var SpectrimVisual = (function(global) {
  "use strict";
  var VERSION = "spectrim-visual-v1";
  var GRID = 40;
  var RARITIES2 = [
    { name: "Comum", color: "#e5e7eb", aura: "#aeb8d8", spectrite: "Baishu" },
    { name: "Incomum", color: "#34d399", aura: "#2ee6a8", spectrite: "Feicui" },
    { name: "Raro", color: "#60a5fa", aura: "#38bdf8", spectrite: "Zijing" },
    { name: "\xC9pico", color: "#c084fc", aura: "#a855f7", spectrite: "Hongbao" },
    { name: "Lend\xE1rio", color: "#fbbf24", aura: "#ff9f2e", spectrite: "Zuanshi" }
  ];
  var PALETTES = [
    ["Neve lunar", "#ffffff", "#dbeafe", "#fda4af"],
    ["Menta", "#ccfbf1", "#5eead4", "#f9a8d4"],
    ["Rosa chiclete", "#fce7f3", "#f9a8d4", "#fb7185"],
    ["Azul c\xE9u", "#dbeafe", "#93c5fd", "#fda4af"],
    ["Lil\xE1s", "#ede9fe", "#c4b5fd", "#f472b6"],
    ["Creme", "#fef3c7", "#fcd34d", "#fb923c"],
    ["P\xEAssego", "#ffedd5", "#fdba74", "#fb7185"],
    ["Lavanda azul", "#e0e7ff", "#a5b4fc", "#f9a8d4"],
    ["Verde \xE1gua", "#cffafe", "#67e8f9", "#fda4af"],
    ["Rosa n\xE9voa", "#fdf2f8", "#fbcfe8", "#e879f9"],
    ["Amarelo estrela", "#fef9c3", "#fde047", "#fb923c"],
    ["Violeta gelo", "#f5f3ff", "#ddd6fe", "#38bdf8"],
    ["Turquesa leite", "#ecfeff", "#99f6e4", "#f472b6"],
    ["Coral suave", "#fff1f2", "#fda4af", "#f59e0b"],
    ["Azul hort\xEAnsia", "#eff6ff", "#bfdbfe", "#c084fc"],
    ["Verde primavera", "#f0fdf4", "#86efac", "#f9a8d4"],
    ["Roxo aurora", "#fae8ff", "#e879f9", "#67e8f9"],
    ["Dourado p\xE1lido", "#fffbeb", "#fde68a", "#fb7185"]
  ];
  var PATTERNS = ["liso", "pintas", "estrelas", "listras", "cora\xE7\xF5es", "luas", "losangos", "nebulosa"];
  var EYES = ["redondos", "felizes", "piscando", "sonolentos", "estrela", "curiosos"];
  var MOUTHS = ["sorriso", "boquinha", "gatinho", "dentinho", "surpreso", "risada"];
  var CRESTS = ["sem crista", "mecha", "duas mechas", "chifrinho de luz", "antena estrela", "la\xE7o", "folhinha"];
  var CHEEKS = ["rosadas", "redondas", "listrinhas", "brilhantes"];
  var AURAS = ["halo", "anel", "fa\xEDscas", "\xF3rbita", "chamas suaves", "constela\xE7\xE3o"];
  var BACKGROUNDS = ["noite roxa", "nebulosa azul", "aurora verde", "crep\xFAsculo rosa", "c\xE9u dourado", "mar de estrelas", "portal violeta", "amanhecer"];
  var SPECTRITES = [
    ["Baishu", "#f8fafc", "#cbd5e1"],
    ["Zijing", "#c084fc", "#7e22ce"],
    ["Feicui", "#34d399", "#047857"],
    ["Hongbao", "#fb7185", "#be123c"],
    ["Zuanshi", "#fbbf24", "#ea580c"]
  ];
  var GIVEN_NAMES = ["Lumi", "Nix", "Vela", "Orbe", "Mira", "Teco", "Luna", "Pipo", "Z\xE9fi", "Nina", "Bruma", "Sopro", "Aurora", "Bento", "C\xE9u", "Duna", "\xC9bano", "Fada", "Gael", "Hana", "\xCDris", "Jade", "Kai", "Lia", "Milo", "Noa", "Ol\xEDvia", "P\xE9rola", "Quim", "Ravi", "Sora", "T\xE9o", "Uma", "Vivi", "Wren", "Xan", "Yara", "Zoe", "Alba", "Briza", "Cora", "Dante", "Elisa", "F\xE9lix", "Gaya", "Hugo", "In\xEAs", "Jonas", "Clara", "Mauro"];
  var NAME_ROOTS = ["Lum", "Nix", "Vel", "Orb", "Mir", "Tec", "Lun", "Pip", "Zef", "Nin", "Bru", "Sop", "Aur", "Ben", "Cel", "Dun", "Eba", "Fad", "Gal", "Han", "Iri", "Jad", "Kai", "Lia", "Mil", "Noa", "Oli", "Per", "Qui", "Rav", "Sor", "Teo", "Uma", "Viv", "Wre", "Xan", "Yar", "Zoe", "Alb", "Bri", "Cor", "Dan", "Eli", "Fel", "Gay", "Hug", "Ine", "Jon", "Cla", "Mau"];
  var NAME_ENDINGS = ["a", "o", "ia", "io", "ina", "ino", "ara", "aro", "ila", "ilo", "una", "uno", "eta", "eto", "isa", "iso", "ora", "oro", "ala", "alo", "ela", "elo", "ira", "iro", "uma", "umo", "ana", "ano", "ena", "eno", "ona", "ono", "ura", "uro", "eza", "ezo", "ixa", "ixo", "axa", "axo"];
  var ALL_NAMES = GIVEN_NAMES.slice();
  (function buildNames() {
    var seen = {};
    ALL_NAMES.forEach(function(name) {
      seen[name.toLowerCase()] = true;
    });
    for (var p = 0; p < NAME_ROOTS.length * NAME_ENDINGS.length && ALL_NAMES.length < 2e3; p++) {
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
  function displayName(tokenId) {
    return nameFor(tokenId) + " \xB7 Spectrim #" + tokenId;
  }
  function normalizeAddress2(value) {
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
      contract: normalizeAddress2(input.contract || input.contractAddress),
      tokenId: String(input.tokenId == null ? input.id == null ? 1 : input.id : input.tokenId),
      rarity: clampInt(input.rarity, 0, 4, 0),
      speed: clampInt(input.speed == null ? input.velocidade : input.speed, 1, 5, 1),
      magnet: clampInt(input.magnet == null ? input.ima : input.magnet, 1, 5, 1),
      shine: clampInt(input.shine == null ? input.brilho : input.shine, 0, 1e5, 100)
    };
  }
  function seedText(input) {
    var n = normalizeInput(input);
    return [VERSION, n.chainId, n.contract, n.tokenId, n.rarity, n.speed, n.magnet, n.shine].join(":");
  }
  function cyrb53(str, seed) {
    var h1 = 3735928559 ^ (seed || 0), h2 = 1103547991 ^ (seed || 0);
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
    h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  function hashHex(text) {
    var a = cyrb53(text, 0), b = cyrb53(text, 2654435769);
    function part(n) {
      return Math.floor(n).toString(16).padStart(14, "0").slice(-14);
    }
    return part(a) + part(b);
  }
  function rngFrom(text) {
    var state = cyrb53(text, 1234567) % 4294967296;
    return function() {
      state = state + 1831565813 >>> 0;
      var t = state;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }
  function traitsFor(input) {
    var n = normalizeInput(input);
    var seed = seedText(n);
    function dim(name) {
      var v = cyrb53(seed + ":" + name, 987654321) % 1000003 / 1000003;
      return function() {
        return v;
      };
    }
    var palette = pick(dim("palette"), PALETTES);
    var spectrite = SPECTRITES[(n.rarity + Math.floor(dim("spectrite")() * 2)) % SPECTRITES.length];
    if (n.rarity === 4) spectrite = SPECTRITES[4];
    return {
      version: VERSION,
      chainId: n.chainId,
      contract: n.contract,
      tokenId: n.tokenId,
      rarity: n.rarity,
      rarityName: RARITIES2[n.rarity].name,
      name: nameFor(n.tokenId),
      properName: nameFor(n.tokenId),
      displayName: displayName(n.tokenId),
      speed: n.speed,
      magnet: n.magnet,
      shine: n.shine,
      seed,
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
      typeName: palette[0] + " \xB7 Spectrite " + spectrite[0],
      spectriteColor: spectrite[1],
      spectriteDark: spectrite[2],
      bodyWidth: 21 + Math.floor(dim("bodyWidth")() * 5),
      // 21..25
      bodyHeight: 23 + Math.floor(dim("bodyHeight")() * 4),
      // 23..26
      tailWaves: 3 + Math.floor(dim("tailWaves")() * 4),
      // 3..6
      orbitCount: Math.max(1, n.magnet + Math.floor(dim("orbit")() * 3) - 1),
      sparkleCount: 5 + Math.floor(n.shine % 500 / 55) + n.rarity * 3
    };
  }
  function pixelsFor(input, options) {
    options = options || {};
    var t = traitsFor(input);
    var rng = rngFrom(t.seed + ":pixels");
    var px = [];
    function rect(x2, y2, w, h2, color) {
      if (w > 0 && h2 > 0) px.push({ x: x2, y: y2, w, h: h2, color });
    }
    function dot(x2, y2, color) {
      rect(x2, y2, 1, 1, color);
    }
    var bgColors = {
      "noite roxa": ["#160a33", "#2e1065"],
      "nebulosa azul": ["#071a3a", "#164e7e"],
      "aurora verde": ["#052e2b", "#14532d"],
      "crep\xFAsculo rosa": ["#2b0a2e", "#7e225f"],
      "c\xE9u dourado": ["#2b1603", "#7c4a03"],
      "mar de estrelas": ["#050816", "#1e1b4b"],
      "portal violeta": ["#1b0636", "#5b21b6"],
      "amanhecer": ["#25103d", "#9a3412"]
    }[t.background];
    if (options.background !== false) {
      rect(0, 0, GRID, GRID, bgColors[0]);
      rect(0, 27, GRID, 13, bgColors[1]);
      rect(0, 31, GRID, 9, "rgba(0,0,0,.28)");
      for (var s = 0; s < 20; s++) {
        var sx = Math.floor(rng() * GRID), sy = Math.floor(rng() * 30);
        dot(sx, sy, rng() > 0.82 ? "#ffffff" : "rgba(255,255,255,.55)");
        if (rng() > 0.9) {
          dot(sx - 1, sy, "rgba(255,255,255,.35)");
          dot(sx + 1, sy, "rgba(255,255,255,.35)");
        }
      }
      var mx = 3 + Math.floor(rng() * 29), my = 2 + Math.floor(rng() * 6);
      rect(mx, my, 4, 4, "rgba(255,255,255,.82)");
      rect(mx + 3, my, 2, 4, bgColors[0]);
    }
    var aura = RARITIES2[t.rarity].aura;
    var cx = 20, cy = 20;
    if (t.aura === "halo" || t.rarity >= 3) {
      for (var a = 0; a < 28; a++) {
        var ang = a / 28 * Math.PI * 2;
        dot(Math.round(cx + Math.cos(ang) * 15), Math.round(9 + Math.sin(ang) * 3), aura);
      }
    }
    if (t.aura === "anel" || t.aura === "\xF3rbita") {
      for (var b = 0; b < 36; b++) {
        var ba = b / 36 * Math.PI * 2;
        if (b % 2 === 0) dot(Math.round(cx + Math.cos(ba) * 16), Math.round(cy + 7 + Math.sin(ba) * 5), aura);
      }
    }
    for (var o = 0; o < t.orbitCount; o++) {
      var oa = rng() * Math.PI * 2, orad = 14 + rng() * 4;
      var ox = Math.round(cx + Math.cos(oa) * orad), oy = Math.round(cy + Math.sin(oa) * 12);
      rect(ox, oy, 2, 2, t.spectriteColor);
      dot(ox, oy, "#ffffff");
    }
    for (var f = 0; f < t.sparkleCount; f++) {
      var fx = 2 + Math.floor(rng() * 36), fy = 2 + Math.floor(rng() * 32);
      dot(fx, fy, aura);
      if (f % 3 === 0) {
        dot(fx - 1, fy, aura);
        dot(fx + 1, fy, aura);
        dot(fx, fy - 1, aura);
        dot(fx, fy + 1, aura);
      }
    }
    var left = Math.round(cx - t.bodyWidth / 2), top = 8;
    var bottom = top + t.bodyHeight;
    var mask = {};
    function inside(x2, y2) {
      return !!mask[x2 + "," + y2];
    }
    for (var y = top; y < bottom; y++) {
      var v = (y - top) / t.bodyHeight;
      var half = t.bodyWidth / 2 * (v < 0.22 ? Math.sqrt(Math.max(0.08, 1 - Math.pow((0.22 - v) / 0.22, 2))) : 1);
      if (v > 0.86) half *= 0.96;
      for (var x = left; x < left + t.bodyWidth; x++) {
        if (Math.abs(x - cx + 0.5) <= half) mask[x + "," + y] = true;
      }
    }
    for (var tx = left; tx < left + t.bodyWidth; tx++) {
      var wave = Math.abs((tx - left) / t.bodyWidth * t.tailWaves % 1 - 0.5) * 2;
      var cut = Math.round(wave * 3);
      for (var k = 0; k < cut; k++) delete mask[tx + "," + (bottom - 1 - k)];
    }
    Object.keys(mask).forEach(function(key) {
      var p = key.split(","), x2 = +p[0], y2 = +p[1];
      if (!inside(x2 - 1, y2) || !inside(x2 + 1, y2) || !inside(x2, y2 - 1) || !inside(x2, y2 + 1)) dot(x2, y2, "#241a4d");
      else dot(x2, y2, x2 > cx + t.bodyWidth * 0.38 && y2 > top + 7 ? t.shade : t.body);
    });
    function patternDot(x2, y2, color) {
      if (inside(x2, y2) && y2 > top + 3) dot(x2, y2, color);
    }
    var patternColor = t.shade;
    if (t.pattern !== "liso") {
      for (var i = 0; i < 8; i++) {
        var px0 = left + 2 + Math.floor(rng() * (t.bodyWidth - 4));
        var py0 = top + 17 + Math.floor(rng() * Math.max(2, t.bodyHeight - 20));
        if (t.pattern === "pintas") {
          patternDot(px0, py0, patternColor);
          patternDot(px0 + 1, py0, patternColor);
        } else if (t.pattern === "listras") {
          for (var j = 0; j < 5; j++) patternDot(px0 + j, py0, patternColor);
        } else if (t.pattern === "estrelas" || t.pattern === "nebulosa") {
          patternDot(px0, py0, patternColor);
          patternDot(px0 - 1, py0, patternColor);
          patternDot(px0 + 1, py0, patternColor);
          patternDot(px0, py0 - 1, patternColor);
          patternDot(px0, py0 + 1, patternColor);
        } else if (t.pattern === "cora\xE7\xF5es") {
          patternDot(px0, py0, t.cheekColor);
          patternDot(px0 + 2, py0, t.cheekColor);
          patternDot(px0, py0 + 1, t.cheekColor);
          patternDot(px0 + 1, py0 + 1, t.cheekColor);
          patternDot(px0 + 2, py0 + 1, t.cheekColor);
          patternDot(px0 + 1, py0 + 2, t.cheekColor);
        } else if (t.pattern === "luas") {
          patternDot(px0 + 1, py0, patternColor);
          patternDot(px0 + 1, py0 + 1, patternColor);
          patternDot(px0, py0 + 2, patternColor);
          patternDot(px0 + 1, py0 + 3, patternColor);
        } else {
          patternDot(px0, py0 - 1, patternColor);
          patternDot(px0 - 1, py0, patternColor);
          patternDot(px0 + 1, py0, patternColor);
          patternDot(px0, py0 + 1, patternColor);
        }
      }
    }
    var crestColor = RARITIES2[t.rarity].color;
    if (t.crest === "mecha") {
      rect(cx - 1, top - 3, 2, 4, t.shade);
      rect(cx + 1, top - 2, 2, 2, t.shade);
    } else if (t.crest === "duas mechas") {
      rect(cx - 5, top - 2, 2, 4, t.shade);
      rect(cx + 3, top - 2, 2, 4, t.shade);
    } else if (t.crest === "chifrinho de luz") {
      rect(cx - 6, top - 3, 2, 4, crestColor);
      rect(cx + 4, top - 3, 2, 4, crestColor);
    } else if (t.crest === "antena estrela") {
      rect(cx, top - 5, 1, 5, crestColor);
      dot(cx, top - 6, "#fff7ad");
      dot(cx - 1, top - 5, "#fff7ad");
      dot(cx + 1, top - 5, "#fff7ad");
      dot(cx, top - 4, "#fff7ad");
    } else if (t.crest === "la\xE7o") {
      rect(cx + 3, top - 3, 4, 3, t.cheekColor);
      rect(cx + 8, top - 3, 4, 3, t.cheekColor);
      rect(cx + 7, top - 2, 2, 2, "#ffffff");
    } else if (t.crest === "folhinha") {
      rect(cx, top - 4, 1, 4, "#22c55e");
      rect(cx + 1, top - 5, 3, 2, "#4ade80");
      rect(cx - 3, top - 4, 3, 2, "#86efac");
    }
    var eyeY = top + 8, eyeL = cx - 7, eyeR = cx + 4, dark = "#2a1b4d";
    var blink = !!options.blink;
    function eye(x2, side) {
      if (blink || t.eyes === "sonolentos") {
        rect(x2, eyeY + 2, 3, 1, dark);
        return;
      }
      if (t.eyes === "felizes") {
        dot(x2, eyeY + 2, dark);
        dot(x2 + 1, eyeY + 1, dark);
        dot(x2 + 2, eyeY + 2, dark);
        return;
      }
      if (t.eyes === "piscando" && side > 0) {
        rect(x2, eyeY + 2, 3, 1, dark);
        return;
      }
      if (t.eyes === "estrela") {
        dot(x2 + 1, eyeY, dark);
        rect(x2, eyeY + 1, 3, 2, dark);
        dot(x2 + 1, eyeY + 3, dark);
        dot(x2 + 1, eyeY + 1, "#ffffff");
        return;
      }
      rect(x2, eyeY, 3, 5, dark);
      dot(x2 + (options.facing < 0 ? 0 : 2), eyeY, "#ffffff");
      if (t.eyes === "curiosos") dot(x2 + 1, eyeY + 2, "#ffffff");
    }
    eye(eyeL, -1);
    eye(eyeR, 1);
    if (t.cheeks === "listrinhas") {
      rect(cx - 10, eyeY + 5, 4, 1, t.cheekColor);
      rect(cx + 7, eyeY + 5, 4, 1, t.cheekColor);
      rect(cx - 9, eyeY + 7, 3, 1, t.cheekColor);
      rect(cx + 7, eyeY + 7, 3, 1, t.cheekColor);
    } else {
      rect(cx - 10, eyeY + 5, t.cheeks === "redondas" ? 4 : 3, 2, t.cheekColor);
      rect(cx + 7, eyeY + 5, t.cheeks === "redondas" ? 4 : 3, 2, t.cheekColor);
      if (t.cheeks === "brilhantes") {
        dot(cx - 9, eyeY + 5, "#ffffff");
        dot(cx + 8, eyeY + 5, "#ffffff");
      }
    }
    var my = eyeY + 7;
    if (t.mouth === "sorriso") {
      dot(cx - 2, my, dark);
      rect(cx - 1, my + 1, 3, 1, dark);
      dot(cx + 2, my, dark);
    } else if (t.mouth === "boquinha") {
      rect(cx - 1, my, 2, 2, dark);
    } else if (t.mouth === "gatinho") {
      dot(cx - 2, my, dark);
      dot(cx - 1, my + 1, dark);
      dot(cx, my, dark);
      dot(cx + 1, my + 1, dark);
      dot(cx + 2, my, dark);
    } else if (t.mouth === "dentinho") {
      rect(cx - 2, my, 5, 2, dark);
      rect(cx, my + 2, 2, 2, "#ffffff");
    } else if (t.mouth === "surpreso") {
      rect(cx - 1, my, 3, 3, dark);
      dot(cx, my + 1, t.cheekColor);
    } else {
      rect(cx - 3, my, 7, 2, dark);
      rect(cx - 2, my + 2, 5, 1, t.cheekColor);
    }
    var gx = cx - 2, gy = bottom - 6;
    rect(gx, gy + 1, 5, 3, t.spectriteDark);
    rect(gx + 1, gy, 3, 4, t.spectriteColor);
    dot(gx + 1, gy + 1, "#ffffff");
    dot(gx + 2, gy + 2, "#ffffff");
    if (options.scarf) {
      rect(left + 1, bottom - 7, t.bodyWidth - 2, 3, "#8a5cff");
      rect(left + 1, bottom - 5, t.bodyWidth - 2, 1, "#6d3fe0");
      rect(cx + 6, bottom - 4, 3, 5, "#8a5cff");
      rect(cx + 6, bottom, 3, 1, "#ffd94d");
    }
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
    art.pixels.forEach(function(p) {
      ctx.fillStyle = p.color;
      ctx.fillRect(
        Math.round(ox + p.x * u),
        Math.round(oy + p.y * u),
        Math.ceil(p.w * u),
        Math.ceil(p.h * u)
      );
    });
    ctx.restore();
    return art.traits;
  }
  function drawPortrait(canvas, input) {
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return draw(
      ctx,
      canvas.width / 2,
      canvas.height / 2,
      Math.min(canvas.width, canvas.height),
      input,
      { background: true }
    );
  }
  function svgFor(input, pixelSize) {
    var art = pixelsFor(input, { background: true });
    var scale = pixelSize || 16, size = GRID * scale;
    var body = art.pixels.map(function(p) {
      return '<rect x="' + p.x * scale + '" y="' + p.y * scale + '" width="' + p.w * scale + '" height="' + p.h * scale + '" fill="' + p.color + '"/>';
    }).join("");
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '" shape-rendering="crispEdges">' + body + "</svg>";
  }
  function metadataFor(input) {
    var t = traitsFor(input);
    var svg = svgFor(input, 16);
    var image = "data:image/svg+xml;base64," + (typeof btoa === "function" ? btoa(unescape(encodeURIComponent(svg))) : Buffer.from(svg, "utf8").toString("base64"));
    function attr(name, value) {
      return { trait_type: name, value };
    }
    return {
      name: t.displayName,
      description: "Spectrim original e \xFAnico da Spectria. A imagem em pixel art \xE9 gerada de forma determin\xEDstica a partir do endere\xE7o do contrato e do n\xFAmero do token; o mesmo token sempre reproduz a mesma imagem.",
      image,
      external_url: "https://spectria-game.github.io/",
      attributes: [
        attr("Nome pr\xF3prio", t.name),
        attr("Tipo", t.typeName),
        attr("Raridade", t.rarityName),
        attr("Velocidade", t.speed),
        attr("\xCDm\xE3", t.magnet),
        attr("Brilho", t.shine),
        attr("Cor do corpo", t.paletteName),
        attr("Padr\xE3o", t.pattern),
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
    VERSION,
    GRID,
    RARITIES: RARITIES2,
    GIVEN_NAMES,
    NAME_ROOTS,
    NAME_ENDINGS,
    NAMES: ALL_NAMES,
    nameFor,
    displayName,
    normalizeInput,
    seedText,
    traitsFor,
    pixelsFor,
    draw,
    drawPortrait,
    svgFor,
    metadataFor
  };
  global.SpectrimVisual = api;
  return api;
})(typeof window !== "undefined" ? window : globalThis);
var spectrim_visual_default = SpectrimVisual;

// src/index.js
var WORLD_NAME = "spectria-alpha-1";
var TARGET_PEBBLES = 2400;
var SNAPSHOT_PEBBLE_RADIUS = 3200;
var MAX_MESSAGES_PER_SECOND = 40;
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "no-store"
    }
  });
}
function dayKey(date = /* @__PURE__ */ new Date()) {
  return date.toISOString().slice(0, 10);
}
var SPECTRIM_METADATA_MAX_ID = 2e3;
var SPECTRIM_METADATA_ATTRIBUTE_NAMES = [
  "Nome pr\xF3prio",
  "Tipo",
  "Raridade",
  "Velocidade",
  "\xCDm\xE3",
  "Brilho"
];
function parseSpectrimMetadataId(raw) {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return id >= 1 && id <= SPECTRIM_METADATA_MAX_ID ? id : null;
}
function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("metadata_chain_read_timeout")), ms);
    timer.unref?.();
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
async function spectrimVisualInput(id, env) {
  const input = {
    chainId: SAIGON_CHAIN_ID,
    contract: SAIGON_CONTRACTS.SpectrimNFT,
    tokenId: id,
    rarity: 0,
    speed: 1,
    magnet: 1,
    shine: 100
  };
  try {
    const { traits } = await withTimeout(chainReaderFromEnv(env ?? {}).spectrim(id), 3e3);
    if (Number.isInteger(traits.rarity) && traits.rarity >= 0 && traits.rarity <= 4 && Number.isInteger(traits.speed) && traits.speed >= 1 && traits.speed <= 5 && Number.isInteger(traits.magnet) && traits.magnet >= 1 && traits.magnet <= 5 && Number.isInteger(traits.shine) && traits.shine >= 0) {
      return {
        ...input,
        rarity: traits.rarity,
        speed: traits.speed,
        magnet: traits.magnet,
        shine: traits.shine
      };
    }
  } catch {
  }
  return input;
}
async function spectrimMetadataResponse(id, url, env) {
  const input = await spectrimVisualInput(id, env);
  const base = spectrim_visual_default.metadataFor(input);
  const metadata = {
    name: base.name,
    description: base.description,
    image: `${url.origin}/metadata/spectrim/${id}/image.svg`,
    external_url: `https://spectria-game.github.io/spectrim/?tokenId=${id}`,
    attributes: base.attributes.filter((attribute) => SPECTRIM_METADATA_ATTRIBUTE_NAMES.includes(attribute.trait_type))
  };
  return new Response(JSON.stringify(metadata), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=300"
    }
  });
}
async function spectrimImageResponse(id, env) {
  const input = await spectrimVisualInput(id, env);
  return new Response(spectrim_visual_default.svgFor(input, 16), {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=300"
    }
  });
}
function publicPlayer(player) {
  return {
    id: player.id,
    name: player.name,
    rarity: player.rarity,
    x: Math.round(player.x),
    y: Math.round(player.y),
    carried: player.carried,
    carriedPoints: inventoryPoints(player.carried),
    delivered: player.delivered,
    deliveredPoints: inventoryPoints(player.delivered),
    spectre: player.spectre,
    // Spectrites entregues = saldo interno do site (sem carteira).
    internalPoints: inventoryPoints(player.delivered),
    dailyCap: 2e3,
    convertedToday: player.conversionDay === dayKey() ? player.convertedToday : 0,
    remainingCap: Math.max(0, 2e3 - (player.conversionDay === dayKey() ? player.convertedToday : 0)),
    walletAddress: player.walletAddress ?? null,
    spectrimId: player.spectrimId ?? null,
    effectiveConfig: player.effectiveConfig ?? null
  };
}
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
          "access-control-allow-headers": "content-type"
        }
      });
    }
    const metadataMatch = url.pathname.match(/^\/metadata\/spectrim\/([^/]+)(\/image\.svg)?$/);
    if (metadataMatch && request.method === "GET") {
      const spectrimId = parseSpectrimMetadataId(metadataMatch[1]);
      if (spectrimId === null) {
        return json({ ok: false, error: "spectrim_not_found" }, 404);
      }
      return metadataMatch[2] ? spectrimImageResponse(spectrimId, env) : spectrimMetadataResponse(spectrimId, url, env);
    }
    if (url.pathname === "/health") {
      return json({
        ok: true,
        service: "spectria-alpha-server",
        mode: "testnet-free-alpha",
        realMoney: false,
        world: WORLD_NAME,
        chain: {
          network: "Ronin Saigon testnet",
          chainId: SAIGON_CHAIN_ID,
          contracts: {
            ...SAIGON_CONTRACTS,
            SpectriaEquipment: env.SPECTRIA_EQUIPMENT_ADDRESS || SAIGON_CONTRACTS.SpectriaEquipment
          },
          conversionSignerConfigured: Boolean(env.SPECTRIA_SERVER_SIGNER_PRIVATE_KEY)
        },
        time: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    if (url.pathname === "/chain/summary" && request.method === "GET") {
      try {
        return json({ ok: true, ...await chainReaderFromEnv(env).summary() });
      } catch (error) {
        return json({ ok: false, error: "chain_read_failed", message: error.message }, 502);
      }
    }
    if (url.pathname === "/chain/player" && request.method === "GET") {
      const address = url.searchParams.get("address");
      const spectrimId = url.searchParams.get("spectrimId");
      const itemIds = (url.searchParams.get("itemIds") ?? "").split(",").map((item) => item.trim()).filter(Boolean).slice(0, 20);
      if (!isAddress(address)) return json({ ok: false, error: "invalid_address" }, 400);
      if (spectrimId !== null && !/^\d+$/.test(spectrimId)) {
        return json({ ok: false, error: "invalid_spectrim_id" }, 400);
      }
      if (itemIds.some((itemId) => !/^\d+$/.test(itemId))) {
        return json({ ok: false, error: "invalid_item_ids" }, 400);
      }
      try {
        return json({
          ok: true,
          ...await chainReaderFromEnv(env).playerState({ address, spectrimId, itemIds })
        });
      } catch (error) {
        return json({ ok: false, error: "chain_read_failed", message: error.message }, 502);
      }
    }
    if ((url.pathname === "/chain/conversion-receipt" || url.pathname === "/chain/conversion-confirm") && request.method === "POST" || url.pathname === "/pass/spectrite-credit" || url.pathname === "/pass/spectrites") {
      const id = env.SPECTRIA_WORLD.idFromName(WORLD_NAME);
      return env.SPECTRIA_WORLD.get(id).fetch(request);
    }
    if (url.pathname === "/ws") {
      const id = env.SPECTRIA_WORLD.idFromName(WORLD_NAME);
      return env.SPECTRIA_WORLD.get(id).fetch(request);
    }
    return json({
      ok: false,
      error: "not_found",
      routes: ["/health", "/ws", "/chain/summary", "/chain/player", "/chain/conversion-receipt", "/pass/spectrite-credit", "/pass/spectrites", "/metadata/spectrim/:id", "/metadata/spectrim/:id/image.svg"]
    }, 404);
  }
};
var SpectriaWorld = class {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sql = ctx.storage.sql;
    this.players = /* @__PURE__ */ new Map();
    this.pebbles = [];
    this.nextPebbleId = 1;
    this.lastBroadcastAt = 0;
    this.rateLimits = /* @__PURE__ */ new WeakMap();
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS players (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        rarity TEXT NOT NULL,
        x REAL NOT NULL,
        y REAL NOT NULL,
        carried_json TEXT NOT NULL,
        delivered_json TEXT NOT NULL,
        spectre INTEGER NOT NULL DEFAULT 0,
        conversion_day TEXT,
        converted_today INTEGER NOT NULL DEFAULT 0,
        wallet_address TEXT,
        spectrim_id TEXT,
        effective_config_json TEXT,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS conversion_receipts (
        receipt_id TEXT PRIMARY KEY,
        player_id TEXT NOT NULL,
        wallet_address TEXT NOT NULL,
        gross_points INTEGER NOT NULL,
        expiry INTEGER NOT NULL,
        signature TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS audit_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        player_id TEXT,
        event_type TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS spectrite_balances (
        wallet_address TEXT NOT NULL,
        spectrite_type TEXT NOT NULL,
        amount INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (wallet_address, spectrite_type)
      );
      CREATE TABLE IF NOT EXISTS spectrite_credits (
        tx_hash TEXT NOT NULL,
        log_index INTEGER NOT NULL,
        wallet_address TEXT NOT NULL,
        spectrite_type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        level INTEGER NOT NULL,
        track INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (tx_hash, log_index)
      );
      CREATE INDEX IF NOT EXISTS idx_audit_player_time
        ON audit_events(player_id, created_at);
    `);
    const playerColumns = new Set(
      this.sql.exec("PRAGMA table_info(players)").toArray().map((row) => row.name)
    );
    for (const [column, definition] of [
      ["wallet_address", "TEXT"],
      ["spectrim_id", "TEXT"],
      ["effective_config_json", "TEXT"],
      ["world_version", "INTEGER NOT NULL DEFAULT 1"]
    ]) {
      if (!playerColumns.has(column)) {
        this.sql.exec(`ALTER TABLE players ADD COLUMN ${column} ${definition}`);
      }
    }
    this.loadPlayers();
    this.refillPebbles();
  }
  loadPlayers() {
    const rows = this.sql.exec("SELECT * FROM players").toArray();
    for (const row of rows) {
      const migrated = Number(row.world_version ?? 1) < 2;
      const px = migrated ? row.x * 10 : row.x;
      const py = migrated ? row.y * 10 : row.y;
      if (migrated) {
        this.sql.exec("UPDATE players SET x = ?, y = ?, world_version = 2 WHERE id = ?", px, py, row.id);
      }
      this.players.set(row.id, {
        id: row.id,
        name: row.name,
        rarity: row.rarity,
        x: px,
        y: py,
        carried: { ...emptyInventory(), ...JSON.parse(row.carried_json) },
        delivered: { ...emptyInventory(), ...JSON.parse(row.delivered_json) },
        spectre: row.spectre,
        conversionDay: row.conversion_day,
        convertedToday: row.converted_today,
        walletAddress: row.wallet_address ?? null,
        spectrimId: row.spectrim_id ?? null,
        effectiveConfig: row.effective_config_json ? JSON.parse(row.effective_config_json) : null,
        effectiveWorldSpeed: row.effective_config_json ? JSON.parse(row.effective_config_json).effective?.worldSpeed : null,
        effectiveMagnetRadius: row.effective_config_json ? JSON.parse(row.effective_config_json).effective?.magnetRadius : null,
        lastMoveAt: Date.now()
      });
    }
  }
  savePlayer(player) {
    this.sql.exec(
      `INSERT INTO players (
        id, name, rarity, x, y, carried_json, delivered_json,
        spectre, conversion_day, converted_today, wallet_address,
        spectrim_id, effective_config_json, updated_at, world_version
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 2)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        rarity = excluded.rarity,
        x = excluded.x,
        y = excluded.y,
        carried_json = excluded.carried_json,
        delivered_json = excluded.delivered_json,
        spectre = excluded.spectre,
        conversion_day = excluded.conversion_day,
        converted_today = excluded.converted_today,
        wallet_address = excluded.wallet_address,
        spectrim_id = excluded.spectrim_id,
        effective_config_json = excluded.effective_config_json,
        updated_at = excluded.updated_at,
        world_version = 2`,
      player.id,
      player.name,
      player.rarity,
      player.x,
      player.y,
      JSON.stringify(player.carried),
      JSON.stringify(player.delivered),
      player.spectre,
      player.conversionDay ?? null,
      player.convertedToday ?? 0,
      player.walletAddress ?? null,
      player.spectrimId ?? null,
      player.effectiveConfig ? JSON.stringify(player.effectiveConfig) : null,
      (/* @__PURE__ */ new Date()).toISOString()
    );
  }
  audit(playerId, eventType, payload = {}) {
    this.sql.exec(
      "INSERT INTO audit_events (created_at, player_id, event_type, payload_json) VALUES (?, ?, ?, ?)",
      (/* @__PURE__ */ new Date()).toISOString(),
      playerId ?? null,
      eventType,
      JSON.stringify(payload)
    );
  }
  refillPebbles(center = null) {
    while (this.pebbles.length < TARGET_PEBBLES) {
      this.pebbles.push(spawnPebble(`pebble-${this.nextPebbleId++}`, Math.random, center));
    }
  }
  async issueConversionReceipt(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "invalid_json" }, 400);
    }
    const player = this.players.get(String(body.playerId ?? ""));
    if (!player) return json({ ok: false, error: "player_not_found" }, 404);
    if (!isAddress(body.walletAddress)) return json({ ok: false, error: "invalid_address" }, 400);
    const walletAddress = normalizeAddress(body.walletAddress);
    if (!player.walletAddress || normalizeAddress(player.walletAddress) !== walletAddress) {
      return json({ ok: false, error: "wallet_not_bound_to_player" }, 403);
    }
    if (!this.env.SPECTRIA_SERVER_SIGNER_PRIVATE_KEY) {
      return json({ ok: false, error: "signer_not_configured" }, 503);
    }
    const deliveredPoints = inventoryPoints(player.delivered);
    const requested = body.points === void 0 ? deliveredPoints : Math.floor(Number(body.points) || 0);
    const grossPoints = Math.min(deliveredPoints, requested);
    if (grossPoints <= 0) return json({ ok: false, error: "insufficient_delivered_points" }, 409);
    let converter;
    try {
      converter = await chainReaderFromEnv(this.env).converterState(walletAddress);
    } catch (error) {
      return json({ ok: false, error: "chain_read_failed", message: error.message }, 502);
    }
    const signer = privateKeyToAddress(this.env.SPECTRIA_SERVER_SIGNER_PRIVATE_KEY);
    if (signer !== converter.serverSigner) {
      return json({ ok: false, error: "signer_mismatch" }, 503);
    }
    const playerAmount = Math.floor(grossPoints * 0.9);
    if (playerAmount > Number(converter.remainingTodaySpectre)) {
      return json({
        ok: false,
        error: "daily_cap_exceeded",
        remainingTodaySpectre: converter.remainingTodaySpectre
      }, 409);
    }
    const expiry = Math.floor(Date.now() / 1e3) + 600;
    const receiptId = createReceiptId({
      player: walletAddress,
      grossPoints,
      nonce: `${player.id}:${Date.now()}:${crypto.randomUUID()}`
    });
    const receipt = await signConversionReceipt({
      privateKey: this.env.SPECTRIA_SERVER_SIGNER_PRIVATE_KEY,
      converter: converter.address,
      player: walletAddress,
      grossPoints,
      receiptId,
      expiry
    });
    const reserved = reserveDeliveredPoints(player, grossPoints);
    if (!reserved.ok) return json({ ok: false, error: reserved.reason }, 409);
    this.players.set(player.id, reserved.player);
    this.savePlayer(reserved.player);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.sql.exec(
      `INSERT INTO conversion_receipts (
        receipt_id, player_id, wallet_address, gross_points, expiry,
        signature, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'issued', ?, ?)`,
      receipt.receiptId,
      player.id,
      walletAddress,
      grossPoints,
      expiry,
      receipt.signature,
      now,
      now
    );
    this.audit(player.id, "conversion_receipt_issued", {
      walletAddress,
      grossPoints,
      playerAmount,
      receiptId: receipt.receiptId,
      expiry
    });
    return json({ ok: true, receipt, playerAmount, houseAmount: grossPoints - playerAmount });
  }
  async confirmConversionReceipt(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "invalid_json" }, 400);
    }
    const receiptId = String(body.receiptId ?? "").toLowerCase();
    const rows = this.sql.exec(
      "SELECT * FROM conversion_receipts WHERE receipt_id = ?",
      receiptId
    ).toArray();
    if (rows.length === 0) return json({ ok: false, error: "receipt_not_found" }, 404);
    const row = rows[0];
    if (row.status !== "issued") return json({ ok: true, status: row.status, receiptId });
    let used;
    try {
      used = await chainReaderFromEnv(this.env).usedReceipt(receiptId);
    } catch (error) {
      return json({ ok: false, error: "chain_read_failed", message: error.message }, 502);
    }
    const nowSeconds = Math.floor(Date.now() / 1e3);
    let status = "issued";
    if (used) {
      status = "confirmed_on_chain";
    } else if (nowSeconds > row.expiry) {
      const player = this.players.get(row.player_id);
      if (player) {
        const refunded = refundDeliveredPoints(player, row.gross_points);
        this.players.set(player.id, refunded);
        this.savePlayer(refunded);
        this.audit(player.id, "conversion_receipt_refunded", {
          receiptId,
          grossPoints: row.gross_points
        });
      }
      status = "refunded_after_expiry";
    }
    if (status !== "issued") {
      this.sql.exec(
        "UPDATE conversion_receipts SET status = ?, updated_at = ? WHERE receipt_id = ?",
        status,
        (/* @__PURE__ */ new Date()).toISOString(),
        receiptId
      );
    }
    return json({ ok: true, status, receiptId, usedOnChain: used });
  }
  spectriteBalance(address) {
    const balance = emptySpectriteBalance();
    for (const row of this.sql.exec("SELECT spectrite_type, amount FROM spectrite_balances WHERE wallet_address = ?", address).toArray()) {
      if (row.spectrite_type in balance) balance[row.spectrite_type] = row.amount;
    }
    return balance;
  }
  // Spectrites: saldo interno do site, sem carteira. Credita a partir do
  // evento SpectriteCredited do resgate confirmado na Saigon (idempotente).
  async creditPassSpectrites(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "invalid_json" }, 400);
    }
    const txHash = String(body?.txHash ?? "");
    if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) return json({ ok: false, error: "invalid_tx_hash" }, 400);
    const rpcUrl = this.env.SAIGON_RPC_URL || "https://saigon-testnet.roninchain.com/rpc";
    let receipt;
    try {
      const r = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] })
      });
      receipt = (await r.json()).result;
    } catch (error) {
      return json({ ok: false, error: "chain_read_failed", message: error.message }, 502);
    }
    if (!receipt) return json({ ok: false, error: "tx_not_found" }, 404);
    const contract = this.env.SPECTRIA_PASS_REWARDS_ADDRESS || PASS_REWARDS_ADDRESS;
    const credits = parseSpectriteCredits(receipt, contract);
    if (!credits.length) return json({ ok: false, error: "no_spectrite_credit_in_tx" }, 422);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    let credited = 0;
    for (const c of credits) {
      const inserted = this.sql.exec(
        `INSERT OR IGNORE INTO spectrite_credits
         (tx_hash, log_index, wallet_address, spectrite_type, amount, level, track, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        txHash.toLowerCase(),
        c.logIndex,
        c.wallet,
        c.type,
        c.amount,
        c.level,
        c.track,
        now
      );
      if (inserted.rowsWritten > 0) {
        credited += c.amount;
        this.sql.exec(
          `INSERT INTO spectrite_balances (wallet_address, spectrite_type, amount, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(wallet_address, spectrite_type)
           DO UPDATE SET amount = amount + excluded.amount, updated_at = excluded.updated_at`,
          c.wallet,
          c.type,
          c.amount,
          now
        );
      }
    }
    const wallet = credits[0].wallet;
    return json({ ok: true, wallet, credited, spectrites: this.spectriteBalance(wallet) });
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/pass/spectrite-credit" && request.method === "POST") {
      return this.creditPassSpectrites(request);
    }
    if (url.pathname === "/pass/spectrites" && request.method === "GET") {
      const address = url.searchParams.get("address");
      if (!isAddress(address)) return json({ ok: false, error: "invalid_address" }, 400);
      const wallet = normalizeAddress(address);
      return json({ ok: true, wallet, spectrites: this.spectriteBalance(wallet) });
    }
    if (url.pathname === "/chain/conversion-receipt" && request.method === "POST") {
      return this.issueConversionReceipt(request);
    }
    if (url.pathname === "/chain/conversion-confirm" && request.method === "POST") {
      return this.confirmConversionReceipt(request);
    }
    if (request.headers.get("Upgrade") !== "websocket") {
      return json({ ok: false, error: "websocket_required" }, 426);
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    this.send(server, {
      type: "welcome",
      world: WORLD_NAME,
      worldSize: WORLD_SIZE,
      collectors: COLLECTORS,
      rarities: RARITIES,
      message: "Servidor alpha gratuito, sem dinheiro real."
    });
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, data) {
    try {
      ws.send(JSON.stringify(data));
    } catch {
    }
  }
  snapshotFor(player) {
    const nearbyPebbles = this.pebbles.filter(
      (pebble) => Math.hypot(pebble.x - player.x, pebble.y - player.y) <= SNAPSHOT_PEBBLE_RADIUS
    );
    return {
      type: "state",
      you: publicPlayer(player),
      players: [...this.players.values()].map((item) => ({
        id: item.id,
        name: item.name,
        rarity: item.rarity,
        x: Math.round(item.x),
        y: Math.round(item.y),
        carriedPoints: inventoryPoints(item.carried),
        deliveredPoints: inventoryPoints(item.delivered),
        spectrimId: item.spectrimId ?? null
      })),
      pebbles: nearbyPebbles,
      collectors: COLLECTORS,
      serverTime: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  broadcastState(force = false) {
    const now = Date.now();
    if (!force && now - this.lastBroadcastAt < 100) return;
    this.lastBroadcastAt = now;
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment();
      const player = attachment?.playerId ? this.players.get(attachment.playerId) : null;
      if (player) this.send(ws, this.snapshotFor(player));
    }
  }
  checkRateLimit(ws) {
    const now = Date.now();
    const bucket = this.rateLimits.get(ws) ?? { windowStartedAt: now, count: 0 };
    if (now - bucket.windowStartedAt >= 1e3) {
      bucket.windowStartedAt = now;
      bucket.count = 0;
    }
    bucket.count += 1;
    this.rateLimits.set(ws, bucket);
    return bucket.count <= MAX_MESSAGES_PER_SECOND;
  }
  async webSocketMessage(ws, rawMessage) {
    if (!this.checkRateLimit(ws)) {
      this.send(ws, { type: "error", error: "rate_limited" });
      return;
    }
    const validation = validateMessage(typeof rawMessage === "string" ? rawMessage : "");
    if (!validation.ok) {
      this.send(ws, { type: "error", error: validation.reason });
      return;
    }
    const message = validation.message;
    if (message.type === "ping") {
      this.send(ws, { type: "pong", serverTime: (/* @__PURE__ */ new Date()).toISOString() });
      return;
    }
    if (message.type === "join") {
      const join = validateJoin(message);
      if (!join.ok) {
        this.send(ws, { type: "error", error: join.reason });
        return;
      }
      const walletAddress = message.walletAddress ? String(message.walletAddress) : null;
      const spectrimId = message.spectrimId === void 0 || message.spectrimId === null ? null : String(message.spectrimId);
      let chainState = null;
      if (walletAddress && !spectrimId) {
        if (!isAddress(walletAddress)) {
          this.send(ws, { type: "error", error: "invalid_wallet" });
          return;
        }
      } else if (walletAddress || spectrimId) {
        if (!isAddress(walletAddress) || !/^\d+$/.test(spectrimId ?? "")) {
          this.send(ws, { type: "error", error: "invalid_wallet_or_spectrim" });
          return;
        }
        try {
          chainState = await chainReaderFromEnv(this.env).playerState({
            address: walletAddress,
            spectrimId
          });
        } catch (error) {
          this.send(ws, { type: "error", error: "chain_read_failed", message: error.message });
          return;
        }
        if (chainState.spectrim.owner !== normalizeAddress(walletAddress)) {
          this.send(ws, { type: "error", error: "spectrim_not_owned_by_wallet" });
          return;
        }
      }
      let player = this.players.get(join.id);
      if (!player) {
        player = {
          id: join.id,
          name: join.name,
          rarity: join.rarity,
          x: WORLD_SIZE / 2,
          y: WORLD_SIZE / 2,
          carried: emptyInventory(),
          delivered: emptyInventory(),
          spectre: 0,
          conversionDay: null,
          convertedToday: 0,
          walletAddress: null,
          spectrimId: null,
          effectiveConfig: null,
          effectiveWorldSpeed: null,
          effectiveMagnetRadius: null,
          lastMoveAt: Date.now()
        };
      } else {
        player.name = join.name;
        player.lastMoveAt = Date.now();
      }
      if (chainState) {
        player.rarity = chainState.effectiveConfig.rarityKey;
        player.walletAddress = normalizeAddress(walletAddress);
        player.spectrimId = spectrimId;
        player.effectiveConfig = chainState.effectiveConfig;
        player.effectiveWorldSpeed = chainState.effectiveConfig.effective.worldSpeed;
        player.effectiveMagnetRadius = chainState.effectiveConfig.effective.magnetRadius;
      } else if (!player.effectiveConfig) {
        player.rarity = join.rarity;
        if (walletAddress) player.walletAddress = normalizeAddress(walletAddress);
      }
      this.players.set(player.id, player);
      this.savePlayer(player);
      ws.serializeAttachment({ playerId: player.id });
      this.audit(player.id, "join", {
        name: player.name,
        rarity: player.rarity,
        walletAddress: player.walletAddress,
        spectrimId: player.spectrimId
      });
      this.send(ws, { type: "joined", player: publicPlayer(player) });
      this.broadcastState(true);
      return;
    }
    const attachment = ws.deserializeAttachment();
    const current = attachment?.playerId ? this.players.get(attachment.playerId) : null;
    if (!current) {
      this.send(ws, { type: "error", error: "join_required" });
      return;
    }
    if (message.type === "move") {
      const now = Date.now();
      const moved = movePlayer(current, message, now - current.lastMoveAt);
      moved.lastMoveAt = now;
      const result = collectNearby(moved, this.pebbles);
      this.pebbles = result.remaining;
      this.refillPebbles(result.player);
      this.players.set(current.id, result.player);
      this.savePlayer(result.player);
      if (result.collected.length > 0) {
        this.audit(current.id, "collect", {
          pebbles: result.collected.map(({ id, type, value }) => ({ id, type, value })),
          points: result.collected.reduce((sum, pebble) => sum + pebble.value, 0)
        });
        this.send(ws, {
          type: "collected",
          pebbles: result.collected,
          carriedPoints: inventoryPoints(result.player.carried)
        });
      }
      this.broadcastState();
      return;
    }
    if (message.type === "deliver") {
      const result = deliverToCollector(current);
      if (!result.ok) {
        this.send(ws, { type: "error", error: result.reason });
        return;
      }
      this.players.set(current.id, result.player);
      this.savePlayer(result.player);
      this.audit(current.id, "deliver", {
        collectorId: result.collectorId,
        deliveredPoints: result.deliveredPoints
      });
      this.send(ws, {
        type: "delivered",
        collectorId: result.collectorId,
        deliveredPoints: result.deliveredPoints,
        player: publicPlayer(result.player)
      });
      this.broadcastState(true);
      return;
    }
    if (message.type === "convert") {
      const result = convertDelivered(current, message.points, dayKey());
      this.players.set(current.id, result.player);
      this.savePlayer(result.player);
      this.audit(current.id, "convert", {
        gross: result.gross,
        playerAmount: result.playerAmount,
        houseAmount: result.houseAmount,
        remainingCap: result.remainingCap
      });
      this.send(ws, {
        type: "converted",
        gross: result.gross,
        playerAmount: result.playerAmount,
        houseAmount: result.houseAmount,
        remainingCap: result.remainingCap,
        player: publicPlayer(result.player)
      });
      this.broadcastState(true);
    }
  }
  async webSocketClose(ws) {
    const attachment = ws.deserializeAttachment();
    if (attachment?.playerId) this.audit(attachment.playerId, "disconnect", {});
  }
  async webSocketError(ws) {
    const attachment = ws.deserializeAttachment();
    if (attachment?.playerId) this.audit(attachment.playerId, "websocket_error", {});
  }
};
export {
  SpectriaWorld,
  index_default as default
};
