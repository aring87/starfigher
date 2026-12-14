"""Build a private native-core feedback candidate; never edit production or art.

The cached palette and its source-pixel selection are deliberately unchanged.
Health, precision pressure and impact only select bounded blends of those same
three layers. The block between MATERIAL_START and MATERIAL_END is the complete
replacement contract for integration into a later game.js.
"""
from pathlib import Path
import hashlib
import gzip
import json

root = Path(__file__).resolve().parent.parent
baseline = root / "tools/fixtures/core-feedback-v177-game.js.gz"
expected = "171a676cc0f85e284b44bcbe4dcd062bef7bd6e5b150fcb22e9d73793a75f2a5"
(root / "artifacts").mkdir(exist_ok=True)
data = gzip.decompress(baseline.read_bytes())
assert hashlib.sha256(data).hexdigest() == expected, "The frozen baseline changed"
source = data.decode("utf-8")
start_marker = "  const materialEmissionBuffer=document.createElement('canvas')"
end_marker = "  const boundedMaterialSamples=new WeakMap();"
start, end = source.index(start_marker), source.index(end_marker)

MATERIAL_START = r'''  const materialEmissionBuffer=document.createElement('canvas'),materialEmissionContext=materialEmissionBuffer.getContext('2d');materialEmissionBuffer.width=materialEmissionBuffer.height=96;
  // A core's persistent injury is independent of its opening window. These
  // channels reuse the native selected texels; no new geometry or palette is
  // introduced, and the destination alpha still owns the final silhouette.
  function nativeCoreMaterialState(options={}){
    const unit=(value,fallback=0)=>Number.isFinite(value)?clamp(value,0,1):fallback;
    const destroyed=!!options.destroyed,sealed=!!options.sealed&&!destroyed,health=unit(options.health,1),energy=destroyed?0:unit(options.energy),hit=destroyed?0:unit(options.hit),pressure=destroyed?0:unit(options.pressure),damage=destroyed?1:clamp((.82-health)/.64,0,1);
    return{destroyed,sealed,health,energy,hit,pressure,damage,
      sealedAlpha:destroyed?1:sealed?.88:Math.max(.12,1-energy*.88),
      sealedBrightness:destroyed?1:1-damage*.42,
      hotAlpha:destroyed?0:sealed?Math.max(hit*.32,damage*.15,pressure*.22):Math.max(energy,hit*.7),
      hotBrightness:sealed?.68+hit*.28+pressure*.04:1-damage*.1,
      emissionAlpha:!destroyed&&!sealed&&options.highlight?.18+energy*.22:0};
  }
  function drawAnatomicalSocketSample(asset,sourceRect,targetRect,options){
    if(!asset?.ready)return;
    const target=options.context||ctx,palette=nativeMaterialPalette(asset,sourceRect,options),material=nativeCoreMaterialState(options),{destroyed,sealed}=material;
    const c=materialSocketContext,N=96,base=options.filter&&options.filter!=='none'?options.filter+' ':'',filtered=extra=>(base+extra).trim()||'none';
    c.save();c.clearRect(0,0,N,N);c.shadowBlur=0;c.globalCompositeOperation='source-over';
    c.filter=filtered(material.damage>0&&!destroyed?`brightness(${material.sealedBrightness.toFixed(3)}) saturate(.72)`:'');
    c.globalAlpha=material.sealedAlpha;c.drawImage(palette.sealed,0,0,N,N);
    if(material.hotAlpha>0){
      c.filter=filtered(sealed?`brightness(${material.hotBrightness.toFixed(3)}) saturate(1.18) hue-rotate(-18deg)`:material.damage>0?`brightness(${material.hotBrightness.toFixed(3)}) contrast(1.1)`:'');
      c.globalAlpha=material.hotAlpha;c.drawImage(palette.hot,0,0,N,N);
    }
    if(material.emissionAlpha>0){
      c.filter=base||'none';c.globalCompositeOperation='screen';c.globalAlpha=material.emissionAlpha;c.drawImage(palette.emission,0,0,N,N)
    }
    // Retain the finished native scorch treatment for destroyed internal
    // housings. Detached exterior parts are still removed by their own atlas.
    if(destroyed){const scorch=c.createRadialGradient(N/2,N/2,N*.2,N/2,N/2,N/2);scorch.addColorStop(0,'#fff');scorch.addColorStop(.55,'#fff');scorch.addColorStop(1,'#ffffff00');c.globalCompositeOperation='destination-in';c.globalAlpha=1;c.fillStyle=scorch;c.fillRect(0,0,N,N)}
    c.restore();target.save();target.globalCompositeOperation='source-atop';target.imageSmoothingEnabled=true;target.imageSmoothingQuality='high';target.shadowBlur=0;
    if(destroyed)target.filter='brightness(.2)';
    target.drawImage(materialSocketBuffer,targetRect.x-targetRect.w/2,targetRect.y-targetRect.h/2,targetRect.w,targetRect.h);
    target.restore()
  }
'''
MATERIAL_END = ""
candidate = source[:start] + MATERIAL_START + source[end:]
output = root / "artifacts/core-feedback-v178-candidate-game.js"
output.write_text(candidate, encoding="utf-8", newline="")
metadata = {
    "baseline": str(baseline.relative_to(root)), "baselineSha256": expected,
    "candidate": str(output.relative_to(root)),
    "candidateSha256": hashlib.sha256(output.read_bytes()).hexdigest(),
    "replacementStart": start_marker, "replacementEnd": end_marker,
    "scope": "Native non-Bloodstar material blend only. Palette pixels, geometry, caches, Bloodstar art, collisions, HP and attacks are unchanged.",
}
(root / "artifacts/core-feedback-v178-candidate.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
print(json.dumps(metadata, indent=2))
