/* 1.46 版本号补丁：把「我的」及设置页露出的旧版本号统一为 1.46 */
(function () {
  function patchVersionNode(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var s = node.nodeValue || '';
      if (/V\s*1\.(3[3-9]|4[0-5])/.test(s)) node.nodeValue = s.replace(/V\s*1\.(3[3-9]|4[0-5])/g, 'V 1.46');
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.children && node.children.length) {
      var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null);
      var n;
      while ((n = walker.nextNode())) {
        var v = n.nodeValue || '';
        if (/V\s*1\.(3[3-9]|4[0-5])/.test(v)) n.nodeValue = v.replace(/V\s*1\.(3[3-9]|4[0-5])/g, 'V 1.46');
      }
    } else if (node.textContent && /V\s*1\.(3[3-9]|4[0-5])/.test(node.textContent)) {
      node.textContent = node.textContent.replace(/V\s*1\.(3[3-9]|4[0-5])/g, 'V 1.46');
    }
  }
  function scan() {
    var list = document.querySelectorAll('.profile-menu-value, .eyebrow, [data-version], .about-version');
    for (var i = 0; i < list.length; i++) patchVersionNode(list[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
  try {
    var mo = new MutationObserver(function () { scan(); });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  } catch (e) {}
  window.setTimeout(scan, 600);
  window.setTimeout(scan, 1800);
})();