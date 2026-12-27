// The rules of the news in My Magic Slime, for dashboard.html and its test.
// lib/news/news.dart has the same ones for the app: change both together.
(function (root) {
  const places = { lab: "Lab", shake: "Shake", shelf: "Shelf（架子）", box: "Mystery box（盲盒）", fit: "Squish Fit（运动）", full: "完整版购买页", store: "本 App 的商店页" };
  const languages = { en: "English", es: "Español", pt: "Português", id: "Indonesia", tr: "Türkçe", ja: "日本語", ko: "한국어", fr: "Français", de: "Deutsch", "zh-Hans": "简体中文", "zh-Hant": "繁體中文" };
  const most = { title: 60, text: 1000, button: 24, bytes: 400 * 1024, pixels: 2400, file: 60 * 1024 };
  const length = (s) => [...s].length;

  /** Whether the app would open it; otherwise a link shows as plain words. */
  function opens(raw) {
    const t = (raw || "").trim();
    if (Object.hasOwn(places, t)) return true;
    let url;
    try { url = new URL(t); } catch (e) { return false; }
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password && !url.port;
  }

  function parse(text) {
    const parts = [];
    let at = 0;
    for (const m of text.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]*)\)/g)) {
      if (m.index > at) parts.push({ text: text.slice(at, m.index) });
      parts.push(m[1] !== undefined ? { text: m[1], bold: true } : { text: m[2], target: m[3] });
      at = m.index + m[0].length;
    }
    if (at < text.length) parts.push({ text: text.slice(at) });
    return parts;
  }

  /** 2 for a wide picture, 1 for a square one, null for one the app would not show. */
  function shape(w, h) {
    if (!w || !h || w > most.pixels || h > most.pixels) return null;
    const want = w / h > 1.5 ? 2 : 1;
    return Math.abs(w / h / want - 1) <= 0.05 ? want : null;
  }

  const said = (w) => !!w && ["title", "text", "button", "alt"].some((k) => (w[k] || "").trim());

  /** What stops publishing: the app would not show it as it is meant. */
  function problems(form) {
    const out = [];
    if (!(form.words.en && (form.words.en.text || "").trim())) out.push("英文正文要填：没有翻译的语言都显示英文。");
    for (const [code, w] of Object.entries(form.words)) {
      if (!said(w)) continue;
      const name = languages[code], text = (w.text || "").trim();
      if (!text && code !== "en") out.push(name + "：填了别的，正文是空的。");
      if (length(parse(text).map((p) => p.text).join("")) > most.text) out.push(name + "：正文超过 " + most.text + " 字。");
      if (length((w.title || "").trim()) > most.title) out.push(name + "：标题超过 " + most.title + " 字。");
      if (length((w.button || "").trim()) > most.button) out.push(name + "：按钮超过 " + most.button + " 字。");
      if (form.target && text && !(w.button || "").trim()) out.push(name + "：按钮文字没填。");
      for (const p of parse(text)) if (p.target !== undefined && !opens(p.target)) out.push(name + "：链接打不开：" + p.target);
    }
    if (form.target && !opens(form.target)) out.push("按钮的链接打不开：要 App 里的页面，或 https:// 开头的网址。");
    if (form.from && form.until && !(new Date(form.until) > new Date(form.from))) out.push("结束时间要晚于开始时间。");
    for (const n of [form.minBuild, form.maxBuild]) if (n && !(Number.isInteger(n) && n > 0)) out.push("build 号要是整数。");
    if (form.minBuild && form.maxBuild && form.minBuild > form.maxBuild) out.push("最低 build 号比最高的大。");
    if (new TextEncoder().encode(JSON.stringify(build({ ...form, from: "", until: "" }, ""), null, 2)).length > most.file) out.push("全部语言加起来太长，删短一点。");
    return out;
  }

  /** Worth a second look; it can still be published. */
  function warnings(form) {
    const all = Object.values(form.words).map((w) => [w.title, w.text, w.button].join(" ")).join(" ") + " " + (form.target || "");
    const out = [];
    const other = /maindraw|growgrid/i.test(all) || /(apps\.apple\.com|play\.google\.com)/i.test(all);
    if (other) out.push("像是在推广别的 App。Google 把这算作广告：先在 Play Console 把“包含广告”改成“是”，并改掉商店文字里的“无广告”，再发布。");
    if (/[$€£¥₩₹₺]\s?\d|\d\s?(€|元|円|원|USD)/.test(all)) out.push("写了价格：每个国家的价格不同，购买页会显示正确的。");
    if (form.target === "full" && !form.notFull) out.push("按钮打开购买页：已经买了完整版的人不会看到这条通知。");
    if (form.platforms !== "android" && /google play|android/i.test(all)) out.push("iPhone 用户会看到 Google Play 或 Android 字样，苹果不允许。可以改成只发安卓。");
    return out;
  }

  /** The file that the app reads. */
  function build(form, id) {
    const words = {};
    for (const [code, w] of Object.entries(form.words)) {
      if (!(w.text || "").trim()) continue;
      words[code] = {};
      for (const k of ["title", "text", "button", "alt"]) if ((w[k] || "").trim()) words[code][k] = w[k].trim();
    }
    const file = { version: 1, id };
    if (form.from) file.from = new Date(form.from).toISOString();
    if (form.until) file.until = new Date(form.until).toISOString();
    if (form.platforms === "ios") file.android = null;
    if (form.platforms === "android") file.ios = null;
    if (form.maxBuild) file.maxBuild = { ios: form.maxBuild, android: form.maxBuild };
    if (form.minBuild) file.minBuild = { ios: form.minBuild, android: form.minBuild };
    if (form.notFull) file.audience = "notFull";
    if (form.image) file.image = form.image;
    if (form.target) file.target = form.target;
    file.words = words;
    return file;
  }

  /** No news. Its time makes the app refuse an old copy of what was cleared. */
  const clear = (id) => ({ version: 1, id, words: null });

  const api = { places, languages, most, opens, parse, shape, problems, warnings, build, clear };
  if (typeof module !== "undefined") module.exports = api; else root.NewsRules = api;
})(this);
