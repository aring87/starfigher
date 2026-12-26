/* Pure timing and ray geometry for the optional weapon study. No saves, DOM,
 * targets, random numbers or damage callbacks are owned by this module. */
(function(root,factory){
  'use strict';const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterBeamWeapon=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const policy=Object.freeze({damagePerSecond:8,peakDamagePerSecond:24,ramp:1.6,sustain:2.4,cooldown:1.6,pulse:.1,range:560,halfWidth:3});
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function create(){
    let heat=0,locked=false,active=false,credit=0,contact=null,contactTime=0;
    const integral=time=>{const ramped=Math.min(time,policy.ramp);return policy.damagePerSecond*time+(policy.peakDamagePerSecond-policy.damagePerSecond)*(ramped*ramped/(2*policy.ramp)+Math.max(0,time-policy.ramp))};
    const view=()=>Object.freeze({heat,locked,active,intensity:clamp(contactTime/policy.ramp,0,1)});
    function stop(){active=false;credit=0;contact=null;contactTime=0}
    function reset(){stop();heat=0;locked=false}
    function advance(dt,{held=false,enabled=true,cooling=1,target=null}={}){
      if(!enabled||!Number.isFinite(dt)||dt<=0||dt>.1){stop();return{pulses:0,damage:0,seconds:0,started:false,overheated:false,...view()}}
      const before=active,rate=Number.isFinite(cooling)?clamp(cooling,.5,2):1;
      if(target!==contact){credit=0;contact=target;contactTime=0}
      if(!held){stop();heat=Math.max(0,heat-dt*rate/policy.cooldown);if(heat<=1e-9){heat=0;locked=false}return{pulses:0,damage:0,seconds:0,started:false,overheated:false,...view()}}
      let remaining=dt,pulses=0,damage=0,seconds=0,overheated=false;
      while(remaining>1e-10){
        if(locked){
          active=false;credit=0;contactTime=0;const part=Math.min(remaining,heat*policy.cooldown/rate);
          heat=Math.max(0,heat-part*rate/policy.cooldown);remaining-=part;
          if(heat<=1e-9){heat=0;locked=false}else break;
        }else{
          const part=Math.min(remaining,(1-heat)*policy.sustain);
          active=true;seconds+=part;heat=clamp(heat+part/policy.sustain,0,1);remaining-=part;
          if(target!==null){contactTime+=part;credit+=part;const count=Math.floor((credit+1e-9)/policy.pulse);pulses+=count;credit=Math.max(0,credit-count*policy.pulse);const end=contactTime-credit;damage+=integral(end)-integral(Math.max(0,end-count*policy.pulse))}else{credit=0;contactTime=0}
          if(heat>=1-1e-9){heat=1;locked=true;active=false;credit=0;contactTime=0;overheated=true}
        }
      }
      return{pulses,damage,seconds,started:!before&&seconds>0,overheated,...view()}
    }
    return Object.freeze({advance,view,stop,reset});
  }
  // Entry into an expanded circle, measured along the positive horizontal ray.
  // A first surface containing the muzzle blocks at distance zero.
  function circleEntry(ray,circle){
    if(!ray||!circle||![ray.x,ray.y,ray.range,circle.x,circle.y,circle.r].every(Number.isFinite)||ray.range<0||circle.r<0)return null;
    const radius=circle.r+Math.max(0,Number.isFinite(ray.width)?ray.width:0),dy=ray.y-circle.y;
    if(Math.abs(dy)>radius)return null;
    const span=Math.sqrt(Math.max(0,radius*radius-dy*dy)),far=circle.x+span,near=circle.x-span;
    if(far<ray.x||near>ray.x+ray.range)return null;
    return Math.max(0,near-ray.x);
  }
  return Object.freeze({policy,create,circleEntry});
});
