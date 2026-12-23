/* Spectria — carteira ao entrar + NFTs da carteira (Saigon, teste).
 *
 * Regra de Marcus (2026-12-22): assim que a pessoa entra no site, o site
 * pede a conexao com a Ronin Wallet; depois de conectar, o site enxerga
 * os NFTs da carteira — e quem tiver casa/land NFT ve a casa relativa
 * (a land exata do token: parcela, area, raridade e estrutura).
 *
 * Conectar aqui NAO assina transacao nenhuma: e so eth_requestAccounts
 * + troca para a rede Saigon (202601) + leitura publica (eth_call).
 * Comprar/abrir/resgatar continua pedindo confirmacao na carteira, na
 * pagina de cada fluxo. Quem recusar pode continuar sem carteira; o
 * pedido automatico acontece uma vez por sessao do navegador.
 */
(function (global) {
  "use strict";
  if (global.SpectriaWallet) return;

  var CHAIN_ID = 202601, CHAIN_HEX = "0x31769";
  var RPC = "https://saigon-testnet.roninchain.com/rpc";
  var EXPLORER = "https://saigon-explorer.roninchain.com";
  var SESSION_KEY = "spectria.wallet.prompted.v1";

  var CONTRACTS = {
    land: "0x1F1eD2e0FDAa6Da853B46DCDD38969205b014Ee3", // SpectriaLand (casa/land, max. 1.000)
    spectrim: "0xf60Ef5116DFA76Fc85703f293f7Ad36526a8238c",
    egg: "0x91BAbFae00B67007daB778E41A7c3491cCC53CD9",
    forge: "0xc2A7ED4333c3A0f92e1e3ab300DB9Eb708d91187",
    pass: "0x6019f08ab1c7f5D94ca23781f5b5Eb32B8Ab023A",
    rewards: "0xfFbA35788232BCaFb261F855C2945E775b038F7E",
    items1155: "0xa66C2De99F9Aa7a0226180b65955eAbb2163Fb5C",
    spectre: "0x3D6A7E154C9E6D5688348C4AED57d290e6Aa2E51"
  };
  // Contratos anteriores da Saigon: NFT antigo continua sendo do dono,
  // entao o site tambem enxerga ovo/recompensa/item deles.
  var LEGACY = {
    eggs: ["0xe1590B0A63FcDaA8614f092F4d45Bdd5c0ef1BD1",
           "0x5b804DB315e068DE98416A0Bbcb81Fc376938F4b",
           "0x14d50B94c3fc0e3D3ba92cFf99Fd22E369F503c6"],
    forge: ["0x37298FA7DDC8200bd5Efa5e7E6cA3177c861fBDd"],
    rewards: ["0x30ce3815470f8119384e5310D752f831ad7B19AA",
              "0x678c099d866cB46796F3EDCabbfC33F01De1C596"]
  };
  var SEL = {
    balanceOf: "0x70a08231", balanceOf1155: "0x00fdd58e",
    ownerOf: "0x6352211e", totalMinted: "0xa2309ff8",
    totalPacks: "0x7281df12", totalItems: "0x2799276d",
    totalRewards: "0x0e15561a", traitsOf: "0x5efab6e4",
    passes: "0x6e321ce4", packs: "0xb84c1392", items: "0xbfb231d2",
    rewards: "0xf301af42", isCappedEgg: "0x75e9f183",
    eggMaxRarity: "0x5b89446c", houseVariant: "0x209e0651"
  };
  var RARITIES = ["Comum", "Incomum", "Raro", "Épico", "Lendário"];
  var SLOTS = ["Cabeça", "Rosto", "Corpo", "Flutuante", "Aura"];

  var scriptEl = document.currentScript;
  var scriptUrl = scriptEl && scriptEl.src ? new URL(scriptEl.src, location.href) : null;
  var scriptDir = scriptUrl ? scriptUrl.href.replace(/[^/]*$/, "") : new URL("assets/", location.href).href;
  // Aceita o arquivo em /assets/wallet-nfts.js ou, se publicado por engano
  // na raiz, /wallet-nfts.js: imagens/scripts continuam vindo de /assets/.
  var SITE_BASE = /\/assets\/$/.test(scriptDir) ? scriptDir.replace(/assets\/$/, "") : scriptDir;
  var ASSET_BASE = SITE_BASE + "assets/";

  var provider = null, account = null, inventory = null;
  var connecting = null, loading = null, ui = null;

  /* ---------------- lands/casas: mesma conta do jogo/servidor ------- */
  var AREAS = ["Névoa Baixa", "Lago Violeta", "Bosque dos Sussurros",
    "Colinas de Cristal", "Vale da Aurora", "Ruínas do Farol",
    "Pântano Luminoso", "Jardim Sereno", "Pico da Lua"];
  var LAND_TIERS = {
    common: { label: "Comum", squares: 4, size: "2×2", interior: "8×6", rooms: "1 ambiente",
      decor: "1 troféu · 1 tapete · 1 luminária (3 peças)",
      houses: ["Cabana Fantasma", "Tenda Cogumelo"] },
    rare: { label: "Rara", squares: 8, size: "2×4", interior: "12×8", rooms: "sala + quarto/observatório",
      decor: "2 troféus · 2 tapetes · 2 luminárias (6 peças)",
      houses: ["Torre de Cristal", "Casa Árvore Observatório"] },
    epic: { label: "Épica", squares: 16, size: "4×4", interior: "16×12", rooms: "hall + galeria + quarto + jardim interno/portal",
      decor: "5 troféus · 3 tapetes · 4 luminárias (12 peças)",
      houses: ["Castelo Dourado", "Templo do Portal"] }
  };
  var LANDS = null;
  function buildLands() {
    if (LANDS) return LANDS;
    var slots = [], middle = [], slot, i;
    for (slot = 0; slot < 10000; slot++) {
      if ((slot % 100 + 3 * Math.floor(slot / 100)) % 10 !== 0) continue;
      slots.push(slot);
      var r = Math.floor(slot / 100);
      if (r >= 34 && r <= 65) middle.push(slot);
    }
    var epic = {}, rare = {};
    for (i = 0; i < 83; i++) epic[middle[Math.floor((i + 0.5) * middle.length / 83)]] = true;
    var rest = slots.filter(function (x) { return !epic[x]; });
    for (i = 0; i < 250; i++) rare[rest[Math.floor((i + 0.5) * rest.length / 250)]] = true;
    LANDS = slots.map(function (s, idx) {
      var number = idx + 1;
      var tier = epic[s] ? "epic" : (rare[s] ? "rare" : "common");
      var col = s % 100, row = Math.floor(s / 100);
      var cx = (col + 0.5) * (432000 / 100) + (((s * 53) % 5) - 2) * 700;
      var cy = (row + 0.5) * (432000 / 100) + (((s * 41) % 5) - 2) * 700;
      for (var cyy = 72000; cyy <= 360000; cyy += 144000) {
        for (var cxx = 72000; cxx <= 360000; cxx += 144000) {
          var dx = cx - cxx, dy = cy - cyy, dist = Math.hypot(dx, dy);
          if (dist < 5400) { cx = cxx + dx / dist * 5400; cy = cyy + dy / dist * 5400; }
        }
      }
      var areaIndex = Math.min(2, Math.floor(cy / 144000)) * 3 +
        Math.min(2, Math.floor(cx / 144000));
      var variant = (number % 2) + 1;
      return {
        number: number, id: "L-" + String(number).padStart(3, "0"),
        parcelNumber: s + 1, slot: s, tier: tier,
        tierLabel: LAND_TIERS[tier].label, areaIndex: areaIndex,
        areaName: AREAS[areaIndex], variant: variant,
        houseName: LAND_TIERS[tier].houses[variant - 1],
        squares: LAND_TIERS[tier].squares, size: LAND_TIERS[tier].size,
        interior: LAND_TIERS[tier].interior, rooms: LAND_TIERS[tier].rooms,
        decor: LAND_TIERS[tier].decor,
        image: ASSET_BASE + "lands/estrutura-" +
          tier.replace("common", "comum").replace("rare", "rara").replace("epic", "epica") +
          "-" + variant + ".png"
      };
    });
    return LANDS;
  }
  function landFor(tokenId, variantChoice) {
    var n = Number(tokenId);
    if (!isFinite(n) || n < 1 || n > 1000) return null;
    var base = buildLands()[n - 1];
    var out = {}, k;
    for (k in base) out[k] = base[k];
    if (variantChoice === 1 || variantChoice === 2) {
      out.variant = variantChoice;
      out.houseName = LAND_TIERS[out.tier].houses[variantChoice - 1];
      out.image = ASSET_BASE + "lands/estrutura-" +
        out.tier.replace("common", "comum").replace("rare", "rara").replace("epic", "epica") +
        "-" + variantChoice + ".png";
    }
    return out;
  }

  /* ---------------- leitura publica na Saigon (eth_call) ------------- */
  function wordUint(n) { return BigInt(n).toString(16).padStart(64, "0"); }
  function wordAddr(a) { return String(a).replace(/^0x/, "").toLowerCase().padStart(64, "0"); }
  function words(h) {
    var b = String(h || "").replace(/^0x/, ""), o = [];
    for (var i = 0; i < b.length; i += 64) o.push(b.slice(i, i + 64));
    return o;
  }
  function uint(w) { return w ? BigInt("0x" + w) : 0n; }
  function ownerFromHex(h) {
    var w = words(h)[0];
    return w ? "0x" + w.slice(-40).toLowerCase() : null;
  }

  async function rpcBatch(calls) {
    var out = new Array(calls.length).fill(null);
    var CHUNK = 40;
    for (var start = 0; start < calls.length; start += CHUNK) {
      var slice = calls.slice(start, start + CHUNK);
      var payload = slice.map(function (c, i) {
        return { jsonrpc: "2.0", id: start + i, method: "eth_call",
          params: [{ to: c.to, data: c.data }, "latest"] };
      });
      var done = false;
      for (var attempt = 0; attempt < 5 && !done; attempt++) {
        try {
          var res = await fetch(RPC, { method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload) });
          var json = await res.json();
          // RPC publica limita rajada: espera e tenta de novo em vez de
          // fingir que a carteira esta vazia.
          if (res.status === 429 || (json && !Array.isArray(json) &&
              /too many/i.test(String(json.message || "")))) {
            throw new Error("rate-limit");
          }
          var rows = Array.isArray(json) ? json : [json];
          rows.forEach(function (row) {
            if (row && typeof row.id === "number" && row.result) out[row.id] = row.result;
          });
          done = true;
        } catch (e) {
          if (attempt < 4) await new Promise(function (r) { setTimeout(r, 800 * (attempt + 1)); });
        }
      }
    }
    return out;
  }
  async function readUint(to, data) {
    var r = await rpcBatch([{ to: to, data: data }]);
    return r[0] ? Number(uint(words(r[0])[0])) : 0;
  }
  async function owned721(contract, balance, maxId) {
    if (!balance || !maxId) return [];
    var mine = [];
    // Blocos de 40 e para assim que achou o saldo inteiro: nao varre
    // 1.000 lands nem 200 recompensas antigas a toa na RPC publica.
    for (var start = 1; start <= maxId && mine.length < balance; start += 40) {
      var calls = [];
      for (var id = start; id < Math.min(start + 40, maxId + 1); id++) {
        calls.push({ to: contract, data: SEL.ownerOf + wordUint(id) });
      }
      var owners = await rpcBatch(calls);
      owners.forEach(function (hex, i) {
        if (hex && mine.length < balance &&
            ownerFromHex(hex) === account.toLowerCase()) mine.push(start + i);
      });
    }
    return mine;
  }

  async function loadInventory() {
    if (!account) return null;
    if (loading) return loading;
    loading = (async function () {
      var addr = wordAddr(account);
      var head = await rpcBatch([
        { to: CONTRACTS.land, data: SEL.balanceOf + addr },
        { to: CONTRACTS.spectrim, data: SEL.balanceOf + addr },
        { to: CONTRACTS.spectrim, data: SEL.totalMinted },
        { to: CONTRACTS.egg, data: SEL.balanceOf + addr },
        { to: CONTRACTS.egg, data: SEL.totalMinted },
        { to: CONTRACTS.forge, data: SEL.balanceOf + addr },
        { to: CONTRACTS.forge, data: SEL.totalPacks },
        { to: CONTRACTS.forge, data: SEL.totalItems },
        { to: CONTRACTS.pass, data: SEL.balanceOf + addr },
        { to: CONTRACTS.pass, data: SEL.totalMinted },
        { to: CONTRACTS.rewards, data: SEL.balanceOf + addr },
        { to: CONTRACTS.rewards, data: SEL.totalRewards },
        { to: CONTRACTS.spectre, data: SEL.balanceOf + addr }
      ]);
      var num = function (i) { return head[i] ? Number(uint(words(head[i])[0])) : 0; };
      var inv = {
        account: account, chainId: CHAIN_ID, loadedAt: Date.now(),
        spectre: head[12] ? uint(words(head[12])[0]) : 0n,
        houses: [], spectrims: [], eggs: [], forge: [], passes: [],
        rewards: [], items1155: [], totalNfts: 0
      };

      var jobs = [];
      // Casa/land NFT -> casa relativa de cada token.
      jobs.push(async function () {
        var ids = await owned721(CONTRACTS.land, num(0), 1000);
        if (!ids.length) return;
        var variants = await rpcBatch(ids.map(function (id) {
          return { to: CONTRACTS.land, data: SEL.houseVariant + wordUint(id) };
        }));
        inv.houses = ids.map(function (id, i) {
          var v = variants[i] ? Number(uint(words(variants[i])[0])) : 0;
          return { tokenId: id, contract: CONTRACTS.land, land: landFor(id, v) };
        }).filter(function (h) { return !!h.land; });
      });
      // Spectrins + atributos.
      jobs.push(async function () {
        var ids = await owned721(CONTRACTS.spectrim, num(1), num(2));
        if (!ids.length) return;
        var traits = await rpcBatch(ids.map(function (id) {
          return { to: CONTRACTS.spectrim, data: SEL.traitsOf + wordUint(id) };
        }));
        inv.spectrims = ids.map(function (id, i) {
          var w = words(traits[i] || "");
          return { tokenId: id, contract: CONTRACTS.spectrim,
            rarity: w[0] ? Number(uint(w[0])) : 0,
            speed: w[1] ? Number(uint(w[1])) : 0,
            magnet: w[2] ? Number(uint(w[2])) : 0,
            shine: w[3] ? Number(uint(w[3])) : 0 };
        });
      });
      // Ovos fechados (contrato atual + anteriores da Saigon).
      jobs.push(async function () {
        var eggContracts = [CONTRACTS.egg].concat(LEGACY.eggs);
        var found = [];
        for (var ci = 0; ci < eggContracts.length; ci++) {
          var contract = eggContracts[ci];
          var bal = ci === 0 ? num(3) : await readUint(contract, SEL.balanceOf + addr);
          if (!bal) continue;
          var total = ci === 0 ? num(4) : await readUint(contract, SEL.totalMinted);
          var ids = await owned721(contract, bal, total || 200);
          ids.forEach(function (id) { found.push({ tokenId: id, contract: contract }); });
        }
        if (!found.length) return;
        var calls = [];
        found.forEach(function (egg) {
          calls.push({ to: egg.contract, data: SEL.isCappedEgg + wordUint(egg.tokenId) });
          calls.push({ to: egg.contract, data: SEL.eggMaxRarity + wordUint(egg.tokenId) });
        });
        var meta = await rpcBatch(calls);
        inv.eggs = found.map(function (egg, i) {
          egg.capped = meta[i * 2] ? uint(words(meta[i * 2])[0]) !== 0n : false;
          egg.maxRarity = meta[i * 2 + 1] ? Number(uint(words(meta[i * 2 + 1])[0])) : null;
          return egg;
        });
      });
      // Forja: pacotes fechados e itens abertos (mesmo contrato ERC-721).
      jobs.push(async function () {
        var forgeContracts = [CONTRACTS.forge].concat(LEGACY.forge);
        var found = [];
        for (var ci = 0; ci < forgeContracts.length; ci++) {
          var contract = forgeContracts[ci];
          var bal = ci === 0 ? num(5) : await readUint(contract, SEL.balanceOf + addr);
          if (!bal) continue;
          var maxId = ci === 0 ? num(6) + num(7) : 200;
          var ids = await owned721(contract, bal, maxId || 200);
          ids.forEach(function (id) { found.push({ tokenId: id, contract: contract }); });
        }
        if (!found.length) return;
        var meta = await rpcBatch(found.map(function (f) {
          return { to: f.contract, data: SEL.items + wordUint(f.tokenId) };
        }));
        inv.forge = found.map(function (f, i) {
          var w = words(meta[i] || "");
          var exists = w[5] ? uint(w[5]) !== 0n : false;
          if (!exists) return { tokenId: f.tokenId, contract: f.contract, kind: "pack" };
          return { tokenId: f.tokenId, contract: f.contract, kind: "item",
            slot: Number(uint(w[0])), rarity: Number(uint(w[1])),
            bonusTenths: Number(uint(w[2])) };
        });
      });
      // Passe de Temporada.
      jobs.push(async function () {
        var ids = await owned721(CONTRACTS.pass, num(8), num(9));
        if (!ids.length) return;
        var meta = await rpcBatch(ids.map(function (id) {
          return { to: CONTRACTS.pass, data: SEL.passes + wordUint(id) };
        }));
        inv.passes = ids.map(function (id, i) {
          var w = words(meta[i] || "");
          return { tokenId: id, contract: CONTRACTS.pass,
            season: w[0] ? Number(uint(w[0])) : 1,
            active: w[1] ? uint(w[1]) !== 0n : false };
        });
      });
      // Recompensas NFT do passe (itens/titulos cosmeticos).
      jobs.push(async function () {
        var rewardContracts = [CONTRACTS.rewards].concat(LEGACY.rewards);
        var found = [];
        for (var ci = 0; ci < rewardContracts.length; ci++) {
          var contract = rewardContracts[ci];
          var bal = ci === 0 ? num(10) : await readUint(contract, SEL.balanceOf + addr);
          if (!bal) continue;
          var ids = await owned721(contract, bal, ci === 0 ? num(11) : 200);
          ids.forEach(function (id) { found.push({ tokenId: id, contract: contract }); });
        }
        if (!found.length) return;
        var meta = await rpcBatch(found.map(function (r) {
          return { to: r.contract, data: SEL.rewards + wordUint(r.tokenId) };
        }));
        inv.rewards = found.map(function (r, i) {
          var w = words(meta[i] || "");
          return { tokenId: r.tokenId, contract: r.contract,
            level: w[0] ? Number(uint(w[0])) : 0,
            track: w[1] ? Number(uint(w[1])) : 0,
            slot: w[2] ? Number(uint(w[2])) : 0,
            rarity: w[3] ? Number(uint(w[3])) : 0,
            isItem: w[4] ? uint(w[4]) !== 0n : false };
        });
      });
      // Itens classicos ERC-1155 (ids definidos de teste: 1 e 101..105).
      jobs.push(async function () {
        var known = [1, 101, 102, 103, 104, 105];
        var calls = [];
        known.forEach(function (id) {
          calls.push({ to: CONTRACTS.items1155, data: SEL.balanceOf1155 + addr + wordUint(id) });
          calls.push({ to: CONTRACTS.items1155, data: SEL.items + wordUint(id) });
        });
        var meta = await rpcBatch(calls);
        known.forEach(function (id, i) {
          var bal = meta[i * 2] ? Number(uint(words(meta[i * 2])[0])) : 0;
          if (!bal) return;
          var w = words(meta[i * 2 + 1] || "");
          inv.items1155.push({ tokenId: id, contract: CONTRACTS.items1155, amount: bal,
            slot: w[0] ? Number(uint(w[0])) : 0,
            rarity: w[1] ? Number(uint(w[1])) : 0 });
        });
      });

      // Sequencial de proposito: a RPC publica da Saigon corta rajada
      // paralela e a carteira pareceria vazia.
      for (var ji = 0; ji < jobs.length; ji++) await jobs[ji]();
      inv.totalNfts = inv.houses.length + inv.spectrims.length + inv.eggs.length +
        inv.forge.length + inv.passes.length + inv.rewards.length +
        inv.items1155.reduce(function (s, x) { return s + x.amount; }, 0);
      inventory = inv;
      renderPanel();
      global.dispatchEvent(new CustomEvent("spectria:nfts", { detail: inv }));
      return inv;
    })();
    try { return await loading; } finally { loading = null; }
  }

  /* ---------------- conexao da carteira ------------------------------ */
  function getProvider() {
    return (global.ronin && global.ronin.provider) || global.ethereum || null;
  }
  async function waitProvider(ms) {
    var until = Date.now() + (ms || 2500);
    while (Date.now() < until) {
      var p = getProvider();
      if (p) return p;
      await new Promise(function (r) { setTimeout(r, 150); });
    }
    return getProvider();
  }
  async function ensureSaigon(p) {
    var id = Number(BigInt(await p.request({ method: "eth_chainId" })));
    if (id === CHAIN_ID) return;
    try {
      await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
    } catch (e) {
      if (!e || e.code !== 4902) throw e;
      await p.request({ method: "wallet_addEthereumChain", params: [{
        chainId: CHAIN_HEX, chainName: "Ronin Saigon Testnet",
        nativeCurrency: { name: "RON", symbol: "RON", decimals: 18 },
        rpcUrls: [RPC], blockExplorerUrls: [EXPLORER]
      }] });
    }
  }
  function shortAddr(a) { return a ? a.slice(0, 6) + "…" + a.slice(-4) : ""; }

  async function connectWallet() {
    if (connecting) return connecting;
    connecting = (async function () {
      provider = await waitProvider(2500);
      if (!provider) {
        throw new Error("Ronin Wallet não encontrada neste navegador. Abra a extensão/app da Ronin Wallet e recarregue a página.");
      }
      setStatus("Abrindo a Ronin Wallet: entre com a sua senha e confirme conectar…");
      var accs = await provider.request({ method: "eth_requestAccounts" });
      if (!accs || !accs[0]) throw new Error("Nenhuma conta conectada na carteira.");
      account = accs[0];
      await ensureSaigon(provider);
      bindProviderEvents();
      hidePrompt();
      setStatus("Carteira conectada. Lendo seus NFTs na Saigon…");
      renderPanel();
      global.dispatchEvent(new CustomEvent("spectria:wallet", { detail: { account: account } }));
      await loadInventory();
      return account;
    })();
    try { return await connecting; } finally { connecting = null; }
  }

  var eventsBound = false;
  function bindProviderEvents() {
    if (!provider || eventsBound || typeof provider.on !== "function") return;
    eventsBound = true;
    provider.on("accountsChanged", function (accs) {
      account = accs && accs[0] ? accs[0] : null;
      inventory = null;
      renderPanel();
      if (account) {
        global.dispatchEvent(new CustomEvent("spectria:wallet", { detail: { account: account } }));
        loadInventory().catch(function () {});
      }
    });
    provider.on("chainChanged", function () {
      if (account) loadInventory().catch(function () {});
    });
  }

  /* ---------------- interface ---------------------------------------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function loadVisuals() {
    [["spectrim-visual.js", "SpectrimVisual"],
     ["item-visual.js", "ItemVisual"],
     ["pass-visual.js", "PassVisual"]].forEach(function (pair) {
      if (global[pair[1]]) return;
      var s = document.createElement("script");
      s.src = ASSET_BASE + pair[0];
      s.async = true;
      s.onload = function () { renderPanel(); };
      document.head.appendChild(s);
    });
  }
  function injectCss() {
    if (document.getElementById("spectria-wallet-css")) return;
    var style = document.createElement("style");
    style.id = "spectria-wallet-css";
    style.textContent =
      ".spw-pill{position:static;flex:0 0 auto;border:1px solid rgba(253,230,138,.55);" +
      "background:linear-gradient(90deg,#2a0a5e,#4c1d95);color:#fff;border-radius:999px;padding:10px 16px;" +
      "font:800 14px Nunito,Arial,sans-serif;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.45)}" +
      ".spw-pill:hover{filter:brightness(1.15)}" +
      ".spw-overlay{position:fixed;inset:0;z-index:100001;background:rgba(8,2,24,.72);display:grid;" +
      "place-items:center;padding:16px}" +
      ".spw-overlay[hidden]{display:none!important}" +
      ".spw-box{width:min(920px,100%);max-height:min(88vh,900px);overflow:auto;background:linear-gradient(180deg,#241447,#150832);" +
      "border:1px solid rgba(196,181,253,.45);border-radius:22px;color:#f5f0ff;padding:24px;" +
      "font:600 15px/1.5 Nunito,Arial,sans-serif;box-shadow:0 24px 70px rgba(0,0,0,.6)}" +
      ".spw-box h2{margin:0 0 8px;font-size:26px}.spw-box h3{margin:22px 0 10px;font-size:19px;color:#fde68a}" +
      ".spw-muted{color:#cdbcf5}.spw-status{margin:12px 0;color:#a7f3d0;font-weight:800}" +
      ".spw-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}" +
      ".spw-btn{border:0;border-radius:14px;padding:13px 20px;font:900 15px Nunito,Arial,sans-serif;cursor:pointer}" +
      ".spw-primary{background:linear-gradient(90deg,#fde68a,#f59e0b);color:#2a1503}" +
      ".spw-ghost{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4)}" +
      ".spw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}" +
      ".spw-card{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);" +
      "border-radius:16px;padding:12px;text-align:center}" +
      ".spw-card img,.spw-card canvas{width:132px;height:132px;object-fit:contain;image-rendering:pixelated;" +
      "background:rgba(0,0,0,.25);border-radius:12px}" +
      ".spw-card b{display:block;margin-top:8px}.spw-card span{display:block;color:#cdbcf5;font-size:13px}" +
      ".spw-house{display:grid;grid-template-columns:220px 1fr;gap:18px;align-items:center;" +
      "background:rgba(253,230,138,.08);border:1px solid rgba(253,230,138,.45);border-radius:18px;padding:16px;margin-bottom:12px}" +
      ".spw-house img{width:220px;height:220px;object-fit:contain;image-rendering:pixelated;" +
      "background:rgba(0,0,0,.3);border-radius:14px}" +
      ".spw-house h4{margin:0 0 6px;font-size:22px}.spw-house p{margin:4px 0;color:#e9d5ff}" +
      ".spw-close{float:right}.spw-link{color:#fde68a;font-weight:900}" +
      "@media(max-width:640px){.spw-pill{padding:8px 11px;font-size:12px}.spw-house{grid-template-columns:1fr}" +
      ".spw-house img{width:100%;height:190px}}";
    document.head.appendChild(style);
  }
  function buildUi() {
    if (ui) return ui;
    injectCss();
    var pill = el("button", "spw-pill", "👛 Conectar carteira");
    pill.type = "button";
    pill.title = "Conectar é opcional: o site funciona sem carteira";
    pill.addEventListener("click", function () {
      if (account) { openPanel(); return; }
      pill.disabled = true;
      pill.textContent = "👛 Conectando…";
      connectWallet().then(function () {
        pill.disabled = false;
        renderPill();
      }).catch(function (e) {
        pill.disabled = false;
        renderPill();
        setStatus(e && e.code === 4001
          ? "Você cancelou na carteira. Nada foi assinado — pode continuar sem carteira."
          : "⚠️ " + ((e && e.message) || e));
      });
    });
    // Botao no topo, ao lado do Discord (pedido de Marcus, 2026-12-22).
    // Sem Discord na pagina, entra no fim da navegacao/cabecalho do topo.
    var discord = document.querySelector(
      'nav a[href*="discord.gg"], header a[href*="discord.gg"]');
    if (discord && discord.parentNode) {
      discord.parentNode.insertBefore(pill, discord.nextSibling);
    } else {
      var top = document.querySelector("nav, header");
      if (top) {
        var discordLink = el("a", null, "Discord");
        discordLink.href = "https://discord.gg/NDQxSJ3UJ";
        discordLink.target = "_blank";
        discordLink.rel = "noopener";
        top.appendChild(discordLink);
        top.appendChild(pill);
      } else document.body.appendChild(pill);
    }

    var overlay = el("div", "spw-overlay");
    overlay.hidden = true;
    var box = el("div", "spw-box");
    overlay.appendChild(box);
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeOverlay();
    });
    document.body.appendChild(overlay);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeOverlay();
    });
    ui = { pill: pill, overlay: overlay, box: box, status: "" };
    return ui;
  }
  function setStatus(text) {
    buildUi();
    ui.status = text || "";
    var node = ui.box.querySelector(".spw-status");
    if (node) node.textContent = ui.status;
    renderPill();
  }
  function renderPill() {
    if (!ui) return;
    if (!account) { ui.pill.textContent = "👛 Conectar carteira"; return; }
    var count = inventory ? " · " + inventory.totalNfts + " NFT" + (inventory.totalNfts === 1 ? "" : "s") : "";
    var house = inventory && inventory.houses.length ? " · 🏠 " + inventory.houses[0].land.id : "";
    ui.pill.textContent = "👛 " + shortAddr(account) + count + house;
  }
  function closeOverlay() {
    if (!ui) return;
    ui.overlay.hidden = true;
    ui.overlay.style.display = "none";
  }
  function showOverlay() {
    if (!ui) return;
    ui.overlay.hidden = false;
    ui.overlay.style.display = "grid";
  }
  function hidePrompt() { closeOverlay(); }
  function openPrompt(manual) {
    buildUi();
    var box = ui.box;
    box.innerHTML = "";
    box.appendChild(el("h2", null, "Conecte sua carteira Ronin"));
    box.appendChild(el("p", "spw-muted",
      "Conectar é opcional e o site funciona sem carteira. Ao conectar, o Spectria enxerga seus NFTs: " +
      "Spectrins, ovos, itens, passe — e, se você tiver casa/land NFT, mostrar a sua casa. " +
      "Conectar não assina transação nenhuma e não gasta nada: é só leitura na rede de teste Saigon, sem dinheiro real."));
    var status = el("p", "spw-status", ui.status || "");
    box.appendChild(status);
    var actions = el("div", "spw-actions");
    var connectBtn = el("button", "spw-btn spw-primary", "Conectar carteira");
    connectBtn.type = "button";
    connectBtn.addEventListener("click", function () {
      connectBtn.disabled = true;
      connectWallet().then(function () { openPanel(); }).catch(function (e) {
        connectBtn.disabled = false;
        setStatus(e && e.code === 4001
          ? "Você cancelou na carteira. Nada foi assinado."
          : "⚠️ " + ((e && e.message) || e));
      });
    });
    var laterBtn = el("button", "spw-btn spw-ghost", "Continuar sem carteira");
    laterBtn.type = "button";
    laterBtn.addEventListener("click", function () {
      try { sessionStorage.setItem(SESSION_KEY, "dismissed"); } catch (e) {}
      closeOverlay();
    });
    actions.appendChild(connectBtn);
    actions.appendChild(laterBtn);
    box.appendChild(actions);
    showOverlay();
    if (manual) connectBtn.focus();
  }

  function formatSpectre(wei) {
    var s = BigInt(wei).toString().padStart(19, "0");
    var i = s.slice(0, -18), f = s.slice(-18).replace(/0+$/, "");
    return f ? i + "," + f.slice(0, 4) : i;
  }
  function card(title, lines) {
    var c = el("div", "spw-card");
    c.appendChild(el("b", null, title));
    lines.forEach(function (line) { c.appendChild(el("span", null, line)); });
    return c;
  }
  function withCanvas(c, w, h, draw) {
    var canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    c.insertBefore(canvas, c.firstChild);
    try { draw(canvas); } catch (e) {}
    return c;
  }
  function group(box, title, cards) {
    if (!cards.length) return;
    box.appendChild(el("h3", null, title + " (" + cards.length + ")"));
    var grid = el("div", "spw-grid");
    cards.forEach(function (c) { grid.appendChild(c); });
    box.appendChild(grid);
  }

  function renderPanel() {
    renderPill();
    if (!ui || ui.overlay.hidden || !account) return;
    openPanel();
  }
  function openPanel() {
    buildUi();
    var box = ui.box;
    box.innerHTML = "";
    var close = el("button", "spw-btn spw-ghost spw-close", "Fechar");
    close.type = "button";
    close.addEventListener("click", closeOverlay);
    box.appendChild(close);
    box.appendChild(el("h2", null, "Sua carteira no Spectria"));
    box.appendChild(el("p", "spw-muted",
      account ? shortAddr(account) + " · Ronin Saigon (teste, sem dinheiro real)" : "Carteira não conectada."));
    var status = el("p", "spw-status", ui.status || "");
    box.appendChild(status);
    if (!account) { showOverlay(); return; }
    if (!inventory) {
      box.appendChild(el("p", null, "Lendo seus NFTs na Saigon…"));
      showOverlay();
      return;
    }
    var inv = inventory;
    box.appendChild(el("p", null,
      inv.totalNfts + " NFT" + (inv.totalNfts === 1 ? "" : "s") +
      " nesta carteira · Saldo Spectre (teste): " + formatSpectre(inv.spectre)));

    // Casa relativa: quem tem land NFT ve a casa exata do token.
    if (inv.houses.length) {
      box.appendChild(el("h3", null, inv.houses.length === 1 ? "🏠 Sua casa" : "🏠 Suas casas (" + inv.houses.length + ")"));
      inv.houses.forEach(function (h) {
        var land = h.land;
        var wrap = el("div", "spw-house");
        var img = document.createElement("img");
        img.src = land.image;
        img.alt = land.houseName + " — Land " + land.id;
        wrap.appendChild(img);
        var info = el("div");
        info.appendChild(el("h4", null, land.houseName));
        info.appendChild(el("p", null,
          "Land " + land.id + " · " + land.tierLabel + " · parcela " +
          land.parcelNumber.toLocaleString("pt-BR") + " de 10.000 · " + land.areaName));
        info.appendChild(el("p", null,
          "Tamanho no mapa: " + land.squares + " quadradinhos (" + land.size + ") · " +
          "Interior " + land.interior + " · " + land.rooms));
        info.appendChild(el("p", null, "Decoração: " + land.decor + " — só cosmético, sem bônus."));
        var link = el("a", "spw-link", "Abrir minha casa →");
        link.href = SITE_BASE + "casa/";
        info.appendChild(link);
        wrap.appendChild(info);
        box.appendChild(wrap);
      });
    } else {
      box.appendChild(el("h3", null, "🏠 Sua casa"));
      box.appendChild(el("p", "spw-muted",
        "Nenhuma casa/land NFT nesta carteira ainda. Quando você tiver uma, " +
        "a casa dela aparece aqui automaticamente, com parcela, área e raridade."));
    }

    group(box, "Spectrins", inv.spectrims.map(function (s) {
      var name = global.SpectrimVisual
        ? global.SpectrimVisual.displayName(s.tokenId)
        : "Spectrim #" + s.tokenId;
      var c = card(name, [
        RARITIES[s.rarity] || ("Raridade " + s.rarity),
        "Velocidade " + s.speed + " · Ímã " + s.magnet + " · Brilho " + s.shine
      ]);
      if (global.SpectrimVisual) {
        withCanvas(c, 240, 240, function (canvas) {
          global.SpectrimVisual.drawPortrait(canvas, {
            chainId: CHAIN_ID, contract: s.contract, tokenId: s.tokenId,
            rarity: s.rarity, speed: s.speed, magnet: s.magnet, shine: s.shine
          });
        });
      }
      return c;
    }));
    group(box, "Ovos fechados", inv.eggs.map(function (egg) {
      var c = card("Ovo #" + egg.tokenId, [
        egg.capped
          ? "Qualidade até " + (RARITIES[egg.maxRarity] || egg.maxRarity)
          : "Nasce só um Spectrim, sem item"
      ]);
      var img = document.createElement("img");
      img.src = ASSET_BASE + "spectria-ovo-recortado.webp";
      img.alt = "Ovo Spectria #" + egg.tokenId;
      c.insertBefore(img, c.firstChild);
      return c;
    }));
    group(box, "Forja — pacotes e itens", inv.forge.map(function (f) {
      if (f.kind === "pack") return card("Pacote da Forja #" + f.tokenId, ["Fechado — abra na Forja"]);
      var name = "Item #" + f.tokenId;
      if (global.ItemVisual) {
        name = global.ItemVisual.traitsFor({
          chainId: CHAIN_ID, contract: f.contract, tokenId: f.tokenId,
          slot: f.slot, rarity: f.rarity
        }).name;
      }
      var c = card(name, [
        (SLOTS[f.slot] || "Slot " + f.slot) + " · " + (RARITIES[f.rarity] || f.rarity),
        "Bônus +" + String(f.bonusTenths / 10).replace(".", ",")
      ]);
      if (global.ItemVisual) {
        withCanvas(c, 240, 240, function (canvas) {
          global.ItemVisual.drawPortrait(canvas, {
            chainId: CHAIN_ID, contract: f.contract, tokenId: f.tokenId,
            slot: f.slot, rarity: f.rarity
          });
        });
      }
      return c;
    }));
    group(box, "Passe de Temporada", inv.passes.map(function (p) {
      var c = card("Passe #" + p.tokenId, [
        "Temporada " + p.season + (p.active ? " · ativo" : " · falta ativar")
      ]);
      if (global.PassVisual) {
        withCanvas(c, 360, 240, function (canvas) {
          global.PassVisual.drawCard(canvas, {
            chainId: CHAIN_ID, contract: p.contract, tokenId: p.tokenId,
            season: p.season, active: p.active
          });
        });
      }
      return c;
    }));
    group(box, "Recompensas do passe", inv.rewards.map(function (r) {
      return card(
        (r.isItem ? "Item do passe" : "Recompensa do passe") + " #" + r.tokenId,
        ["Nível " + r.level + " · trilha " + (r.track ? "do passe" : "gratuita") +
         (r.isItem ? " · " + (SLOTS[r.slot] || "") + " " + (RARITIES[r.rarity] || "") : "")]
      );
    }));
    group(box, "Itens clássicos", inv.items1155.map(function (it) {
      return card("Item #" + it.tokenId + (it.amount > 1 ? " ×" + it.amount : ""), [
        (SLOTS[it.slot] || "Slot " + it.slot) + " · " + (RARITIES[it.rarity] || it.rarity)
      ]);
    }));
    if (!inv.totalNfts) {
      box.appendChild(el("p", "spw-muted",
        "Nenhum NFT do Spectria nesta carteira ainda. Abra um ovo, forje um item " +
        "ou compre o passe de teste — depois volte aqui que o site já enxerga."));
    }
    var actions = el("div", "spw-actions");
    var refresh = el("button", "spw-btn spw-primary", "Atualizar NFTs");
    refresh.type = "button";
    refresh.addEventListener("click", function () {
      setStatus("Atualizando seus NFTs…");
      loadInventory().then(function () { setStatus("NFTs atualizados."); })
        .catch(function (e) { setStatus("⚠️ " + ((e && e.message) || e)); });
    });
    actions.appendChild(refresh);
    box.appendChild(actions);
    showOverlay();
  }

  /* ---------------- entrada no site ---------------------------------- */
  async function init() {
    buildUi();
    loadVisuals();
    provider = await waitProvider(2500);
    if (provider) {
      bindProviderEvents();
      try {
        var accs = await provider.request({ method: "eth_accounts" });
        if (accs && accs[0]) {
          account = accs[0];
          renderPill();
          global.dispatchEvent(new CustomEvent("spectria:wallet", { detail: { account: account } }));
          loadInventory().catch(function () {});
          return;
        }
      } catch (e) { /* segue para o pedido de conexao */ }
    }
    // Sem popup ao entrar (Marcus, 2026-12-22): quem nao tem carteira
    // navega livremente; conectar e opcional, pelo botao no topo ao
    // lado do Discord. Conta ja autorizada entra silenciosamente acima.
    closeOverlay();
    renderPill();
  }

  global.SpectriaWallet = {
    connect: connectWallet,
    refresh: loadInventory,
    account: function () { return account; },
    inventory: function () { return inventory; },
    landFor: landFor,
    lands: buildLands,
    contracts: CONTRACTS,
    openPanel: openPanel,
    openPrompt: openPrompt
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : globalThis);
