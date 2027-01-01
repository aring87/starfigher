(() => {
  'use strict';
  // Keep the test pilot separate from the existing GitHub Pages game.
  const prefix='starfighter-v300-art-test::', p=Storage.prototype;
  const get=p.getItem, set=p.setItem, remove=p.removeItem, key=p.key;
  const length=Object.getOwnPropertyDescriptor(p,'length');
  const keys=s=>Array.from({length:length.get.call(s)},(_,i)=>key.call(s,i)).filter(k=>k&&k.startsWith(prefix));
  p.getItem=function(k){return get.call(this,prefix+String(k))};
  p.setItem=function(k,v){return set.call(this,prefix+String(k),v)};
  p.removeItem=function(k){return remove.call(this,prefix+String(k))};
  p.key=function(i){const k=keys(this)[Number(i)];return k?k.slice(prefix.length):null};
  p.clear=function(){for(const k of keys(this))remove.call(this,k)};
  Object.defineProperty(p,'length',{...length,get(){return keys(this).length}});
  // Reuse the existing, identical soundtrack files already on the user's site.
  const media=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');
  Object.defineProperty(HTMLMediaElement.prototype,'src',{...media,set(source){
    return media.set.call(this,typeof source==='string'&&source.startsWith('music/')?'../'+source:source);
  }});
  addEventListener('DOMContentLoaded',()=>{
    const version=document.getElementById('release-number');
    if(version){new MutationObserver(()=>{if(version.textContent==='v300')version.textContent='v300 · ART TEST'}).observe(version,{childList:true,characterData:true,subtree:true});
      if(version.textContent==='v300')version.textContent='v300 · ART TEST';
    }
  });
})();
