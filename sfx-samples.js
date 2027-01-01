/* Local recordings. The game owns AudioContext, routing, mute and cooldowns. */
(function(root,factory){
  'use strict';
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.StarfighterSfxSamples=api;
})(typeof window==='object'?window:null,function(browser){
  'use strict';
  const manifest=Object.freeze({
    'hull-hit':'assets/audio/sfx/player-hull-damage-005.mp3',
    'shield-hit':'assets/audio/sfx/player-shield-hit-002.mp3',
    'force-block':'assets/audio/sfx/force-block-004.mp3',
    'pod-detach':'assets/audio/sfx/pod-detach-deadbolt.wav',
    'pod-recall':'assets/audio/sfx/pod-recall-deadbolt.wav',
    'pod-attach':'assets/audio/sfx/pod-attach-deadbolt.wav',
    'armor-hit':'assets/audio/sfx/armor-hit-heavy-slate.wav',
    'core-open':'assets/audio/sfx/core-open-rotary-gate.wav',
    'core-hit':'assets/audio/sfx/core-hit-clear-quartz.wav',
    'core-break':'assets/audio/sfx/core-break.wav',
    'delta-activation':'assets/audio/sfx/delta-activation-depth-charge.wav',
    'pickup-confirm':'assets/audio/sfx/pickup-confirm.wav',
    'combat-powerup':'assets/audio/sfx/combat-powerup-bit-rush.wav',
    'recovery-upgrade':'assets/audio/sfx/recovery-and-upgrades-level-up.wav',
    'skill-unlock':'assets/audio/sfx/skill-or-perk-learned-star-skill.wav',
    'menu-button':'assets/audio/sfx/menu-button.wav',
    'game-over':'assets/audio/sfx/game-over-continue.wav',
    'primary-cannon':'assets/audio/sfx/primary-cannon-flux-pulse.wav',
    'enemy-shot':'assets/audio/sfx/enemy-shot-static-sting.wav',
    'enemy-shot-heavy':'assets/audio/sfx/enemy-shot-heavy-leviathan.wav',
    'field-impact':'assets/audio/sfx/field-impact-carapace-crack.wav',
    'enemy-break':'assets/audio/sfx/enemy-break-shell-burst.wav',
    'cannon-charging':'assets/audio/sfx/cannon-charging-004.mp3',
    'charged-cannon-discharge':'assets/audio/sfx/charged-cannon-discharge-005.mp3',
    'miniboss-entrance':'assets/audio/sfx/miniboss-entrance-red-alert.wav',
    'enemy-laser-sweep':'assets/audio/sfx/enemy-laser-sweep-solar-lance.wav',
    'bell-buoy-pulse':'assets/audio/sfx/bell-buoy-pulse-deep-current.wav',
    'stitchwing-repair':'assets/audio/sfx/stitchwing-repair-cure.wav',
    'peregrine-launch':'assets/audio/sfx/peregrine-launch-twin-thunder.wav',
    'sustained-beam':'assets/audio/sfx/sustained-beam-gravity-well.wav',
    'beam-overheat':'assets/audio/sfx/beam-overheat-boiler-vent.wav',
    'boss-destruction':'assets/audio/sfx/boss-destruction-004.mp3',
    'last-signal':'assets/audio/sfx/last-signal-003.mp3',
    'gore-small':'assets/audio/sfx/gore-small.mp3',
    'gore-medium':'assets/audio/sfx/gore-medium.mp3',
    'gore-large':'assets/audio/sfx/gore-large-002.mp3',
    'gore-boss':'assets/audio/sfx/gore-boss-002.mp3',
    'gore-shriek':'assets/audio/sfx/gore-shriek.mp3',
    'gore-armor':'assets/audio/sfx/gore-armor.mp3'
  });
  const keys=Object.keys(manifest);
  // At minimum spacing, up to four heavy shots (228/75 ms) or small breaks (212/55 ms) overlap.
  const limits={'enemy-shot-heavy':4,'enemy-break':4,'core-break':3,'delta-activation':1,'last-signal':1,'miniboss-entrance':1,'boss-destruction':1,'cannon-charging':1,'gore-small':3,'gore-large':1,'gore-boss':1,'gore-shriek':1,'gore-armor':1};
  const voiceLimits=Object.freeze(Object.fromEntries(keys.map(key=>[key,limits[key]||2])));
  function disconnect(node){try{node?.disconnect?.()}catch(_){/* Already disconnected. */}}
  function usableContext(context){return !!context&&(typeof context==='object'||typeof context==='function')}

  // Take 004 rises for three seconds, while the stock cannon fills in 1.25 s.
  // Splice at matching waveforms every 125 ms to keep its pitch. These are
  // source frames at 44.1 kHz, converted to the device rate after decoding.
  function makeChargeLoop(context,clip){
    const cuts=[0,10256,20468,32363,42869,52606,62799,73852,84228,95235,105385];
    const rate=clip.sampleRate,at=frame=>Math.round(frame*rate/44100);
    const rise=Math.round(rate*1.25),blend=Math.round(rate*.024);
    const loop=at(119485)-at(cuts.at(-1)),length=rise+loop+blend;
    if(!rate||clip.length<at(119485)+blend)return null;
    const buffer=context.createBuffer(clip.numberOfChannels,length,rate);
    for(let ch=0;ch<clip.numberOfChannels;ch++){
      const src=clip.getChannelData(ch),out=buffer.getChannelData(ch);
      function crossfade(pos,from){
        for(let i=0;i<blend;i++){
          const mix=.5-.5*Math.cos(Math.PI*i/(blend-1));
          out[pos+i]+=(src[from+i]-out[pos+i])*mix;
        }
      }
      for(let i=0;i<cuts.length;i++){
        const pos=Math.round(i*rate*.125),from=at(cuts[i]);
        const end=i===cuts.length-1?length:Math.round((i+1)*rate*.125)+blend;
        if(i)crossfade(pos,from);
        const skip=i?blend:0;
        out.set(src.subarray(from+skip,from+end-pos),pos+skip);
      }
      // Blend back into the held tone, never into the attack or the fade to silence.
      crossfade(rise+loop,at(cuts.at(-1)));
    }
    return {buffer,loopStart:(rise+blend)/rate};
  }

  function create(options={}){
    const host=browser||globalThis;
    const fetcher=options.fetcher===undefined?(typeof host.fetch==='function'?host.fetch.bind(host):null):options.fetcher;
    const encoded=new Map(),contexts=new WeakMap(),active=new Set();
    const voices=new Map(keys.map(key=>[key,[]]));
    let prefetched;

    // Only encoded bytes are fetched at startup. There is no audio device or
    // decode work until the caller supplies its gesture-created context.
    function prefetch(){
      if(!prefetched)prefetched=Promise.all(keys.map(key=>{
        const request=Promise.resolve().then(()=>{
          if(typeof fetcher!=='function')return null;
          return fetcher(manifest[key]);
        }).then(response=>{
          if(!response||response.ok===false||typeof response.arrayBuffer!=='function')return null;
          return response.arrayBuffer();
        }).then(bytes=>bytes&&bytes.byteLength>0&&typeof bytes.slice==='function'?bytes:null).catch(()=>null);
        encoded.set(key,request);
        return request;
      })).then(results=>results.some(Boolean));
      return prefetched;
    }

    function decode(context,bytes){
      if(!bytes)return Promise.resolve(null);
      // Support both callback and Promise implementations, and copy because
      // decodeAudioData may detach its argument. Keep the encoded cache intact.
      return new Promise(resolve=>{
        let settled=false;
        const finish=buffer=>{if(!settled){settled=true;resolve(buffer||null)}};
        try{
          const result=context.decodeAudioData(bytes.slice(0),finish,()=>finish(null));
          if(result&&typeof result.then==='function')result.then(finish,()=>finish(null));
        }catch(_){finish(null)}
      });
    }

    function prepare(context){
      if(!usableContext(context)||typeof context.decodeAudioData!=='function'||context.state==='closed')return Promise.resolve(false);
      const prior=contexts.get(context);
      if(prior)return prior.prepared;
      const record={buffers:new Map(),prepared:null};
      contexts.set(context,record);
      prefetch();
      record.prepared=Promise.all(keys.map(key=>encoded.get(key).then(bytes=>decode(context,bytes)).then(buffer=>{
        if(buffer){
          record.buffers.set(key,buffer);
          if(key==='cannon-charging')record.charge=makeChargeLoop(context,buffer);
        }
        return !!buffer;
      }).catch(()=>false))).then(results=>results.some(Boolean));
      return record.prepared;
    }

    function release(voice,stop=false){
      if(!voice.active)return;
      voice.active=false;
      active.delete(voice);
      const list=voices.get(voice.key),index=list.indexOf(voice);
      if(index>=0)list.splice(index,1);
      voice.source.onended=null;
      if(stop){try{voice.source.stop()}catch(_){/* A one-shot may already have ended. */}}
      disconnect(voice.source);
      disconnect(voice.gain);
    }

    // This never queues an event while bytes or decoded buffers are pending.
    // false lets the caller use its existing procedural sound immediately.
    function play(key,options={}){
      if(!Object.prototype.hasOwnProperty.call(manifest,key))return false;
      const {context,output}=options;
      if(!usableContext(context)||!output||context.state&&context.state!=='running'||output.context&&output.context!==context)return false;
      const record=contexts.get(context),buffer=record?.buffers.get(key);
      if(!buffer){prepare(context);return false}
      const level=options.gain===undefined?1:options.gain;
      if(!Number.isFinite(level)||level<=0)return false;
      let source,gain,voice;
      try{
        source=context.createBufferSource();
        gain=context.createGain();
        source.buffer=buffer;
        const value=Math.min(level,2),now=Number.isFinite(context.currentTime)?context.currentTime:0;
        if(typeof gain.gain.setValueAtTime==='function')gain.gain.setValueAtTime(value,now);
        else gain.gain.value=value;
        if(options.rate>0&&source.playbackRate)source.playbackRate.value=options.rate;
        source.connect(gain);
        gain.connect(output);
        const list=voices.get(key);
        // Retire before replacement so even dense contacts have a hard bound.
        while(list.length>=voiceLimits[key])release(list[0],true);
        voice={key,source,gain,active:true};
        list.push(voice);
        active.add(voice);
        source.onended=()=>release(voice);
        // Skip the quiet lead-in of Force/Bit take 004 so the hit lines up with the block.
        source.start(now, key==='force-block' ? .085 : 0);
        return true;
      }catch(_){
        if(voice)release(voice,true);
        else{disconnect(source);disconnect(gain)}
        return false;
      }
    }

    function chargeLoop(context){return context?.state==='running'?contexts.get(context)?.charge:null}
    // Fade a held sound on release without cutting off any other combat audio.
    function stop(key){
      for(const voice of [...(voices.get(key)||[])]){
        if(voice.stopping)continue;
        try{
          const now=voice.source.context.currentTime;
          voice.gain.gain.setTargetAtTime(0,now,.003);
          voice.source.stop(now+.018);
          voice.stopping=true;
        }catch{release(voice,true)}
      }
    }
    function stopAll(){for(const voice of Array.from(active))release(voice,true)}
    prefetch();
    return Object.freeze({manifest,prefetch,prepare,play,chargeLoop,stop,stopAll});
  }
  return Object.freeze({manifest,voiceLimits,create});
});
