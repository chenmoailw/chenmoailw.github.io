/* 1.44 · 版本显示补丁：我的菜单版本串统一 V 1.44；旧 1.43 补丁先写 1.43 这里立即覆盖 */
(function(){
  try{
    var RE = /V\s*1\.(33|36|37|38|39|40|41|42|43)/;
    var fixVer = function(){
      document.querySelectorAll('.profile-menu-value').forEach(function(el){
        if (RE.test(el.textContent)) el.textContent = el.textContent.replace(RE, 'V 1.44');
        else if (/^V\s*1\.44$/.test(el.textContent.trim()) === false && /V\s*1\.43/.test(el.textContent)) el.textContent = el.textContent.replace(/V\s*1\.43/g, 'V 1.44');
      });
    };
    fixVer();
    if (window.MutationObserver) {
      new MutationObserver(fixVer).observe(document.documentElement, {childList:true, subtree:true, characterData:true});
    }
  }catch(e){}
})();
