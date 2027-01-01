/* Precision breach: native forward emitters can open independently.
 * The game selects eligible encounters and physical targets. Transient state
 * lives in WeakMaps: no core, fighter, save or art is
 * modified. Ordinary exposure and all damage remain owned by the game.
 */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterCoreExposure=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const policy=Object.freeze({threshold:4,hitGate:.12,telegraph:.32,exposure:1.8,cooldown:.75,decayDelay:1.2,decayPerSecond:1.5});
  const EPSILON=1e-9;
  const clamp=value=>Math.max(0,Math.min(1,value));
  const empty=Object.freeze({stress:0,telegraph:0,open:false,remaining:0,state:'sealed'});
  const destroyed=Object.freeze({...empty,state:'destroyed'});
  const ignored=(reason,stress=0)=>Object.freeze({accepted:false,primed:false,stress,reason});
  const noUpdate=Object.freeze({updated:false,opened:0,closed:0});
  const isObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
  function create(options={}){
    const encounters=new WeakMap();
    const enabled=typeof options.enabled==='function'?options.enabled:()=>false;
    function eligible(enemy){
      if(!isObject(enemy))return false;
      const supported=options.roster===true
        ?enemy.kind==='mini'&&Number.isInteger(enemy.type)&&enemy.type>=0&&enemy.type<10||enemy.kind==='boss'&&(enemy.epic?Number.isInteger(enemy.epicId)&&enemy.epicId>=0&&enemy.epicId<2&&[1,2,3,4].includes(enemy.phase):Number.isInteger(enemy.type)&&enemy.type>=0&&enemy.type<10&&[1,2].includes(enemy.phase))
        :enemy.kind==='boss'&&enemy.type===4&&!enemy.epic&&[1,2].includes(enemy.phase);
      if(!supported)return false;
      try{return enabled(enemy)===true}catch{return false}
    }
    const protectedEnemy=enemy=>enemy.intro>0||enemy.phaseTransition>0||!!enemy.hidden||!!enemy.ritual;
    const living=node=>isObject(node)&&!node.destroyed&&Number.isFinite(node.hp)&&node.hp>0;
    function encounter(enemy){
      let value=encounters.get(enemy);
      if(!value||value.phase!==enemy.phase){value={phase:enemy.phase,clock:0,nodes:new WeakMap(),active:null};encounters.set(enemy,value)}
      return value;
    }
    function freshNode(){return{stress:0,lastHit:-Infinity,nextHit:0,gatePips:0,state:'sealed',until:0,projectiles:new WeakSet()}}
    function clearNode(value){value.stress=0;value.lastHit=-Infinity;value.nextHit=0;value.gatePips=0;value.state='sealed';value.until=0;}
    function describe(value,clock){
      if(!value)return empty;
      return Object.freeze({stress:clamp(value.stress/policy.threshold),
        telegraph:value.state==='opening'?clamp(1-(value.until-clock)/policy.telegraph):0,
        open:value.state==='exposed',remaining:value.state==='exposed'?Math.max(0,value.until-clock):0,
        state:value.state==='sealed'&&value.stress>EPSILON?'pressured':value.state});
    }
    function view(enemy,node){
      // Views never initialize, advance, reset or otherwise mutate model state.
      if(isObject(node)&&(node.destroyed||Number.isFinite(node.hp)&&node.hp<=0))return destroyed;
      if(!eligible(enemy)||!living(node)||protectedEnemy(enemy))return empty;
      const value=encounters.get(enemy);
      if(!value||value.phase!==enemy.phase)return empty;
      return describe(value.nodes.get(node),value.clock);
    }
    function update(enemy,nodes,dt){
      if(!eligible(enemy)||!Array.isArray(nodes)||!Number.isFinite(dt)||dt<=0)return noUpdate;
      const value=encounter(enemy),before=value.clock,after=before+dt;
      if(!Number.isFinite(after))return noUpdate;
      value.clock=after;let opened=0,closed=0;
      for(const node of nodes){
        if(!isObject(node))continue;
        const current=value.nodes.get(node);if(!current)continue;
        if(!living(node)||protectedEnemy(enemy)){clearNode(current);continue}
        // A large legitimate step can traverse tell, exposure and recovery. Each
        // endpoint remains based on its original deadline, never render cadence.
        while(current.state!=='sealed'&&after+EPSILON>=current.until){
          if(current.state==='opening'){current.state='exposed';current.until+=policy.exposure;opened++;}
          else if(current.state==='exposed'){current.state='cooldown';current.until+=policy.cooldown;current.stress=0;closed++;}
          else{current.state='sealed';current.until=0;current.stress=0;break}
        }
        if(current.state==='sealed'&&current.stress>0){
          const elapsed=Math.max(0,after-Math.max(before,current.lastHit+policy.decayDelay));
          current.stress=Math.max(0,current.stress-policy.decayPerSecond*elapsed);
          if(current.stress<EPSILON)current.stress=0;
        }
      }
      // Global openings deliberately do not cancel an already primed local
      // window: precision can extend one core beyond the normal shared window.
      return Object.freeze({updated:true,opened,closed});
    }
    function registerHit(enemy,node,shot){
      if(!eligible(enemy))return ignored('disabled');
      if(!living(node))return ignored('destroyed');
      if(protectedEnemy(enemy))return ignored('protected');
      if(enemy.weakOpen)return ignored('already-open',view(enemy,node).stress);
      if(!isObject(shot)||shot.bit||shot.delta||shot.contact||shot.forceContact||shot.source==='delta'||shot.source==='force-contact')return ignored('not-precision-projectile');
      const value=encounter(enemy);let current=value.nodes.get(node);
      if(!current){current=freshNode();value.nodes.set(node,current)}
      if(options.singleWindow===true&&value.active&&value.active!==current&&value.active.state!=='sealed')return ignored('other-core-window',clamp(current.stress/policy.threshold));
      if(current.projectiles.has(shot))return ignored('same-projectile',clamp(current.stress/policy.threshold));
      if(current.state!=='sealed')return ignored(current.state,clamp(current.stress/policy.threshold));
      // Pips depend on the authored shot type and held charge, never rolled
      // damage, criticals, penetration count or number of simultaneous pellets.
      const charge=Number.isFinite(shot.charge)?clamp(shot.charge):0;
      const pips=shot.pod||shot.missile?1:charge>=.9?4:charge>=.6?3:charge>=.24?2:1;
      const sameGate=value.clock+EPSILON<current.nextHit;
      // One gate contributes its strongest projectile, not the sum of pellets.
      // A weak Force shot arriving just before a charged fighter shot therefore
      // cannot steal that fighter shot's precision reward or extend the gate.
      const addition=sameGate?Math.max(0,pips-current.gatePips):pips;
      current.projectiles.add(shot);
      if(addition<=0)return ignored('hit-gate',clamp(current.stress/policy.threshold));
      if(!sameGate){current.nextHit=value.clock+policy.hitGate;current.gatePips=pips;}
      else current.gatePips=pips;
      current.lastHit=value.clock;current.stress=Math.min(policy.threshold,current.stress+addition);
      const primed=current.stress+EPSILON>=policy.threshold;
      if(primed){current.stress=policy.threshold;current.state='opening';current.until=value.clock+policy.telegraph;value.active=current;}
      return Object.freeze({accepted:true,primed,stress:clamp(current.stress/policy.threshold),reason:primed?'primed':'pressured'});
    }
    return Object.freeze({update,registerHit,view,isExposed:(enemy,node)=>view(enemy,node).open,reset(enemy){if(isObject(enemy))encounters.delete(enemy)}});
  }
  return Object.freeze({policy,create});
});
