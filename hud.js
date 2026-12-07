(function(){
'use strict';
const labels={"state":"Держава","economy":"Економіка","science":"Наука","army":"Армія","diplomacy":"Дипломатія"};
const buttons=[...document.querySelectorAll('[data-hud]')],panel=document.getElementById('hud-panel'),title=document.getElementById('hud-panel-title');
let current=null;
function select(key){current=Object.prototype.hasOwnProperty.call(labels,key)?key:null;panel.hidden=current===null;title.textContent=current?labels[current]:'';buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hud===current)));}
buttons.forEach(b=>b.addEventListener('click',()=>select(current===b.dataset.hud?null:b.dataset.hud)));
document.getElementById('hud-close').addEventListener('click',()=>{const prev=current;select(null);buttons.find(b=>b.dataset.hud===prev)?.focus();});
document.querySelector('#new [data-back]').addEventListener('click',()=>select(null));
window.addEventListener('popstate',()=>{if(location.hash!=='#new')select(null);});
select(null);
})();