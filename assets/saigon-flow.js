/* Spectria — fluxo Saigon compartilhado (Forja, Fusao, Passe).
 * Estilo do ovo: um clique, carteira abre (senha/conectar) e pede duas
 * confirmacoes em sequencia. Teste sem dinheiro real, chainId 202601. */
(function (global) {
  "use strict";
  var CHAIN_ID = 202601, CHAIN_HEX = "0x31769";
  var RPC = "https://saigon-testnet.roninchain.com/rpc";
  var EXPLORER = "https://saigon-explorer.roninchain.com";
  var provider = null, account = null;
  function words(h) { var b = String(h).replace(/^0x/, ""), o = []; for (var i = 0; i < b.length; i += 64) o.push(b.slice(i, i + 64)); return o; }
  function uint(w) { return BigInt("0x" + w); }
  function wordUint(n) { return BigInt(n).toString(16).padStart(64, "0"); }
  function wordAddr(a) { return String(a).replace(/^0x/, "").toLowerCase().padStart(64, "0"); }
  function formatRon(wei) {
    var s = BigInt(wei).toString().padStart(19, "0");
    var i = s.slice(0, -18), f = s.slice(-18).replace(/0+$/, "");
    return f ? i + "," + f : i;
  }
  function getProvider() { return (global.ronin && global.ronin.provider) || global.ethereum || null; }
  async function connect(setStatus) {
    provider = getProvider();
    if (!provider) throw new Error("Ronin Wallet não encontrada neste navegador. Abra a extensão/app da Ronin Wallet e recarregue a página.");
    if (setStatus) setStatus("Abrindo a <b>Ronin Wallet</b>: entre com a sua senha e confirme <b>conectar</b>…");
    var accs = await provider.request({ method: "eth_requestAccounts" });
    account = accs && accs[0];
    if (!account) throw new Error("Nenhuma conta conectada na carteira.");
    var id = Number(BigInt(await provider.request({ method: "eth_chainId" })));
    if (id !== CHAIN_ID) {
      try { await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] }); }
      catch (e) {
        if (e.code !== 4902) throw e;
        await provider.request({ method: "wallet_addEthereumChain", params: [{ chainId: CHAIN_HEX, chainName: "Ronin Saigon Testnet", nativeCurrency: { name: "RON", symbol: "RON", decimals: 18 }, rpcUrls: [RPC], blockExplorerUrls: [EXPLORER] }] });
      }
      id = Number(BigInt(await provider.request({ method: "eth_chainId" })));
      if (id !== CHAIN_ID) throw new Error("Rede errada (chainId " + id + "). Troque para Ronin Saigon 202601 — nada foi assinado.");
    }
    return account;
  }
  async function call(to, data) {
    var p = provider || getProvider();
    return p.request({ method: "eth_call", params: [{ to: to, data: data }, "latest"] });
  }
  async function readPrice(to, selector, fallbackWei) {
    try { return uint(words(await call(to, selector))[0]); }
    catch (e) { return BigInt(fallbackWei); }
  }
  async function waitReceipt(hash) {
    for (var i = 0; i < 90; i++) {
      var r = await provider.request({ method: "eth_getTransactionReceipt", params: [hash] });
      if (r) {
        if (r.status !== "0x1") throw new Error("A transação falhou na Saigon: " + hash);
        return r;
      }
      await new Promise(function (res) { setTimeout(res, 2000); });
    }
    throw new Error("A transação ainda não confirmou. Confira no explorer: " + EXPLORER + "/tx/" + hash);
  }
  async function send(to, data, valueWei) {
    var hash = await provider.request({ method: "eth_sendTransaction", params: [{ from: account, to: to, data: data, value: "0x" + BigInt(valueWei).toString(16) }] });
    var receipt = await waitReceipt(hash);
    return { hash: hash, receipt: receipt };
  }
  function findLog(receipt, contract, topic) {
    return (receipt.logs || []).find(function (l) {
      return l.address.toLowerCase() === contract.toLowerCase() && l.topics[0] === topic;
    }) || null;
  }
  function topicUint(t) { return uint(String(t).slice(2)); }
  global.SpectriaFlow = {
    CHAIN_ID: CHAIN_ID, EXPLORER: EXPLORER,
    connect: connect, call: call, readPrice: readPrice, send: send,
    words: words, uint: uint, wordUint: wordUint, wordAddr: wordAddr,
    formatRon: formatRon, findLog: findLog, topicUint: topicUint,
    account: function () { return account; }
  };
})(typeof window !== "undefined" ? window : globalThis);
