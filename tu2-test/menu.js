'use strict';
const menu=document.getElementById('menu');
const buttons=[...document.querySelectorAll('[data-open]')];
const screens=new Map(buttons.map(b=>[b.dataset.open,document.getElementById(b.dataset.open)]));
let current=null;
function show(id){const next=screens.get(id);if(id!==null&&!next)return false;const prev=current;for(const [key,screen] of screens)screen.hidden=key!==id;menu.hidden=id!==null;current=id;window.dispatchEvent(new CustomEvent('game:screen',{detail:id}));if(next)next.querySelector('h2').focus();else if(prev)buttons.find(b=>b.dataset.open===prev)?.focus();return true;}
function open(id){if(!screens.has(id))return;history.pushState({screen:id},'','#'+id);show(id);}
function back(){history.replaceState(null,'',location.pathname+location.search);show(null);}
buttons.forEach(b=>b.addEventListener('click',()=>open(b.dataset.open)));
document.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',back));
window.addEventListener('popstate',()=>{const id=location.hash.slice(1);show(screens.has(id)?id:null);});
const initial=location.hash.slice(1);show(screens.has(initial)?initial:null);
