/* Đa ngôn ngữ. Tiếng Việt là bản gốc viết ngay trong mã; mỗi file js/lang/<mã>.js là bảng {câu gốc: bản dịch},
   chỉ tải khi cần. Thiếu câu nào thì hiện câu gốc (test/i18n.test.js bảo đảm không thiếu). */
(function (R) {
  'use strict';
  R.LANGS = { vi: 'Tiếng Việt', en: 'English', zh: '简体中文', hi: 'हिन्दी', es: 'Español', pt: 'Português', fr: 'Français', pl: 'Polski', ja: '日本語', id: 'Bahasa Indonesia' };
  R.DICT = R.DICT || {};
  let lang = 'vi', dict = {};
  R.lang = () => lang;
  R.useLang = (l) => { lang = l; dict = R.DICT[l] || {}; };
  const plural = (n, forms) => { const c = new Intl.PluralRules(lang).select(n); return c === 'one' ? forms[0] : c === 'few' && forms.length > 2 ? forms[1] : forms[forms.length - 1]; };
  /** Dịch một câu gốc. {n} là giá trị; {n#một|vài|nhiều} chọn dạng số nhiều theo n (hai dạng: một|còn lại). */
  R.tr = (s, v) => {
    const out = dict[s] || s;
    return v ? out.replace(/\{(\w+)(?:#([^}]*))?\}/g, (_, k, f) => (f ? plural(v[k], f.split('|')) : v[k])) : out;
  };
  /** Tên cụm tay, kể cả hai cụm ghép bằng " + ". */
  R.trName = (s) => s.split(' + ').map((x) => R.tr(x)).join(' + ');
  R.pickLang = (saved, prefs) => {
    if (R.LANGS[saved]) return saved;
    for (const p of prefs || []) { const k = String(p).toLowerCase().split('-')[0]; if (R.LANGS[k]) return k; }
    return 'en';
  };
  /** Tải bảng dịch rồi chuyển ngôn ngữ. Trả về mã đang dùng (tiếng Việt nếu tải lỗi). */
  R.loadLang = (l) => new Promise((ok) => {
    const use = (x) => { R.useLang(x); ok(x); };
    if (l === 'vi' || R.DICT[l]) return use(l);
    const s = document.createElement('script');
    s.src = `js/lang/${l}.js`; s.onload = () => use(R.DICT[l] ? l : 'vi'); s.onerror = () => { s.remove(); use('vi'); };
    document.head.append(s);
  });
})((globalThis.Rubik = globalThis.Rubik || {}));
