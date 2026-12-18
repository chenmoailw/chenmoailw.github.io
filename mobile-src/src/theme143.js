/* ==========================================================================
   1.43 · 圆章波普 · 移动端行为补丁（仅在 mobile.js 之后追加，不改原有逻辑）
   1) 主题弹窗说明文案：结构色固定明黄，主题只改内容强调色
   2) 主题弹窗标题 / 我的菜单副标题同步改写
   3) 「我的 → 版本信息」行尾统一显示 V 1.43（mobile.js 原文案是 V 1.39）
   ========================================================================== */

/* 1.43 · 圆章波普：主题说明与实际一致（结构色固定，主题只改内容强调） */
(function(){
  try{
    var ps = document.querySelectorAll('.theme-head p');
    for (var i=0;i<ps.length;i++){
      if (ps[i].textContent && ps[i].textContent.indexOf('导航选中块') >= 0){
        ps[i].textContent = '挖空下划线、会员卡与细节强调会跟着主题换色；黄底墨线的版式保持不变。';
      }
    }
  }catch(e){}
})();

/* 1.43 · 圆章波普：把「整页跟着变」的说法改成只换强调色 */
(function(){
  try{
    var h=document.getElementById('themeTitle');
    if(h && h.textContent.indexOf('整页')>=0) h.textContent='换一个强调色';
    var fix=function(){
      var box=document.getElementById('view-profile'); if(!box) return;
      box.querySelectorAll('small').forEach(function(el){
        if(el.textContent.indexOf('导航')>=0 && el.textContent.indexOf('柱子')>=0){
          el.textContent='挖空、会员卡与细节强调';
        }
      });
    };
    fix();
    var v=document.getElementById('view-profile');
    if(v && window.MutationObserver){ new MutationObserver(fix).observe(v,{childList:true,subtree:true}); }
  }catch(e){}
})();

/* 1.43 · 版本显示：我的菜单里的版本串（含旧代码写入的 V 1.39）统一改成 V 1.43 */
(function(){
  try{
    var RE = /V\s*1\.(33|36|37|38|39|40|41|42)/;
    var fixVer = function(){
      document.querySelectorAll('.profile-menu-value').forEach(function(el){
        if (RE.test(el.textContent)) el.textContent = el.textContent.replace(RE, 'V 1.43');
      });
    };
    fixVer();
    if (window.MutationObserver) {
      new MutationObserver(fixVer).observe(document.documentElement, {childList:true, subtree:true, characterData:true});
    }
  }catch(e){}
})();
