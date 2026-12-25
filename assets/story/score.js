/* Last Signal — an original cue sheet for the storyboards, and the recorded cast.
   All offsets are seconds on the same clock as the captions and signal lamps. */
(function(root){
  'use strict';
  const taps = {three:[.34,.68,1.02], two:[.46,.92], five:[.38,.7,1.13,1.48,2.19]};
  const harmonies = {
    home:[38,45,52,57,66], dusk:[35,42,50,57,62], dread:[31,38,46,49,55],
    sea:[33,40,47,52,60], rise:[34,41,48,53,62], light:[38,45,54,61,64]
  };
  // Recorded effects, each with its start times in the shot. The music is still played live.
  const clips = {
    wind:['wind-kite-station',[0]],
    three:['three-taps-the-question',taps.three],
    two:['two-taps-the-reply',taps.two],
    five:['five-taps-the-greenhouse',taps.five],
    voice:['radio-opens',[.04]],
    cut:['transmission-cut',[.04]],
    hull:['distant-hull-strain',[0]],
    charge:['emitter-charge',[0]],
    alarm:['launch-bay-evacuation',[0,1.45,2.9]],
    burn:['engine-burn',[0]],
    water:['water-around-the-wreck',[0]],
    beacon:['distress-beacon',[0]],
    pulse:['final-pulse',[0]],
    dawn:['dawn-air',[0]]
  };
  // Matches the level approved in the sound review at the game's default effects volume.
  const clipLevel = .48/1.025;
  // Speech sits above the effects and the music, which step back while somebody talks.
  const voiceLevel = 1.15/1.025, underVoice = .5, voiceStart = .25;
  // Every lamp and knock of a shot, on the shot's own clock.
  const hits = shot => (taps[shot.cue]||[]).map(t=>t+(shot.cueAt||0));
  const cueFile = cue => 'assets/audio/story/'+clips[cue][0]+'.wav';
  const voiceFile = id => 'assets/audio/story/voices/'+id.toLowerCase().replace('.','-')+'.ogg';
  const encoded=new Map(),decoded=new WeakMap();
  function load(file){
    if(!encoded.has(file))encoded.set(file,Promise.resolve().then(()=>root.fetch(file))
      .then(reply=>reply?.ok?reply.arrayBuffer():null).catch(()=>null).then(bytes=>{
        if(!bytes)encoded.delete(file); // Try again the next time a scene opens.
        return bytes;
      }));
    return encoded.get(file);
  }
  const shelf=context=>{if(!decoded.has(context))decoded.set(context,new Map());return decoded.get(context)};
  function clipFor(context,file){
    const ready=shelf(context);
    if(!ready.has(file)){
      const clip={buffer:null};
      clip.done=load(file).then(bytes=>bytes&&context.decodeAudioData(bytes.slice(0))).catch(()=>null).then(buffer=>{
        clip.buffer=buffer||null;
        if(!buffer)ready.delete(file);
        return clip.buffer;
      });
      ready.set(file,clip);
    }
    return ready.get(file);
  }
  // Recorded lines, shared by the theater and the radio in flight. Only the lines asked for
  // last stay decoded, so the whole story is never held in memory at once.
  const usable=context=>!!context&&context.state!=='closed';
  const voice={
    prepare(context,ids){
      const files=[...new Set(ids)].map(voiceFile);
      if(usable(context))for(const file of shelf(context).keys())if(file.includes('/voices/')&&!files.includes(file))shelf(context).delete(file);
      return Promise.all(files.map(file=>usable(context)?clipFor(context,file).done:load(file)));
    },
    // Still on its way. A line that failed to load is not pending: its caption carries on alone.
    pending(context,id){const clip=usable(context)&&shelf(context).get(voiceFile(id));return !!clip&&!clip.buffer},
    buffer(context,id){return usable(context)&&shelf(context).get(voiceFile(id))?.buffer||null},
    // Starts a line part way in after a pause, with a short fade so it never clicks.
    play(context,output,id,{into=0,gain=1,when=context.currentTime+.01}={}){
      const buffer=voice.buffer(context,id);
      if(!buffer||into>=buffer.duration-.02)return null;
      const source=context.createBufferSource(),amp=context.createGain();
      source.buffer=buffer;amp.gain.setValueAtTime(into?0:gain,when);
      if(into)amp.gain.linearRampToValueAtTime(gain,when+.03);
      source.connect(amp).connect(output);source.start(when,into);
      return {source,
        position:()=>into+Math.max(0,context.currentTime-when),
        stop(fade=.03){
          const now=context.currentTime;
          amp.gain.cancelScheduledValues(now);amp.gain.setTargetAtTime(0,now,fade/3);source.stop(now+fade*2);
        }};
    }
  };
  // Called when the theater opens, so the first scene does not wait for its recordings.
  function prepare(context){
    return Promise.all(Object.keys(clips).map(cueFile).map(file=>usable(context)?clipFor(context,file).done:load(file)));
  }
  const hz = midi => 440*Math.pow(2,(midi-69)/12);
  function create(){
    let mixer,voices=[],noise;
    // A cut to the next shot lets the chords overlap. Pause, mute and skip are immediate.
    function stop(cut=false){
      if(!mixer)return;
      const now=mixer.context.currentTime,fade=cut?.14:.012;
      mixer.gain.cancelScheduledValues(now);
      mixer.gain.setTargetAtTime(0,now,fade);
      for(const source of voices)source.stop(now+fade*7.5);
      const old=mixer;
      setTimeout(()=>old.disconnect(),cut?1200:150);
      voices=[];mixer=null;
    }
    function play(audio,shot,offset=0){
      stop();
      if(!audio?.context||audio.context.state==='closed')return;
      const {context:c,music,fx}=audio, len=shot.seconds;
      let start=c.currentTime+.025;
      const bus=mixer=c.createGain(),bed=c.createGain();
      bus.connect(c.destination);bed.connect(bus);
      const tail=c.createDelay(.6),returnGain=c.createGain(),low=c.createBiquadFilter();
      tail.delayTime.value=.32;returnGain.gain.value=.15;low.frequency.value=1850;
      tail.connect(low).connect(returnGain).connect(bed);
      const at=t=>start+Math.max(0,t-offset);
      function sound(source,output,t,dur,level,attack,send=false){
        if(t+dur<=offset||!level)return;
        const amp=c.createGain(),begin=at(t),end=at(t+dur);
        const fade=Math.min(attack,(end-begin)*.45);
        amp.gain.setValueAtTime(0,begin);
        amp.gain.linearRampToValueAtTime(level,begin+fade);
        amp.gain.exponentialRampToValueAtTime(.00001,end);
        output.connect(amp).connect(bed);
        if(send)amp.connect(tail);
        source.start(begin);source.stop(end+.03);voices.push(source);
      }
      function tone(t,f,dur,volume,attack=.01,to=f,send=false,wave='sine'){
        if(t+dur<=offset||!volume)return;
        const node=c.createOscillator();node.type=wave;
        node.frequency.setValueAtTime(f,at(t));node.frequency.exponentialRampToValueAtTime(to,at(t+dur));
        sound(node,node,t,dur,volume,attack,send);
      }
      function air(t,f,dur,vol,attack=.04,to=f){
        if(t+dur<=offset||!vol)return;
        if(!noise||noise.sampleRate!==c.sampleRate){
          noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
          const data=noise.getChannelData(0);
          let seed=42;
          for(let i=0;i<data.length;i++){seed=Math.imul(seed,1664525)+1013904223|0;data[i]=seed/2147483648}
        }
        const n=c.createBufferSource(),filter=c.createBiquadFilter();
        n.buffer=noise;n.loop=true;filter.type='bandpass';filter.Q.value=.68;
        filter.frequency.setValueAtTime(f,at(t));filter.frequency.exponentialRampToValueAtTime(to,at(t+dur));
        n.connect(filter);sound(n,filter,t,dur,vol*fx,attack);
      }
      function recorded(buffer){
        for(const beat of clips[cue][1]){
          const t=beat+(shot.cueAt||0),end=Math.min(t+buffer.duration,len),into=Math.max(0,offset-t);
          // Resuming a shot picks a long sound up where it stopped. Taps that have passed stay in the past.
          if(end<=offset||into&&taps[cue])continue;
          const source=c.createBufferSource(),amp=c.createGain(),begin=at(t),finish=at(end),level=clipLevel*fx;
          source.buffer=buffer;
          amp.gain.setValueAtTime(into?0:level,begin);
          if(into)amp.gain.linearRampToValueAtTime(level,begin+.018);
          if(t+buffer.duration>len+.001){
            amp.gain.setValueAtTime(level,Math.max(begin+.018,finish-.15));
            amp.gain.linearRampToValueAtTime(0,finish);
          }
          source.connect(amp).connect(bed);
          source.start(begin,into);source.stop(finish+.03);voices.push(source);
        }
      }
      const cue=shot.cue,chord=harmonies[shot.mood];
      if(chord&&music){
        const mood=cue==='two'||cue==='three'?.47:1;
        chord.forEach((note,i)=>{
          const f=hz(note),amp=music*mood*(i<2?.19:.07);
          tone(.05*i,f,len*1.7,amp,Math.min(1.25,len*.27),f*.997,true);
          tone(.06*i,f*1.005,len*1.6,amp*.56,1.4,f*1.002);
        });
        const motif=len<3?[]:cue==='dawn'?[69,74,76,78,81]:[chord[3]+12,chord[4]+12,chord[2]+12];
        motif.forEach((note,i)=>{
          const t=.26+i*(cue==='dawn'?.7:.89),f=hz(note);
          tone(t,f,3.6,.092*music*mood,.035,f*.998,true);
          tone(t,f*2.002,1.7,.023*music*mood,.01,f*2,true);
        });
      }
      const spoken=fx&&shot.voice?voice.buffer(c,shot.voice):null;
      if(spoken){
        const from=shot.voiceAt??voiceStart,to=from+spoken.duration;
        if(offset<to){
          bed.gain.setValueAtTime(offset>from-.2?underVoice:1,start);
          if(offset<=from-.2){bed.gain.setValueAtTime(1,at(from-.2));bed.gain.linearRampToValueAtTime(underVoice,at(from))}
          bed.gain.setValueAtTime(underVoice,at(to));bed.gain.linearRampToValueAtTime(1,at(to+.25));
          const line=voice.play(c,bus,shot.voice,{into:Math.max(0,offset-from),gain:voiceLevel*fx,when:at(from)});
          if(line)voices.push(line.source);
        }
      }
      const clip=fx&&clips[cue]?clipFor(c,cueFile(cue)):null;
      if(clip?.buffer)recorded(clip.buffer);
      else if(!clip)synthesized();
      else clip.done.then(buffer=>{
        if(mixer!==bus)return; // Paused, muted or on another shot by now.
        const late=Math.max(0,c.currentTime-start);
        offset+=late;start+=late;
        buffer?recorded(buffer):synthesized();
      });
      // The original effects cover a recording that cannot load.
      function synthesized(){
        for(const [i,t] of hits(shot).entries()){
          if(t<offset)continue;
          const f=(cue==='three'?510:710)*(1-.03*(i%2));
          air(t,2400,.075,.44,.002,550);
          tone(t,f,.25,.22*fx,.003,f*.6);
          tone(t+.008,f*.43,.14,.23*fx,.004,f*.28);
          tone(t+.01,f*2,.18,.048*fx,.002);
        }
        if(cue==='voice'||cue==='cut'){air(.04,2300,cue==='cut'?.8:.18,.18,.006,450);tone(.04,1290,.075,.047*fx)}
        if(cue==='wind'||cue==='dawn')air(0,850,len*2,.075,1.8,225);
        if(cue==='alarm')for(const t of [0,1.45,2.9])tone(t,304,.95,.055*fx,.2,454,true,'triangle');
        if(cue==='charge'||cue==='burn'){air(.02,105,len,.29,.59,2200);tone(0,42,len,.24*fx,.34,115,true)}
        if(cue==='water'||cue==='beacon'){air(0,245,len*2,.13,1,99);tone(.42,858,1.8,.078*fx,.02,830,true)}
        if(cue==='hull'||cue==='pulse'){
          tone(.04,cue==='pulse'?155:81,4,.31*fx,.086,32,true);
          air(0,1300,3,.25,.2,57);tone(.15,122,3.6,.09*fx,.55,39,false,'triangle');
        }
      }
    }
    return {play,stop,prepare}
  }
  root.StarfighterScore={create,taps,clips,hits,voice,voiceStart};
})(window);
