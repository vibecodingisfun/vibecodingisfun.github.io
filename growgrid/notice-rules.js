// Rules for GrowGrid's Home notice, shared by the dashboard and its tests.
// They mirror lib/notice/home_notice.dart: change both together.
// The file is served from https://vibecodingisfun.github.io/growgrid/.

(function (root) {
  const appStoreUrl = "https://apps.apple.com/app/id6841190574";
  const linkHosts = ["vibecodingisfun.github.io", "apps.apple.com"];
  const imageHost = "vibecodingisfun.github.io";
  const imagePath = "/growgrid/notice/";
  const maxTextLength = 280;
  const maxLabelLength = 24;
  const maxImageBytes = 400 * 1024;
  const maxImagePixels = 2400;
  const accents = { paper: "纸色（普通公告）", persimmon: "柿子色（活动）" };
  // In-app places a link or the button can open.
  const places = { pro: "付费页", tidy: "整理相册", store: "App Store" };

  function checkedHttps(raw) {
    if (!/^https:\/\//i.test(raw)) return null;
    let url;
    try { url = new URL(raw); } catch (e) { return null; }
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    return url;
  }

  /** Where a link goes, or null when the app would show it as plain text. */
  function resolveLink(raw) {
    const target = (raw || "").trim();
    if (places[target]) return target === "store" ? appStoreUrl : target;
    const url = checkedHttps(target);
    return url && linkHosts.includes(url.hostname) ? url.href : null;
  }

  function allowedImageUrl(raw) {
    const url = checkedHttps(raw || "");
    if (!url || url.hostname !== imageHost) return false;
    return url.pathname.startsWith(imagePath) && !url.pathname.split("/").includes("..");
  }

  /** Same marks as the app: **bold** and [label](link), nothing else. */
  function parse(text) {
    const spans = [];
    const mark = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]*)\)/g;
    let at = 0;
    let m;
    while ((m = mark.exec(text)) !== null) {
      if (m.index > at) spans.push({ text: text.slice(at, m.index), bold: false, link: null });
      if (m[1] !== undefined) spans.push({ text: m[1], bold: true, link: null });
      else spans.push({ text: m[2], bold: false, link: m[3] });
      at = m.index + m[0].length;
    }
    if (at < text.length) spans.push({ text: text.slice(at), bold: false, link: null });
    return spans;
  }

  /** Length as the app counts it (UTF-16 units of the text without marks). */
  function plainLength(text) {
    return parse(text).reduce((sum, s) => sum + s.text.length, 0);
  }

  function shape(width, height) {
    if (!height || width > maxImagePixels || height > maxImagePixels) return null;
    const ratio = width / height;
    if (ratio >= 1.9 && ratio <= 2.1) return "wide";
    if (ratio >= 0.95 && ratio <= 1.05) return "square";
    return null;
  }

  function textProblems(text, name) {
    const list = [];
    if (plainLength(text) > maxTextLength) list.push(name + "超过 " + maxTextLength + " 个字（不算 ** 和链接符号）。");
    for (const s of parse(text)) {
      if (s.link !== null && !resolveLink(s.link)) {
        list.push(name + "里的链接不允许：" + s.link + "（只能用 pro、tidy、store、本站或 App Store）。");
      }
    }
    return list;
  }

  /**
   * Problems that block publishing. `form` is { notice, noticeZh, accent,
   * image: {url, alt} | null, button: {label, labelZh, link} | null }.
   */
  function problems(form) {
    const en = (form.notice || "").trim();
    const zh = (form.noticeZh || "").trim();
    if (!en && !zh) return [];
    // English is the fallback for everyone; the app shows nothing without it.
    const list = en ? [] : ["要写英文。中文可以不写，不写时中文用户看英文。"];
    list.push(...textProblems(en, "英文"), ...textProblems(zh, "中文"));
    if (form.image) {
      if (!allowedImageUrl(form.image.url)) list.push("图片地址不对。");
      if (!(form.image.alt || "").trim()) list.push("图片要写一句说明（给读屏用）。");
    }
    if (form.button) {
      const label = (form.button.label || "").trim();
      const labelZh = (form.button.labelZh || "").trim();
      if (!label) list.push("按钮要有英文文字。");
      if (label.length > maxLabelLength || labelZh.length > maxLabelLength) {
        list.push("按钮文字超过 " + maxLabelLength + " 个字。");
      }
      if (!resolveLink(form.button.link)) list.push("按钮链接不允许：" + form.button.link);
    }
    return list;
  }

  /**
   * The whole file. `id` is the publish time. A clear keeps a card with its
   * time, so the app can refuse a stale copy of the notice it replaces.
   * `current` is the live file: whatever it holds besides the notice, such as
   * the `referral` switch for invites, is kept in both cases.
   */
  function buildFile(form, id, current) {
    const { notice: _n, noticeZh: _z, card: _c, ...others } = current || {};
    return { ...noticePart(form, id), ...others };
  }

  /** The live file from GitHub's base64 answer. Throws when it is not a JSON object. */
  function readContent(base64) {
    const bytes = Uint8Array.from(atob((base64 || "").replace(/\s/g, "")), (c) => c.charCodeAt(0));
    const file = JSON.parse(new TextDecoder().decode(bytes));
    if (!file || typeof file !== "object" || Array.isArray(file)) throw new Error("not an object");
    return file;
  }

  function noticePart(form, id) {
    const en = (form.notice || "").trim();
    const zh = (form.noticeZh || "").trim();
    if (!en) return { notice: null, noticeZh: null, card: { version: 1, id } };
    const card = { version: 1, id, accent: form.accent === "persimmon" ? "persimmon" : "paper" };
    if (form.image) card.image = { url: form.image.url, alt: form.image.alt.trim() };
    if (form.button) {
      card.button = { label: form.button.label.trim(), link: form.button.link.trim() };
      const labelZh = (form.button.labelZh || "").trim();
      if (labelZh) card.button.labelZh = labelZh;
    }
    return { notice: en, noticeZh: zh || null, card };
  }

  /** ISO time without milliseconds, e.g. 2026-12-02T20:00:00Z. */
  function newId(date) {
    return (date || new Date()).toISOString().replace(/\.\d{3}Z$/, "Z");
  }

  const api = {
    appStoreUrl, accents, places, maxTextLength, maxLabelLength, maxImageBytes, maxImagePixels,
    resolveLink, allowedImageUrl, parse, plainLength, shape, problems, buildFile, readContent, newId
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GrowGridNoticeRules = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
