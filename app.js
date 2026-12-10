(function () {
  "use strict";

  const DECKS = window.CARD_DECKS;
  const SCENES = window.PARENT_SCENES;
  const VALID_DECK_IDS = new Set(DECKS.map((d) => d.id));
  const VALID_SCENE_IDS = new Set(SCENES.map((s) => s.id));
  const $ = (id) => document.getElementById(id);

  // ---------- 存储 ----------
  const SETTINGS_KEY = "bb_settings_v1";
  const LOG_KEY = "bb_log_v1";
  const AI_CONFIG_KEY = "bb_ai_config_v1";
  const CUSTOM_CARDS_KEY = "bb_custom_cards_v1";
  const CUSTOM_LINES_KEY = "bb_custom_lines_v1";

  const AI_PRESETS = {
    dashscope: {
      name: "通义千问 VL（阿里云百炼）",
      apiType: "openai",
      endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
      model: "qwen-vl-plus",
      hint: "国内 5G 直连快、支持浏览器跨域。在阿里云百炼控制台获取 API Key（通常以 sk- 开头）后粘贴到下方即可。"
    },
    siliconflow: {
      name: "硅基流动（SiliconFlow）",
      apiType: "openai",
      endpoint: "https://api.siliconflow.cn/v1/chat/completions",
      model: "Qwen/Qwen2.5-VL-7B-Instruct",
      hint: "国内直连稳定。在硅基流动后台创建 API Key 后粘贴到下方即可。"
    },
    gemini: {
      name: "Google Gemini",
      apiType: "gemini",
      endpoint: "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
      model: "gemini-2.5-flash",
      hint: "使用 Google AI Studio 获取的 API Key（需设备网络可访问 Google）。"
    },
    custom: {
      name: "自定义（OpenAI 兼容 / 自建中转）",
      apiType: "openai",
      endpoint: "",
      model: "",
      hint: "支持任何兼容 OpenAI Chat Completions 视觉格式（image_url）的接口或自建中转地址。"
    }
  };

  const defaults = { order: "zh-en", yue: false, rate: 0.8, options: 2, limit: 10 };
  const aiDefaults = {
    provider: "dashscope",
    apiKey: "",
    model: AI_PRESETS.dashscope.model,
    endpoint: AI_PRESETS.dashscope.endpoint
  };

  function safeParse(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  const settings = Object.assign({}, defaults, safeParse(localStorage.getItem(SETTINGS_KEY)));
  const logs = safeParse(localStorage.getItem(LOG_KEY)) || {};
  const aiConfig = Object.assign({}, aiDefaults, safeParse(localStorage.getItem(AI_CONFIG_KEY)));
  let customCards = Array.isArray(safeParse(localStorage.getItem(CUSTOM_CARDS_KEY)))
    ? safeParse(localStorage.getItem(CUSTOM_CARDS_KEY))
    : [];
  let customLines = Array.isArray(safeParse(localStorage.getItem(CUSTOM_LINES_KEY)))
    ? safeParse(localStorage.getItem(CUSTOM_LINES_KEY))
    : [];

  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} }
  function saveLogs() { try { localStorage.setItem(LOG_KEY, JSON.stringify(logs)); } catch (e) {} }
  function saveAiConfig() { try { localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(aiConfig)); } catch (e) {} }
  function saveCustomLines() {
    try {
      localStorage.setItem(CUSTOM_LINES_KEY, JSON.stringify(customLines));
      return true;
    } catch (e) {
      toast("保存失败：浏览器本地存储空间已满");
      return false;
    }
  }
  function saveCustomCards(fallbackTarget) {
    try {
      localStorage.setItem(CUSTOM_CARDS_KEY, JSON.stringify(customCards));
      return { ok: true, strippedPhoto: false };
    } catch (e) {
      if (fallbackTarget && fallbackTarget.img) {
        delete fallbackTarget.img;
        try {
          localStorage.setItem(CUSTOM_CARDS_KEY, JSON.stringify(customCards));
          return { ok: true, strippedPhoto: true };
        } catch (e2) {
          return { ok: false, strippedPhoto: true };
        }
      }
      return { ok: false, strippedPhoto: false };
    }
  }

  function uid(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function today() {
    const k = todayKey();
    if (!logs[k]) logs[k] = { cards: 0, words: {}, gameRight: 0, gameTotal: 0, childSeconds: 0, practiced: {}, used: {}, challenge: 0, note: "" };
    return logs[k];
  }

  // ---------- 语音 ----------
  const synth = window.speechSynthesis;
  let voices = [];
  function loadVoices() { voices = synth ? synth.getVoices() : []; renderVoiceInfo(); }
  if (synth) {
    loadVoices();
    if (typeof synth.addEventListener === "function") synth.addEventListener("voiceschanged", loadVoices);
    else synth.onvoiceschanged = loadVoices;
  }
  function norm(l) { return (l || "").toLowerCase().replace("_", "-"); }
  function pickVoice(kind) {
    if (!voices.length) return null;
    const by = (fn) => voices.find((v) => fn(norm(v.lang), v));
    if (kind === "zh") {
      return by((l) => l === "zh-cn") || by((l) => l.startsWith("cmn")) || by((l) => l.startsWith("zh") && !/hk|tw|yue/.test(l));
    }
    if (kind === "yue") {
      return by((l) => l === "zh-hk") || by((l) => l.startsWith("yue"));
    }
    return by((l, v) => l === "en-us" && /samantha|google|ava|allison|aria|jenny/i.test(v.name)) || by((l) => l === "en-us") || by((l) => l.startsWith("en"));
  }
  const LANG = { zh: "zh-CN", en: "en-US", yue: "zh-HK" };
  function utter(text, kind, rate) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG[kind];
    const v = pickVoice(kind);
    if (v) u.voice = v;
    u.rate = rate || settings.rate;
    u.pitch = kind === "en" ? 1.1 : 1.05;
    return u;
  }
  function speak(parts) {
    if (!synth) { toast("这个浏览器不支持朗读，请用 Safari 或 Chrome 打开"); return; }
    synth.cancel();
    setTimeout(() => parts.forEach((p) => p.text && synth.speak(utter(p.text, p.kind, p.rate))), 60);
  }
  function itemParts(item) {
    const parts = [];
    if (settings.yue && item.yue && pickVoice("yue")) parts.push({ text: item.yue, kind: "yue" });
    const zh = { text: item.zh, kind: "zh" };
    const en = { text: item.en, kind: "en", rate: Math.max(0.6, settings.rate - 0.05) };
    if (settings.order === "zh-en") parts.push(zh, en);
    else if (settings.order === "en-zh") parts.push(en, zh);
    else if (settings.order === "zh") parts.push(zh);
    else parts.push(en);
    return parts;
  }

  // ---------- 通用 UI 与词库合并 ----------
  function visualHTML(item) {
    if (item.img) return '<img class="card-photo" src="' + esc(item.img) + '" alt="' + esc(item.zh) + '" />';
    if (item.c) return '<span class="swatch" style="background:' + esc(item.c) + '"></span>';
    return esc(item.e || "⭐");
  }
  function cardHTML(item) {
    const badge = item.custom ? '<span class="card-badge">⭐ 自建</span>' : "";
    return badge + '<div class="visual">' + visualHTML(item) + '</div><div class="zh">' + esc(item.zh) + '</div><div class="en">' + esc(item.en) + "</div>";
  }
  function deckListWithCustom() {
    if (!customCards.length) return DECKS;
    return [{ id: "custom", name: "我的词卡", icon: "⭐" }].concat(DECKS);
  }
  function getDeckItems(deckId) {
    if (deckId === "custom") return customCards.slice();
    const builtIn = DECKS.find((d) => d.id === deckId);
    const mine = customCards.filter((c) => c.deck === deckId);
    return mine.concat(builtIn ? builtIn.items : []);
  }
  function deckNameById(deckId) {
    const d = DECKS.find((x) => x.id === deckId);
    return d ? d.icon + " " + d.name : "🛁 日常";
  }
  function getSceneLines(sceneId) {
    const builtIn = SCENES.find((s) => s.id === sceneId);
    const mine = customLines.filter((l) => l.scene === sceneId);
    return mine.concat(builtIn ? builtIn.lines : []);
  }
  function populateDeckSelect(sel) {
    sel.innerHTML = DECKS.map((d) => '<option value="' + esc(d.id) + '">' + esc(d.icon + " " + d.name) + "</option>").join("");
  }
  function populateSceneSelect(sel) {
    sel.innerHTML = SCENES.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.icon + " " + s.name) + "</option>").join("");
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 2800);
  }
  function celebrate() {
    const box = $("confetti");
    const pool = ["🎉", "⭐", "🌟", "🎈", "💖", "👏"];
    for (let i = 0; i < 18; i++) {
      const el = document.createElement("i");
      el.textContent = pool[i % pool.length];
      el.style.left = Math.random() * 100 + "vw";
      el.style.animationDelay = Math.random() * 0.4 + "s";
      box.appendChild(el);
      setTimeout(() => el.remove(), 2200);
    }
  }
  function renderChips(container, list, activeId, onPick) {
    container.innerHTML = "";
    list.forEach((d) => {
      const b = document.createElement("button");
      b.className = "chip" + (d.id === activeId ? " active" : "");
      b.textContent = d.icon + " " + d.name;
      b.onclick = () => onPick(d.id);
      container.appendChild(b);
    });
  }

  // ---------- 图片压缩 ----------
  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("图片读取失败，请重新选择"));
      reader.readAsDataURL(file);
    });
  }
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("图片格式不支持，请换一张照片"));
      img.src = src;
    });
  }
  function renderScaledJpeg(img, maxSide, quality) {
    const w = img.naturalWidth || img.width || 1;
    const h = img.naturalHeight || img.height || 1;
    const ratio = Math.min(1, maxSide / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * ratio));
    const th = Math.max(1, Math.round(h * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(img, 0, 0, tw, th);
    return canvas.toDataURL("image/jpeg", quality);
  }
  async function compressPhoto(file) {
    const rawUrl = await readFileAsDataUrl(file);
    const img = await loadImage(rawUrl);
    return {
      apiDataUrl: renderScaledJpeg(img, 800, 0.78),
      thumbDataUrl: renderScaledJpeg(img, 240, 0.72)
    };
  }

  // ---------- 标签页 ----------
  let currentTab = "cards";
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });
  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".tab").forEach((s) => s.classList.toggle("active", s.id === "tab-" + tab));
    if (synth) synth.cancel();
    if (tab === "cards") renderCards();
    if (tab === "game") renderGameChips();
    if (tab === "camera") renderAiStatusBanner();
    if (tab === "log") renderLog();
    if (tab === "parent") renderParent();
  }

  // ---------- 宝宝卡片 ----------
  let cardDeck = DECKS[0].id;
  let bigItem = null;
  function renderCards() {
    const decks = deckListWithCustom();
    if (!decks.some((d) => d.id === cardDeck)) cardDeck = decks[0].id;
    renderChips($("deckChipsCards"), decks, cardDeck, (id) => { cardDeck = id; renderCards(); });
    const grid = $("cardGrid");
    grid.innerHTML = "";
    const items = getDeckItems(cardDeck);
    if (!items.length) {
      grid.innerHTML = '<div class="hint" style="grid-column:1/-1;">还没有自定义词卡，点上方「＋ 添加词卡」或「📸 拍照识物」创建吧！</div>';
      return;
    }
    items.forEach((item) => {
      const el = document.createElement("button");
      el.className = "card";
      el.innerHTML = cardHTML(item);
      el.onclick = () => openBig(item, el);
      grid.appendChild(el);
    });
  }
  function openBig(item, el) {
    bigItem = item;
    if (el) { el.classList.remove("played"); void el.offsetWidth; el.classList.add("played"); }
    $("bigVisual").innerHTML = visualHTML(item);
    $("bigZh").textContent = item.zh;
    $("bigPy").textContent = item.py || "";
    $("bigEn").textContent = item.en;
    const hasSent = !!(item.sentenceEn || item.sentenceZh);
    $("bigSentence").hidden = !hasSent;
    if (hasSent) {
      $("bigSentEn").textContent = item.sentenceEn || "";
      $("bigSentZh").textContent = item.sentenceZh || "";
    }
    $("bigCustomActions").hidden = !item.custom;
    $("cardOverlay").hidden = false;
    speak(itemParts(item));
    const t = today();
    t.cards += 1;
    const key = item.zh + " / " + item.en;
    t.words[key] = (t.words[key] || 0) + 1;
    saveLogs();
  }
  $("btnReplay").onclick = (e) => { e.stopPropagation(); if (bigItem) speak(itemParts(bigItem)); };
  $("btnBigSpeakSent").onclick = (e) => {
    e.stopPropagation();
    if (!bigItem) return;
    const parts = [];
    if (bigItem.sentenceEn) parts.push({ text: bigItem.sentenceEn, kind: "en", rate: 0.82 });
    if (bigItem.sentenceZh) parts.push({ text: bigItem.sentenceZh, kind: "zh" });
    if (parts.length) speak(parts);
  };
  $("btnCloseCard").onclick = (e) => { e.stopPropagation(); $("cardOverlay").hidden = true; };
  $("cardOverlay").onclick = (e) => { if (e.target.id === "cardOverlay") $("cardOverlay").hidden = true; };
  $("bigCard").onclick = (e) => { if (e.target.closest("button")) return; if (bigItem) speak(itemParts(bigItem)); };
  $("btnEditBigCard").onclick = (e) => {
    e.stopPropagation();
    if (!bigItem || !bigItem.custom) return;
    $("cardOverlay").hidden = true;
    openCardEditor(bigItem);
  };
  $("btnDeleteBigCard").onclick = (e) => {
    e.stopPropagation();
    if (!bigItem || !bigItem.custom) return;
    if (!confirm("确定删除词卡「" + bigItem.zh + " / " + bigItem.en + "」吗？")) return;
    deleteCustomCardById(bigItem.id);
    $("cardOverlay").hidden = true;
  };
  $("btnAddCard").onclick = () => openCardEditor(null);
  $("btnQuickCamera").onclick = () => switchTab("camera");

  // ---------- 自定义词卡编辑器 ----------
  let editingCardId = null;
  let editorPhotoDataUrl = "";
  populateDeckSelect($("ceDeck"));
  populateDeckSelect($("resEditDeck"));
  populateSceneSelect($("leScene"));

  function renderEditorPhoto() {
    const box = $("cePhotoPreview");
    if (editorPhotoDataUrl) {
      box.innerHTML = '<img src="' + esc(editorPhotoDataUrl) + '" alt="配图预览" />';
      $("btnCeRemovePhoto").hidden = false;
    } else {
      box.textContent = $("ceEmoji").value.trim() || "🖼️";
      $("btnCeRemovePhoto").hidden = true;
    }
  }
  function openCardEditor(card) {
    editingCardId = card ? card.id : null;
    $("cardEditorTitle").textContent = card ? "✏️ 编辑自定义词卡" : "➕ 新增宝宝词卡";
    $("ceZh").value = card ? card.zh : "";
    $("ceEn").value = card ? card.en : "";
    $("cePy").value = card ? (card.py || "") : "";
    $("ceEmoji").value = card ? (card.e || "") : "";
    $("ceDeck").value = card && VALID_DECK_IDS.has(card.deck) ? card.deck : (VALID_DECK_IDS.has(cardDeck) ? cardDeck : "daily");
    $("ceSentEn").value = card ? (card.sentenceEn || "") : "";
    $("ceSentZh").value = card ? (card.sentenceZh || "") : "";
    editorPhotoDataUrl = card && card.img ? card.img : "";
    $("btnDeleteCard").hidden = !card;
    renderEditorPhoto();
    $("cardEditorOverlay").hidden = false;
  }
  $("ceEmoji").addEventListener("input", () => { if (!editorPhotoDataUrl) renderEditorPhoto(); });
  $("btnCePickPhoto").onclick = () => { $("cePhotoInput").value = ""; $("cePhotoInput").click(); };
  $("cePhotoInput").onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const { thumbDataUrl } = await compressPhoto(file);
      editorPhotoDataUrl = thumbDataUrl;
      renderEditorPhoto();
      toast("配图已压缩就绪");
    } catch (err) {
      toast(err.message || "图片处理失败");
    }
  };
  $("btnCeRemovePhoto").onclick = () => { editorPhotoDataUrl = ""; renderEditorPhoto(); };
  $("btnSaveCard").onclick = () => {
    const zh = $("ceZh").value.trim();
    const en = $("ceEn").value.trim();
    if (!zh || !en) { toast("请填写中文名和英文名"); return; }
    const deck = VALID_DECK_IDS.has($("ceDeck").value) ? $("ceDeck").value : "daily";
    const payload = {
      id: editingCardId || uid("cc"),
      deck,
      zh,
      en,
      py: $("cePy").value.trim(),
      e: $("ceEmoji").value.trim() || "⭐",
      sentenceEn: $("ceSentEn").value.trim(),
      sentenceZh: $("ceSentZh").value.trim(),
      custom: true,
      updatedAt: Date.now()
    };
    if (editorPhotoDataUrl) payload.img = editorPhotoDataUrl;
    if (editingCardId) {
      const idx = customCards.findIndex((c) => c.id === editingCardId);
      if (idx >= 0) customCards[idx] = payload;
      else customCards.unshift(payload);
    } else {
      customCards.unshift(payload);
    }
    const res = saveCustomCards(payload);
    if (!res.ok) {
      if (!editingCardId) customCards.shift();
      toast("保存失败：本机存储空间已满，请先删除部分旧词卡");
      return;
    }
    $("cardEditorOverlay").hidden = true;
    cardDeck = deck;
    renderCards();
    renderGameChips();
    renderSettingsCustomList();
    toast(res.strippedPhoto ? "存储空间紧张，已改用 Emoji 保存该词卡" : (editingCardId ? "词卡已更新 ✅" : "已加入宝宝卡片 ⭐"));
  };
  $("btnDeleteCard").onclick = () => {
    if (!editingCardId) return;
    const item = customCards.find((c) => c.id === editingCardId);
    if (!item) return;
    if (!confirm("确定删除词卡「" + item.zh + " / " + item.en + "」吗？")) return;
    deleteCustomCardById(editingCardId);
    $("cardEditorOverlay").hidden = true;
  };
  $("btnCancelCard").onclick = () => { $("cardEditorOverlay").hidden = true; };
  $("cardEditorOverlay").onclick = (e) => { if (e.target.id === "cardEditorOverlay") $("cardEditorOverlay").hidden = true; };

  function deleteCustomCardById(id) {
    customCards = customCards.filter((c) => c.id !== id);
    saveCustomCards();
    renderCards();
    renderGameChips();
    renderSettingsCustomList();
    toast("已删除自定义词卡");
  }

  // ---------- 找一找 ----------
  const NOT_FINDABLE = new Set(["Hello", "Thank you", "Bye-bye", "Bath time", "Sleep", "Eat", "Hug"]);
  const PLURAL = new Set(["Eyes", "Ears", "Teeth", "Grapes", "Shoes"]);
  let gameDeck = "animals";
  let target = null;
  let gameLocked = false;
  let streak = 0;
  function itemKey(item) { return (item.id || "") + "|" + item.zh + "|" + item.en; }
  function gameItems() { return getDeckItems(gameDeck).filter((i) => !NOT_FINDABLE.has(i.en)); }
  function promptFor(item) {
    const zh = item.zh + "在哪里？";
    let en;
    const actualDeck = item.deck || gameDeck;
    if (actualDeck === "colors") en = "Where is " + item.en.toLowerCase() + "?";
    else if (actualDeck === "family") en = "Where is " + item.en + "?";
    else if (PLURAL.has(item.en)) en = "Where are the " + item.en.toLowerCase() + "?";
    else en = "Where is the " + item.en.toLowerCase() + "?";
    return { zh, en };
  }
  function promptParts(p) {
    const zh = { text: p.zh, kind: "zh" }, en = { text: p.en, kind: "en" };
    if (settings.order === "en-zh") return [en, zh];
    if (settings.order === "zh") return [zh];
    if (settings.order === "en") return [en];
    return [zh, en];
  }
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function renderGameChips() {
    const decks = deckListWithCustom();
    if (!decks.some((d) => d.id === gameDeck)) gameDeck = "animals";
    renderChips($("deckChipsGame"), decks, gameDeck, (id) => { gameDeck = id; renderGameChips(); nextRound(); });
  }
  function nextRound() {
    const pool = gameItems();
    const board = $("gameBoard");
    board.innerHTML = "";
    if (!pool.length) {
      target = null;
      $("gamePromptZh").textContent = "这个分类还没有可找的卡片";
      $("gamePromptEn").textContent = "Add some cards first!";
      return;
    }
    const n = Math.min(Number(settings.options), pool.length);
    let pick;
    do { pick = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && target && itemKey(pick) === itemKey(target));
    target = pick;
    const others = shuffle(pool.filter((i) => itemKey(i) !== itemKey(target))).slice(0, n - 1);
    const opts = shuffle([target].concat(others));
    opts.forEach((item) => {
      const el = document.createElement("button");
      el.className = "card";
      el.innerHTML = '<div class="visual">' + visualHTML(item) + "</div>";
      el.onclick = () => answer(item, el);
      board.appendChild(el);
    });
    const p = promptFor(target);
    $("gamePromptZh").textContent = p.zh;
    $("gamePromptEn").textContent = p.en;
    gameLocked = false;
    speak(promptParts(p));
  }
  function answer(item, el) {
    if (gameLocked || !target) return;
    const t = today();
    t.gameTotal += 1;
    if (itemKey(item) === itemKey(target)) {
      gameLocked = true;
      t.gameRight += 1;
      streak += 1;
      el.classList.add("right");
      el.innerHTML = cardHTML(item);
      celebrate();
      const praise = settings.order === "zh" ? [{ text: "真棒！", kind: "zh" }, { text: item.zh, kind: "zh" }]
        : settings.order === "en" ? [{ text: "Good job! " + item.en + "!", kind: "en" }]
        : [{ text: "真棒！" + item.zh, kind: "zh" }, { text: "Good job! " + item.en + "!", kind: "en" }];
      speak(praise);
      setTimeout(nextRound, 3200);
    } else {
      streak = 0;
      el.classList.remove("wrong"); void el.offsetWidth; el.classList.add("wrong");
      speak([{ text: "再找找", kind: "zh" }, { text: "Try again", kind: "en" }]);
    }
    saveLogs();
    $("gameScore").textContent = "今天找对 " + t.gameRight + " 次" + (streak >= 2 ? " · 连对 " + streak + " 次 🔥" : "");
  }
  $("btnGameStart").onclick = nextRound;
  $("btnGameRepeat").onclick = () => { if (target) speak(promptParts(promptFor(target))); };

  // ---------- 拍照识物（多模态大模型） ----------
  const VISION_PROMPT = [
    "你是一位面向 2 岁中国宝宝的双语启蒙老师。请识别图片中最主要的一个物体，仅输出严格 JSON，不要附加解释。",
    "JSON 字段要求：",
    '{',
    '  "zh": "最常见、适合2岁宝宝的中文名（2-4字，如 苹果、小狗、积木）",',
    '  "py": "带声调拼音（如 píng guǒ）",',
    '  "en": "最常用英文单词（首字母大写，如 Apple）",',
    '  "emoji": "最贴切的单个 Emoji（如 🍎）",',
    '  "deck": "从以下分类ID选最合适的一个：family, animals, food, colors, body, daily",',
    '  "sentenceEn": "1句超简短、适合对2岁宝宝说的亲子英语例句（4-8个词，如 Look! A red apple!）",',
    '  "sentenceZh": "对应的简短中文翻译（如 看！一个红苹果！）"',
    '}'
  ].join("\n");

  const DECK_CN_FALLBACK = {
    "家人": "family", "动物": "animals", "吃的": "food", "食物": "food", "水果": "food",
    "颜色": "colors", "身体": "body", "日常": "daily", "玩具": "daily", "物品": "daily"
  };

  let lastPhotoFile = null;
  let visionState = null; // { apiDataUrl, thumbDataUrl, zh, py, en, emoji, deck, sentenceEn, sentenceZh }

  function hasValidAiConfig() {
    const keyOk = !!(aiConfig.apiKey && aiConfig.apiKey.trim());
    const modelOk = !!(aiConfig.model && aiConfig.model.trim());
    const endpointOk = !!(aiConfig.endpoint && aiConfig.endpoint.trim());
    return keyOk && modelOk && endpointOk;
  }

  function renderAiStatusBanner() {
    const bar = $("aiStatusBanner");
    if (!bar) return;
    const preset = AI_PRESETS[aiConfig.provider] || AI_PRESETS.custom;
    if (!hasValidAiConfig()) {
      bar.className = "ai-status-bar warn";
      bar.innerHTML =
        '<div class="ai-status-text">🔑 尚未配置 AI 拍照识物 API Key（仅保存在本机浏览器）</div>' +
        '<button class="pill-btn accent" id="btnBannerGoSettings">⚙️ 去设置</button>';
    } else {
      bar.className = "ai-status-bar";
      bar.innerHTML =
        '<div class="ai-status-text">✅ 当前识别引擎：<b>' + esc(preset.name) + '</b> · <code>' + esc(aiConfig.model) + "</code></div>" +
        '<button class="pill-btn" id="btnBannerGoSettings">⚙️ 切换</button>';
    }
    $("btnBannerGoSettings").onclick = () => openSettings(true);
  }

  function buildVisionRequest(cfg, apiDataUrl) {
    const preset = AI_PRESETS[cfg.provider] || AI_PRESETS.custom;
    const apiType = preset.apiType;
    const model = (cfg.model || preset.model || "").trim();
    const apiKey = (cfg.apiKey || "").trim();
    const rawEndpoint = (cfg.endpoint || preset.endpoint || "").trim();

    if (apiType === "gemini") {
      const baseUrl = rawEndpoint.replace("{model}", encodeURIComponent(model));
      const sep = baseUrl.indexOf("?") >= 0 ? "&" : "?";
      const url = baseUrl + sep + "key=" + encodeURIComponent(apiKey);
      const base64Only = apiDataUrl.replace(/^data:[^;]+;base64,/, "");
      return {
        apiType: "gemini",
        url,
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: VISION_PROMPT },
                { inline_data: { mime_type: "image/jpeg", data: base64Only } }
              ]
            }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json"
            }
          })
        }
      };
    }

    return {
      apiType: "openai",
      url: rawEndpoint,
      init: {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + apiKey
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 450,
          messages: [{
            role: "user",
            content: [
              { type: "text", text: VISION_PROMPT },
              { type: "image_url", image_url: { url: apiDataUrl } }
            ]
          }]
        })
      }
    };
  }

  function extractVisionText(data, apiType) {
    if (!data) return "";
    if (apiType === "gemini") {
      const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      if (Array.isArray(parts)) return parts.map((p) => p.text || "").join("\n");
      return "";
    }
    const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) return content.map((p) => (typeof p === "string" ? p : (p.text || ""))).join("\n");
    return "";
  }

  function parseVisionResult(rawText) {
    const cleaned = String(rawText || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/```(?:json)?/gi, "")
      .replace(/```/g, "")
      .trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) {
      throw new Error("模型返回格式不是 JSON，请重试或更换支持视觉的模型");
    }
    let parsed;
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } catch (e) {
      throw new Error("识别结果解析失败，请再拍清晰一点重试");
    }
    let deck = String(parsed.deck || parsed.category || "daily").trim().toLowerCase();
    if (!VALID_DECK_IDS.has(deck)) {
      deck = DECK_CN_FALLBACK[String(parsed.deck || parsed.category || "").trim()] || "daily";
    }
    const zh = String(parsed.zh || parsed.chinese || parsed.name_zh || "").trim();
    const en = String(parsed.en || parsed.english || parsed.name_en || "").trim();
    if (!zh && !en) throw new Error("没认出图里的东西，请靠近拍清楚再试试");
    return {
      zh: zh || en,
      en: en || zh,
      py: String(parsed.py || parsed.pinyin || "").trim(),
      emoji: String(parsed.emoji || parsed.e || "📷").trim() || "📷",
      deck,
      sentenceEn: String(parsed.sentenceEn || parsed.sentence_en || parsed.exampleEn || "").trim(),
      sentenceZh: String(parsed.sentenceZh || parsed.sentence_zh || parsed.exampleZh || "").trim()
    };
  }

  function formatVisionError(err, status) {
    if (status === 401 || status === 403) {
      return "API Key 无效或无权限（HTTP " + status + "）。\n请到「⚙️ 设置 → AI 拍照识物配置」检查 API Key 是否完整粘贴、是否有可用额度。";
    }
    if (status === 404) {
      return "接口地址或模型名称不存在（HTTP 404）。\n请检查设置里的「模型名称」与「接口地址」是否匹配当前服务商。";
    }
    if (status === 429) {
      return "请求太频繁或额度用完了（HTTP 429），稍等几秒再试，或检查服务商余额。";
    }
    if (err && /Failed to fetch|Load failed|NetworkError|TypeError/i.test(String(err.message || err))) {
      return "网络连接失败或接口不支持浏览器跨域（CORS）。\n国内手机建议优先使用「通义千问 VL（阿里云百炼）」或「硅基流动」；若选 Google Gemini 需确认网络可访问 Google。";
    }
    return (err && err.message) ? err.message : "识别失败，请再试一次";
  }

  function syncVisionDisplayFromInputs() {
    if (!visionState) return;
    visionState.zh = $("resEditZh").value.trim();
    visionState.en = $("resEditEn").value.trim();
    visionState.py = $("resEditPy").value.trim();
    visionState.emoji = $("resEditEmoji").value.trim() || "📷";
    visionState.deck = VALID_DECK_IDS.has($("resEditDeck").value) ? $("resEditDeck").value : "daily";
    visionState.sentenceEn = $("resEditSentEn").value.trim();
    visionState.sentenceZh = $("resEditSentZh").value.trim();

    $("resEmojiDisplay").textContent = visionState.emoji;
    $("resZhDisplay").textContent = visionState.zh || "（未填中文）";
    $("resPyDisplay").textContent = visionState.py;
    $("resEnDisplay").textContent = visionState.en || "（未填英文）";
    const hasSent = !!(visionState.sentenceEn || visionState.sentenceZh);
    $("resSentenceBox").hidden = !hasSent;
    $("resSentEnDisplay").textContent = visionState.sentenceEn;
    $("resSentZhDisplay").textContent = visionState.sentenceZh;
    $("btnVisionSpeakSent").hidden = !hasSent;
    $("btnVisionSaveLine").hidden = !(visionState.sentenceEn && visionState.sentenceZh);
  }

  function renderVisionResult(state) {
    visionState = state;
    $("visionPhoto").src = state.apiDataUrl;
    $("resEditZh").value = state.zh;
    $("resEditEn").value = state.en;
    $("resEditPy").value = state.py;
    $("resEditEmoji").value = state.emoji;
    $("resEditDeck").value = state.deck;
    $("resEditSentEn").value = state.sentenceEn;
    $("resEditSentZh").value = state.sentenceZh;
    syncVisionDisplayFromInputs();
    $("visionLoading").hidden = true;
    $("visionError").hidden = true;
    $("visionResult").hidden = false;
    speak(itemParts({ zh: state.zh, en: state.en }));
  }

  async function handlePhotoFile(file) {
    if (!file) return;
    lastPhotoFile = file;
    $("visionError").hidden = true;
    $("visionResult").hidden = true;
    $("visionLoading").hidden = false;
    $("visionLoadingText").textContent = "正在压缩图片（节省 5G 流量）…";
    try {
      const { apiDataUrl, thumbDataUrl } = await compressPhoto(file);
      $("visionLoadingPreview").src = thumbDataUrl;
      $("visionLoadingText").textContent = "正在让 AI 识别物体并生成亲子例句…";
      const req = buildVisionRequest(aiConfig, apiDataUrl);
      const resp = await fetch(req.url, req.init);
      if (!resp.ok) {
        let detail = "";
        try {
          const errJson = await resp.json();
          detail = (errJson.error && errJson.error.message) || errJson.message || "";
        } catch (e) {}
        const msg = formatVisionError(detail ? new Error(detail) : null, resp.status);
        throw new Error(detail && resp.status >= 500 ? msg + "\n详情：" + detail : msg);
      }
      const data = await resp.json();
      const rawText = extractVisionText(data, req.apiType);
      const parsed = parseVisionResult(rawText);
      renderVisionResult(Object.assign({ apiDataUrl, thumbDataUrl }, parsed));
    } catch (err) {
      $("visionLoading").hidden = true;
      $("visionErrorText").textContent = formatVisionError(err);
      $("visionError").hidden = false;
    }
  }

  function triggerPhotoPicker(inputEl) {
    if (!hasValidAiConfig()) {
      $("aiKeyPromptOverlay").hidden = false;
      return;
    }
    inputEl.value = "";
    inputEl.click();
  }

  $("btnTakePhoto").onclick = () => triggerPhotoPicker($("cameraInput"));
  $("btnPickAlbum").onclick = () => triggerPhotoPicker($("albumInput"));
  $("cameraInput").onchange = (e) => { if (e.target.files && e.target.files[0]) handlePhotoFile(e.target.files[0]); };
  $("albumInput").onchange = (e) => { if (e.target.files && e.target.files[0]) handlePhotoFile(e.target.files[0]); };

  ["resEditZh", "resEditEn", "resEditPy", "resEditEmoji", "resEditDeck", "resEditSentEn", "resEditSentZh"].forEach((id) => {
    $(id).addEventListener("input", syncVisionDisplayFromInputs);
    $(id).addEventListener("change", syncVisionDisplayFromInputs);
  });

  $("btnVisionSpeakZh").onclick = () => { if (visionState && visionState.zh) speak([{ text: visionState.zh, kind: "zh" }]); };
  $("btnVisionSpeakEn").onclick = () => { if (visionState && visionState.en) speak([{ text: visionState.en, kind: "en", rate: Math.max(0.6, settings.rate - 0.05) }]); };
  $("btnVisionSpeakSent").onclick = () => {
    if (!visionState) return;
    const parts = [];
    if (visionState.sentenceEn) parts.push({ text: visionState.sentenceEn, kind: "en", rate: 0.82 });
    if (visionState.sentenceZh) parts.push({ text: visionState.sentenceZh, kind: "zh" });
    if (parts.length) speak(parts);
  };
  $("btnVisionSaveCard").onclick = () => {
    if (!visionState) return;
    syncVisionDisplayFromInputs();
    if (!visionState.zh || !visionState.en) { toast("请确认中文名和英文名不为空"); return; }
    const newCard = {
      id: uid("cc"),
      deck: visionState.deck,
      zh: visionState.zh,
      py: visionState.py,
      en: visionState.en,
      e: visionState.emoji || "📷",
      img: visionState.thumbDataUrl,
      sentenceEn: visionState.sentenceEn,
      sentenceZh: visionState.sentenceZh,
      custom: true,
      updatedAt: Date.now()
    };
    customCards.unshift(newCard);
    const res = saveCustomCards(newCard);
    if (!res.ok) {
      customCards.shift();
      toast("本机存储空间不足，无法保存新词卡，请先在设置中清理旧词卡");
      return;
    }
    cardDeck = newCard.deck;
    renderCards();
    renderGameChips();
    renderSettingsCustomList();
    celebrate();
    toast(res.strippedPhoto
      ? "本地空间已满，已自动用 Emoji 保存到「" + deckNameById(newCard.deck) + "」"
      : "已带实物照片加入「" + deckNameById(newCard.deck) + "」⭐");
  };
  $("btnVisionSaveLine").onclick = () => {
    if (!visionState) return;
    syncVisionDisplayFromInputs();
    if (!visionState.sentenceEn || !visionState.sentenceZh) { toast("没有可保存的亲子例句"); return; }
    const sceneMap = { food: "meal", animals: "out", daily: "play", body: "bath", family: "morning", colors: "play" };
    const scene = sceneMap[visionState.deck] || "play";
    customLines.unshift({
      id: uid("cl"),
      scene,
      en: visionState.sentenceEn,
      zh: visionState.sentenceZh,
      custom: true
    });
    if (saveCustomLines()) {
      renderParent();
      renderSettingsCustomList();
      toast("亲子例句已加入「爸爸口语」🗣️");
    }
  };
  $("btnVisionReset").onclick = () => {
    visionState = null;
    $("visionResult").hidden = true;
    $("visionError").hidden = true;
    triggerPhotoPicker($("cameraInput"));
  };
  $("btnVisionErrSettings").onclick = () => openSettings(true);
  $("btnVisionErrRetry").onclick = () => { if (lastPhotoFile) handlePhotoFile(lastPhotoFile); };
  $("btnGoAiSettings").onclick = () => { $("aiKeyPromptOverlay").hidden = true; openSettings(true); };
  $("btnCloseAiPrompt").onclick = () => { $("aiKeyPromptOverlay").hidden = true; };
  $("aiKeyPromptOverlay").onclick = (e) => { if (e.target.id === "aiKeyPromptOverlay") $("aiKeyPromptOverlay").hidden = true; };

  // ---------- 爸爸口语 + 微信/iOS 识别提示优化 ----------
  function detectBrowserEnv(ua) {
    const s = ua || navigator.userAgent || "";
    const isWeChat = /MicroMessenger/i.test(s);
    const isIOS = /iP(hone|ad|od)/i.test(s) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return { isWeChat, isIOS };
  }

  function getRecogStatus(ua, hasRecog, isSecure) {
    const env = detectBrowserEnv(ua);
    if (env.isWeChat) {
      return {
        canRecog: false,
        reason: "wechat",
        warn: true,
        banner: "⚠️ 微信内置浏览器不支持语音跟读，请点右上角「...」选择“在默认浏览器中打开（Safari）”使用；在微信里可先点「🔁 跟读打卡」听读练习。"
      };
    }
    if (!isSecure) {
      return {
        canRecog: false,
        reason: "insecure",
        warn: false,
        banner: "提示：跟读打分需要 HTTPS 或 localhost 安全地址；当前可用「🔁 跟读打卡」听读练习。"
      };
    }
    if (!hasRecog) {
      return {
        canRecog: false,
        reason: "unsupported",
        warn: true,
        banner: "当前浏览器不支持语音跟读打分，请使用 iPhone Safari 或 Chrome 浏览器打开；当前可用「🔁 跟读打卡」听读练习。"
      };
    }
    return { canRecog: true, reason: "ok", warn: false, banner: "" };
  }

  function formatRecogError(errCode, ua) {
    const env = detectBrowserEnv(ua);
    if (env.isWeChat) {
      return "微信内置浏览器不支持语音跟读，请点右上角「...」选择“在默认浏览器中打开（Safari）”使用。";
    }
    if (errCode === "service-not-allowed") {
      if (env.isIOS) {
        return "语音识别服务未开启（service-not-allowed）。\n请依次检查：\n1. iPhone「设置 → 通用 → 键盘 → 启用听写」已打开；\n2.「设置 → Safari 浏览器 → 麦克风」设为允许；\n3. 如果是在微信/其他 App 内打开，请改用 Safari 打开。";
      }
      return "语音识别服务被禁用（service-not-allowed）。\n请检查系统语音听写与浏览器麦克风权限，或改用 Safari / Chrome 浏览器。";
    }
    if (errCode === "not-allowed") {
      if (env.isIOS) {
        return "麦克风未授权（not-allowed）。\n请点 Safari 地址栏左侧图标进入「网站设置」允许麦克风，或在 iPhone「设置 → Safari 浏览器 → 麦克风」中允许。";
      }
      return "麦克风没有授权（not-allowed），请点击浏览器地址栏左侧图标允许使用麦克风。";
    }
    if (errCode === "audio-capture") {
      return "未检测到可用麦克风（audio-capture）。请检查麦克风是否被其他应用占用、耳机连接或系统麦克风权限。";
    }
    if (errCode === "no-speech") {
      return "没有听到说话声，请靠近麦克风清晰地再读一遍。";
    }
    if (errCode === "network") {
      return "语音识别网络异常（network），请检查网络连接后再试（iPhone 建议使用 Safari）。";
    }
    if (errCode === "aborted") {
      return "本次录音已取消，点击按钮可重新跟读。";
    }
    return "没听清（" + errCode + "），请靠近麦克风再试一次。";
  }

  function currentRecogEnv() {
    const Recog = window.SpeechRecognition || window.webkitSpeechRecognition;
    return {
      Recog,
      status: getRecogStatus(navigator.userAgent, !!Recog, window.isSecureContext)
    };
  }

  let sceneId = SCENES[0].id;
  function allBuiltInLines() { return SCENES.reduce((a, s) => a.concat(s.lines), []); }
  function dailyLine() {
    const lines = allBuiltInLines();
    const k = todayKey().replace(/-/g, "");
    return lines[Number(k) % lines.length];
  }
  function renderParent() {
    const t = today();
    const d = dailyLine();
    const { status } = currentRecogEnv();
    $("dailyChallenge").innerHTML =
      '<div class="label">🎯 今日挑战：今天对女儿真实说 5 次这句</div>' +
      '<div class="en">' + esc(d.en) + '</div><div class="zh">' + esc(d.zh) + "</div>" +
      '<div class="row"><button class="big-btn small" id="dcPlay">🔊 听</button>' +
      '<button class="big-btn small" id="dcAdd">✅ 刚刚说了一次</button></div>' +
      '<div class="counter">今天已说 ' + t.challenge + " / 5 次" + (t.challenge >= 5 ? " 🏆 完成！" : "") + "</div>";
    $("dcPlay").onclick = () => speak([{ text: d.en, kind: "en", rate: 0.85 }]);
    $("dcAdd").onclick = () => {
      t.challenge += 1; saveLogs();
      if (t.challenge === 5) { celebrate(); toast("今日挑战完成！明天换一句 💪"); }
      renderParent();
    };
    const hintEl = $("recogHint");
    hintEl.textContent = status.banner;
    hintEl.className = "hint" + (status.warn ? " warn" : "");

    renderChips($("sceneChips"), SCENES, sceneId, (id) => { sceneId = id; renderParent(); });
    const list = $("lineList");
    list.innerHTML = "";
    getSceneLines(sceneId).forEach((line) => {
      const box = document.createElement("div");
      box.className = "line" + (t.used[line.en] ? " used" : "");
      const best = t.practiced[line.en];
      const customBtns = line.custom
        ? '<button class="big-btn small ghost" data-act="edit">✏️ 编辑</button>' +
          '<button class="big-btn small ghost danger-text" data-act="del">🗑️</button>'
        : "";
      box.innerHTML =
        '<div class="line-head"><div class="en">' + esc(line.en) + "</div>" +
        (line.custom ? '<span class="line-custom-tag">⭐ 自建</span>' : "") + "</div>" +
        '<div class="zh">' + esc(line.zh) + "</div>" +
        '<div class="row">' +
        '<button class="big-btn small" data-act="play">🔊 听</button>' +
        '<button class="big-btn small ghost" data-act="slow">🐢 慢速</button>' +
        '<button class="big-btn small ghost" data-act="rec">' + (status.canRecog ? "🎤 跟读打分" : "🔁 跟读打卡") + "</button>" +
        '<button class="big-btn small ghost" data-act="used">' + (t.used[line.en] ? "✅ 今天说过了" : "👧 对娃说过") + "</button>" +
        customBtns +
        "</div>" +
        '<div class="result"></div>' +
        '<div class="badges">' + (best !== undefined ? "今日最好：" + best + (status.canRecog ? " 分" : " 次") : "") + "</div>";
      box.querySelector('[data-act="play"]').onclick = () => speak([{ text: line.en, kind: "en", rate: 0.9 }]);
      box.querySelector('[data-act="slow"]').onclick = () => speak([{ text: line.en, kind: "en", rate: 0.6 }]);
      box.querySelector('[data-act="used"]').onclick = () => {
        t.used[line.en] = !t.used[line.en]; saveLogs(); renderParent();
      };
      box.querySelector('[data-act="rec"]').onclick = (e) => practice(line, box, e.currentTarget);
      if (line.custom) {
        box.querySelector('[data-act="edit"]').onclick = () => openLineEditor(line);
        box.querySelector('[data-act="del"]').onclick = () => {
          if (!confirm("确定删除这句自定义口语吗？")) return;
          customLines = customLines.filter((x) => x.id !== line.id);
          saveCustomLines();
          renderParent();
          renderSettingsCustomList();
          toast("已删除自定义短句");
        };
      }
      list.appendChild(box);
    });
  }
  function words(s) { return s.toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean); }
  function practice(line, box, btn) {
    const t = today();
    const result = box.querySelector(".result");
    const { Recog, status } = currentRecogEnv();
    if (!status.canRecog) {
      t.practiced[line.en] = (t.practiced[line.en] || 0) + 1;
      saveLogs();
      speak([{ text: line.en, kind: "en", rate: 0.85 }]);
      if (status.reason === "wechat") {
        result.innerHTML =
          '<div class="result-tip">微信内置浏览器不支持语音跟读，请点右上角「...」选择“在默认浏览器中打开（Safari）”使用。\n（已为你播音并记录跟读打卡：今天第 ' +
          t.practiced[line.en] + " 次）</div>";
      } else {
        result.innerHTML =
          '<div class="result-tip">' + esc(status.banner) +
          "\n（已为你播音并记录跟读打卡：今天第 " + t.practiced[line.en] + " 次）</div>";
      }
      box.querySelector(".badges").textContent = "今日最好：" + t.practiced[line.en] + " 次";
      return;
    }
    if (synth) synth.cancel();
    const r = new Recog();
    r.lang = "en-US"; r.interimResults = false; r.maxAlternatives = 3;
    btn.textContent = "🔴 请说…"; btn.disabled = true;
    result.textContent = "正在听，请对着麦克风说出这句英文";
    let done = false;
    r.onresult = (ev) => {
      done = true;
      const alts = Array.from(ev.results[0]).map((a) => a.transcript);
      const targetWords = words(line.en);
      let bestScore = -1, bestSaid = "", bestHit = null;
      alts.forEach((said) => {
        const sw = new Set(words(said));
        const hit = targetWords.map((w) => sw.has(w));
        const score = targetWords.length ? Math.round((hit.filter(Boolean).length / targetWords.length) * 100) : 100;
        if (score > bestScore) { bestScore = score; bestSaid = said; bestHit = hit; }
      });
      const origWords = line.en.split(/\s+/);
      const colored = origWords.map((w, i) => '<span class="' + (bestHit && bestHit[i] ? "w-ok" : "w-miss") + '">' + esc(w) + "</span>").join(" ");
      const msg = bestScore >= 90 ? "太棒了！发音很清楚 🎉" : bestScore >= 60 ? "不错！红色的词再练练" : "再慢一点、清楚一点试试";
      result.innerHTML = "识别到：“" + esc(bestSaid) + "”<br/>" + colored + "<br/><b>" + bestScore + " 分</b> · " + msg;
      t.practiced[line.en] = Math.max(t.practiced[line.en] || 0, bestScore);
      saveLogs();
      box.querySelector(".badges").textContent = "今日最好：" + t.practiced[line.en] + " 分";
      if (bestScore >= 90) celebrate();
    };
    r.onerror = (ev) => {
      done = true;
      const tip = formatRecogError(ev.error, navigator.userAgent);
      result.innerHTML = '<div class="result-tip">' + esc(tip) + "</div>";
    };
    r.onend = () => {
      btn.textContent = "🎤 跟读打分"; btn.disabled = false;
      if (!done) result.textContent = "没听到声音，再试一次";
    };
    try {
      r.start();
    } catch (e) {
      btn.textContent = "🎤 跟读打分"; btn.disabled = false;
      result.innerHTML = '<div class="result-tip">启动语音识别失败：' + esc(e.message) + "</div>";
    }
  }

  // ---------- 自定义亲子短句编辑器 ----------
  let editingLineId = null;
  function openLineEditor(line) {
    editingLineId = line ? line.id : null;
    $("lineEditorTitle").textContent = line ? "✏️ 编辑亲子口语" : "➕ 新增亲子口语";
    $("leScene").value = line && VALID_SCENE_IDS.has(line.scene) ? line.scene : sceneId;
    $("leEn").value = line ? line.en : "";
    $("leZh").value = line ? line.zh : "";
    $("btnDeleteLine").hidden = !line;
    $("lineEditorOverlay").hidden = false;
  }
  $("btnAddLine").onclick = () => openLineEditor(null);
  $("btnSaveLine").onclick = () => {
    const en = $("leEn").value.trim();
    const zh = $("leZh").value.trim();
    const scene = VALID_SCENE_IDS.has($("leScene").value) ? $("leScene").value : "play";
    if (!en || !zh) { toast("请填写英文短句和中文意思"); return; }
    const item = { id: editingLineId || uid("cl"), scene, en, zh, custom: true };
    if (editingLineId) {
      const idx = customLines.findIndex((x) => x.id === editingLineId);
      if (idx >= 0) customLines[idx] = item;
      else customLines.unshift(item);
    } else {
      customLines.unshift(item);
    }
    if (!saveCustomLines()) return;
    $("lineEditorOverlay").hidden = true;
    sceneId = scene;
    renderParent();
    renderSettingsCustomList();
    toast(editingLineId ? "亲子短句已更新 ✅" : "已新增亲子短句 🗣️");
  };
  $("btnDeleteLine").onclick = () => {
    if (!editingLineId) return;
    if (!confirm("确定删除这句自定义口语吗？")) return;
    customLines = customLines.filter((x) => x.id !== editingLineId);
    saveCustomLines();
    $("lineEditorOverlay").hidden = true;
    renderParent();
    renderSettingsCustomList();
    toast("已删除自定义短句");
  };
  $("btnCancelLine").onclick = () => { $("lineEditorOverlay").hidden = true; };
  $("lineEditorOverlay").onclick = (e) => { if (e.target.id === "lineEditorOverlay") $("lineEditorOverlay").hidden = true; };

  // ---------- 屏幕时间 ----------
  let restShown = false;
  let extraSeconds = 0;
  setInterval(() => {
    if (document.visibilityState !== "visible") return;
    if (currentTab !== "cards" && currentTab !== "game") return;
    const t = today();
    t.childSeconds += 1;
    if (t.childSeconds % 10 === 0) saveLogs();
    const limit = Number(settings.limit) * 60;
    if (limit > 0 && !restShown && t.childSeconds >= limit + extraSeconds) {
      restShown = true;
      saveLogs();
      if (synth) synth.cancel();
      $("cardOverlay").hidden = true;
      $("restOverlay").hidden = false;
      speak([{ text: "今天玩够啦，我们去玩真的玩具吧", kind: "zh" }, { text: "Bye-bye!", kind: "en" }]);
    }
  }, 1000);
  $("btnRestOk").onclick = () => { $("restOverlay").hidden = true; switchTab("log"); };
  $("btnRestMore").onclick = () => { $("restOverlay").hidden = true; extraSeconds += 5 * 60; restShown = false; };

  // ---------- 记录 ----------
  function topWords(t, n) {
    return Object.entries(t.words).sort((a, b) => b[1] - a[1]).slice(0, n);
  }
  function renderLog() {
    const t = today();
    $("todayLabel").textContent = todayKey();
    const rate = t.gameTotal ? Math.round((t.gameRight / t.gameTotal) * 100) + "%" : "-";
    const practicedN = Object.keys(t.practiced).length;
    const usedN = Object.values(t.used).filter(Boolean).length;
    const stats = [
      [Math.round(t.childSeconds / 60), "宝宝互动分钟"],
      [Object.keys(t.words).length, "宝宝听过的词"],
      [t.gameRight + " / " + t.gameTotal, "找一找 对/总"],
      [rate, "找一找正确率"],
      [practicedN, "爸爸跟读句数"],
      [usedN + t.challenge, "真实对娃说英语次数"]
    ];
    $("statsToday").innerHTML = stats.map((s) => '<div class="stat"><div class="num">' + esc(s[0]) + '</div><div class="lab">' + esc(s[1]) + "</div></div>").join("");
    const tw = topWords(t, 12);
    $("topWords").innerHTML = tw.length ? tw.map((w) => "<span>" + esc(w[0]) + " ×" + w[1] + "</span>").join("") : '<span style="background:none;color:#8a7a6d">今天还没有点卡片</span>';
    $("noteToday").value = t.note || "";
    const keys = Object.keys(logs).sort().reverse().slice(0, 14);
    $("historyTable").innerHTML =
      "<table><tr><th>日期</th><th>宝宝分钟</th><th>词数</th><th>找对</th><th>爸爸跟读</th><th>对娃说</th></tr>" +
      keys.map((k) => {
        const l = logs[k];
        return "<tr><td>" + esc(k.slice(5)) + "</td><td>" + Math.round((l.childSeconds || 0) / 60) + "</td><td>" + Object.keys(l.words || {}).length +
          "</td><td>" + (l.gameRight || 0) + "</td><td>" + Object.keys(l.practiced || {}).length + "</td><td>" +
          (Object.values(l.used || {}).filter(Boolean).length + (l.challenge || 0)) + "</td></tr>";
      }).join("") + "</table>";
  }
  $("noteToday").addEventListener("input", (e) => { today().note = e.target.value; saveLogs(); });
  function diaryText() {
    const t = today();
    const k = todayKey();
    const dayNo = Object.keys(logs).sort().indexOf(k) + 1;
    const tw = topWords(t, 8).map((w) => w[0] + "×" + w[1]).join("、") || "无";
    const used = Object.keys(t.used).filter((e) => t.used[e]);
    const canRecog = currentRecogEnv().status.canRecog;
    const practiced = Object.entries(t.practiced).map((p) => p[0] + "（" + p[1] + (canRecog ? "分" : "次") + "）");
    return [
      "# 宝宝双语乐园 · 使用第 " + dayNo + " 天（" + k + "）",
      "",
      "## 宝宝（2岁，母语化州白话 → 普通话 + 英语）",
      "- 互动时长：" + Math.round(t.childSeconds / 60) + " 分钟",
      "- 听过的词：" + Object.keys(t.words).length + " 个；最常点：" + tw,
      "- 找一找：找对 " + t.gameRight + " 次 / 共点 " + t.gameTotal + " 次",
      "",
      "## 爸爸英语口语",
      "- 今日挑战句：" + dailyLine().en + "（真实说了 " + t.challenge + " 次）",
      "- 跟读练习：" + (practiced.join("；") || "无"),
      "- 真实对女儿说过：" + (used.join("；") || "无"),
      "",
      "## 女儿反应 / 我的感受",
      t.note || "（未填写）",
      "",
      "---",
      "素材用途：视频号真实成长记录 / 小红书工具体验 / 抖音实测对比（遵循先生产→后应用→再选题）"
    ].join("\n");
  }
  $("btnCopyDiary").onclick = async () => {
    const txt = diaryText();
    const out = $("diaryOut");
    out.value = txt; out.hidden = false;
    try { await navigator.clipboard.writeText(txt); toast("已复制！可以粘贴到知识库或发给 AI 做选题"); }
    catch (e) { out.select(); toast("已生成，长按下方文字复制"); }
  };
  $("btnExport").onclick = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), logs }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "宝宝双语记录_" + todayKey() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  // ---------- 设置 & 词库管理/导入导出 ----------
  function renderVoiceInfo() {
    const el = $("voiceInfo");
    if (!el) return;
    if (!synth) { el.textContent = "当前浏览器不支持朗读"; return; }
    const z = pickVoice("zh"), e = pickVoice("en"), y = pickVoice("yue");
    el.textContent = "当前语音 → 普通话：" + (z ? z.name : "系统默认") + "；英语：" + (e ? e.name : "系统默认") + "；粤语：" + (y ? y.name : "未安装");
    $("yueHint").textContent = y ? "" : "这台设备没有粤语语音，勾选也不会播放。iPhone/iPad 可在 设置→辅助功能→朗读内容→声音 里下载“粤语（香港）”。";
  }

  function renderAiSettingsFields() {
    const preset = AI_PRESETS[aiConfig.provider] || AI_PRESETS.dashscope;
    $("aiProvider").value = AI_PRESETS[aiConfig.provider] ? aiConfig.provider : "dashscope";
    $("aiProviderHint").textContent = preset.hint;
    $("aiApiKey").value = aiConfig.apiKey || "";
    $("aiModel").value = aiConfig.model || "";
    $("aiEndpoint").value = aiConfig.endpoint || "";
  }

  function renderSettingsCustomList() {
    const summary = $("customWordSummary");
    const box = $("settingsCustomList");
    if (!summary || !box) return;
    summary.textContent = "已保存 " + customCards.length + " 张自定义词卡、" + customLines.length + " 句自定义口语（导出不包含 API Key）。";
    if (!customCards.length) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = "";
    customCards.forEach((card) => {
      const row = document.createElement("div");
      row.className = "custom-list-item";
      const thumb = card.img
        ? '<img src="' + esc(card.img) + '" alt="' + esc(card.zh) + '" />'
        : esc(card.e || "⭐");
      row.innerHTML =
        '<div class="custom-list-thumb">' + thumb + "</div>" +
        '<div class="custom-list-info"><div class="custom-list-title">' + esc(card.zh) + " · " + esc(card.en) + "</div>" +
        '<div class="custom-list-meta">' + esc(deckNameById(card.deck)) + (card.img ? " · 含实物图" : "") + "</div></div>" +
        '<div class="custom-list-btns">' +
        '<button type="button" class="mini-btn" data-act="edit">编辑</button>' +
        '<button type="button" class="mini-btn danger" data-act="del">删除</button>' +
        "</div>";
      row.querySelector('[data-act="edit"]').onclick = () => {
        $("settingsOverlay").hidden = true;
        openCardEditor(card);
      };
      row.querySelector('[data-act="del"]').onclick = () => {
        if (!confirm("确定删除词卡「" + card.zh + " / " + card.en + "」吗？")) return;
        deleteCustomCardById(card.id);
      };
      box.appendChild(row);
    });
  }

  function openSettings(focusAi) {
    $("setOrder").value = settings.order;
    $("setYue").checked = settings.yue;
    $("setRate").value = String(settings.rate);
    $("setOptions").value = String(settings.options);
    $("setLimit").value = String(settings.limit);
    renderVoiceInfo();
    renderAiSettingsFields();
    renderSettingsCustomList();
    $("settingsOverlay").hidden = false;
    if (focusAi) {
      setTimeout(() => {
        const sec = $("aiSettingsSection");
        if (sec && typeof sec.scrollIntoView === "function") sec.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }
  function closeSettings() {
    $("settingsOverlay").hidden = true;
    renderAiStatusBanner();
    if (currentTab === "parent") renderParent();
  }

  $("btnSettings").onclick = () => openSettings(false);
  $("setOrder").onchange = (e) => { settings.order = e.target.value; saveSettings(); };
  $("setYue").onchange = (e) => { settings.yue = e.target.checked; saveSettings(); };
  $("setRate").onchange = (e) => { settings.rate = Number(e.target.value); saveSettings(); };
  $("setOptions").onchange = (e) => { settings.options = Number(e.target.value); saveSettings(); };
  $("setLimit").onchange = (e) => { settings.limit = Number(e.target.value); saveSettings(); };
  $("btnTestVoice").onclick = () => speak(itemParts(DECKS[1].items[0]));
  $("btnCloseSettings").onclick = closeSettings;
  $("btnCloseSettingsTop").onclick = closeSettings;
  $("settingsOverlay").onclick = (e) => { if (e.target.id === "settingsOverlay") closeSettings(); };

  $("aiProvider").onchange = (e) => {
    const p = e.target.value;
    const preset = AI_PRESETS[p] || AI_PRESETS.custom;
    aiConfig.provider = p;
    if (p !== "custom") {
      aiConfig.model = preset.model;
      aiConfig.endpoint = preset.endpoint;
    } else {
      if (!aiConfig.endpoint || Object.values(AI_PRESETS).some((x) => x.endpoint && x.endpoint === aiConfig.endpoint)) {
        aiConfig.endpoint = "";
        aiConfig.model = "";
      }
    }
    saveAiConfig();
    renderAiSettingsFields();
    renderAiStatusBanner();
  };
  $("aiApiKey").addEventListener("input", (e) => { aiConfig.apiKey = e.target.value.trim(); saveAiConfig(); renderAiStatusBanner(); });
  $("aiModel").addEventListener("input", (e) => { aiConfig.model = e.target.value.trim(); saveAiConfig(); renderAiStatusBanner(); });
  $("aiEndpoint").addEventListener("input", (e) => { aiConfig.endpoint = e.target.value.trim(); saveAiConfig(); renderAiStatusBanner(); });
  $("btnToggleApiKey").onclick = () => {
    const inp = $("aiApiKey");
    const isPwd = inp.type === "password";
    inp.type = isPwd ? "text" : "password";
    $("btnToggleApiKey").textContent = isPwd ? "🙈" : "👁️";
  };
  $("btnClearAiKey").onclick = () => {
    aiConfig.apiKey = "";
    saveAiConfig();
    $("aiApiKey").value = "";
    renderAiStatusBanner();
    toast("已清空本机保存的 API Key");
  };

  $("btnSettingsAddCard").onclick = () => {
    $("settingsOverlay").hidden = true;
    openCardEditor(null);
  };
  $("btnExportWords").onclick = () => {
    const payload = {
      app: "bilingual-baby-wordbook",
      version: 1,
      exportedAt: new Date().toISOString(),
      customCards,
      customLines
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "宝宝双语词库_" + todayKey() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("词库 JSON 已导出（不含 API Key）");
  };
  $("btnImportWords").onclick = () => { $("importWordsInput").value = ""; $("importWordsInput").click(); };
  $("importWordsInput").onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const inCards = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.customCards) ? parsed.customCards : []);
      const inLines = !Array.isArray(parsed) && Array.isArray(parsed.customLines) ? parsed.customLines : [];
      if (!inCards.length && !inLines.length) {
        toast("文件中没有找到可导入的词卡或口语");
        return;
      }
      const existingCardKeys = new Set(customCards.map((c) => c.deck + "|" + c.zh + "|" + c.en));
      const existingCardIds = new Set(customCards.map((c) => c.id));
      let addedCards = 0;
      const newlyAddedCards = [];
      inCards.forEach((raw) => {
        if (!raw || !raw.zh || !raw.en) return;
        const deck = VALID_DECK_IDS.has(raw.deck) ? raw.deck : "daily";
        const key = deck + "|" + String(raw.zh).trim() + "|" + String(raw.en).trim();
        if (existingCardKeys.has(key) || (raw.id && existingCardIds.has(raw.id))) return;
        const card = {
          id: raw.id ? String(raw.id) : uid("cc"),
          deck,
          zh: String(raw.zh).trim(),
          en: String(raw.en).trim(),
          py: raw.py ? String(raw.py).trim() : "",
          e: raw.e ? String(raw.e).trim() : "⭐",
          sentenceEn: raw.sentenceEn ? String(raw.sentenceEn).trim() : "",
          sentenceZh: raw.sentenceZh ? String(raw.sentenceZh).trim() : "",
          custom: true,
          updatedAt: raw.updatedAt || Date.now()
        };
        if (raw.img && typeof raw.img === "string" && raw.img.startsWith("data:image/")) {
          card.img = raw.img;
        }
        customCards.unshift(card);
        newlyAddedCards.push(card);
        existingCardKeys.add(key);
        existingCardIds.add(card.id);
        addedCards += 1;
      });

      let strippedAny = false;
      if (addedCards > 0) {
        let saved = saveCustomCards();
        if (!saved.ok) {
          newlyAddedCards.forEach((c) => { if (c.img) { delete c.img; strippedAny = true; } });
          saved = saveCustomCards();
          if (!saved.ok) {
            customCards = customCards.filter((c) => !newlyAddedCards.includes(c));
            toast("导入失败：浏览器本地存储空间不足");
            return;
          }
        }
      }

      const existingLineKeys = new Set(customLines.map((l) => l.scene + "|" + l.en));
      let addedLines = 0;
      inLines.forEach((raw) => {
        if (!raw || !raw.en || !raw.zh) return;
        const scene = VALID_SCENE_IDS.has(raw.scene) ? raw.scene : "play";
        const key = scene + "|" + String(raw.en).trim();
        if (existingLineKeys.has(key)) return;
        customLines.unshift({
          id: raw.id ? String(raw.id) : uid("cl"),
          scene,
          en: String(raw.en).trim(),
          zh: String(raw.zh).trim(),
          custom: true
        });
        existingLineKeys.add(key);
        addedLines += 1;
      });
      if (addedLines > 0) saveCustomLines();

      renderCards();
      renderGameChips();
      renderParent();
      renderSettingsCustomList();
      toast("导入完成：新增 " + addedCards + " 张词卡、" + addedLines + " 句口语" + (strippedAny ? "（空间紧张，部分配图已转为 Emoji）" : ""));
    } catch (err) {
      toast("JSON 文件格式不正确，无法导入");
    }
  };

  // ---------- 启动 ----------
  renderCards();
  renderGameChips();
  renderAiStatusBanner();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") saveLogs(); });
})();
