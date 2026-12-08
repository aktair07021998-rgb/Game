(function(){
'use strict';
const key='game.preferences.v1', defaults={theme:'dark',font:'normal'},scales={normal:1,large:1.15,extra:1.3};
function normalize(value){return {theme:['dark','light','system'].includes(value?.theme)?value.theme:defaults.theme,font:Object.prototype.hasOwnProperty.call(scales,value?.font)?value.font:defaults.font};}
let prefs={...defaults};try{prefs=normalize(JSON.parse(localStorage.getItem(key)));}catch(_){}
const theme=document.getElementById('theme'),font=document.getElementById('font'),status=document.getElementById('save-status'),root=document.documentElement;
const media=window.matchMedia('(prefers-color-scheme: dark)');
function apply(){const resolved=prefs.theme==='system'?(media.matches?'dark':'light'):prefs.theme;root.dataset.theme=resolved;root.style.setProperty('--scale',String(scales[prefs.font]));document.querySelector('meta[name="theme-color"]').content=resolved==='dark'?'#111a24':'#edf2f6';theme.value=prefs.theme;font.value=prefs.font;}
function save(){try{localStorage.setItem(key,JSON.stringify(prefs));status.textContent='Збережено на цьому пристрої.';}catch(_){status.textContent='Кеш недоступний. Зміни діють до перезавантаження.';}}
function change(){prefs=normalize({theme:theme.value,font:font.value});apply();save();}
theme.addEventListener('change',change);font.addEventListener('change',change);
document.getElementById('reset-settings').addEventListener('click',()=>{prefs={...defaults};apply();save();});
if(media.addEventListener)media.addEventListener('change',()=>{if(prefs.theme==='system')apply();});else if(media.addListener)media.addListener(()=>{if(prefs.theme==='system')apply();});
apply();
})();
