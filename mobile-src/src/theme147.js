/* ==========================================================================
   1.47 · 版本号补丁：把界面里露出的旧版本串（V 1.33–1.46）统一为 V 1.47
   （theme143/144/145.js 先写入 1.43/1.44/1.46，本文件在其后运行并持续兜底）
   ========================================================================== */
(function () {
  function fixText(v) {
    if (!v) return v;
    if (/V\s*1\.47/.test(v)) return v.replace(/V\s*1\.4[0-6]\s*·\s*V\s*1\.47/g, 'V 1.47');
    return v.replace(/V\s*1\.(3[3-9]|4[0-6])/g, 'V 1.47');
  }
  function patchNode(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var s = node.nodeValue || '';
      var t = fixText(s);
      if (t !== s) node.nodeValue = t;
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.children && node.children.length) {
      var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null);
      var n;
      while ((n = walker.nextNode())) {
        var v = n.nodeValue || '';
        var t2 = fixText(v);
        if (t2 !== v) n.nodeValue = t2;
      }
    } else if (node.textContent) {
      var t3 = fixText(node.textContent);
      if (t3 !== node.textContent) node.textContent = t3;
    }
  }
  function scan() {
    var list = document.querySelectorAll('.profile-menu-value, .eyebrow, [data-version], .about-version, .version-pill, .brand-sub, .foot-brand');
    for (var i = 0; i < list.length; i++) patchNode(list[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
  try {
    var mo = new MutationObserver(function () { scan(); });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  } catch (e) {}
  window.setTimeout(scan, 600);
  window.setTimeout(scan, 1800);
  window.setTimeout(scan, 3200);
})();
