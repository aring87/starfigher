/* Last Signal — an original cue sheet for the storyboards.
   All offsets are seconds on the same clock as the captions and signal lamps. */
(function(root){
  'use strict';
  const taps = {three:[.34,.68,1.02], two:[.46,.92], five:[.38,.7,1.13,1.48,2.19]};
  const harmonies = {
    home:[38,45,52,57,66], dusk:[35,42,50,57,62], dread:[31,38,46,49,55],
    sea:[33,40,47,52,60], rise:[34,41,48,53,62], light:[38,45,54,61,64]
  };
  const sequence = [
    'home dusk home home dread hush dread sea rise rise dusk light',
    'sea dusk sea dusk rise', 'dread sea dusk hush dusk home',
    'dread dread dusk sea rise rise', 'light hush hush hush home rise dusk light'
  ].map(row=>row.split(' '));
  const hz = midi => 440*Math.pow(2,(midi-69)/12);
  function create(){
    let mixer,voices=[],noise;
    function stop(){
      if(!mixer)return;
      const now=mixer.context.currentTime;
      mixer.gain.cancelScheduledValues(now);
      mixer.gain.setTargetAtTime(0,now,.012);
      for(const source of voices)source.stop(now+.09);
      const old=mixer;
      setTimeout(()=>old.disconnect(),150);
      voices=[];mixer=null;
    }
    function play(audio,chapter,index,shot,offset=0){
      stop();
      if(!audio?.context||audio.context.state==='closed')return;
      const {context:c,music,fx}=audio, start=c.currentTime+.025, len=shot.seconds;
      const bus=mixer=c.createGain();
      bus.connect(c.destination);
      const tail=c.createDelay(.6),returnGain=c.createGain(),low=c.createBiquadFilter();
      tail.delayTime.value=.32;returnGain.gain.value=.15;low.frequency.value=1850;
      tail.connect(low).connect(returnGain).connect(bus);
      const at=t=>start+Math.max(0,t-offset);
      function sound(source,output,t,dur,level,attack,send=false){
        if(t+dur<=offset||!level)return;
        const amp=c.createGain(),begin=at(t),end=at(t+dur);
        const fade=Math.min(attack,(end-begin)*.45);
        amp.gain.setValueAtTime(0,begin);
        amp.gain.linearRampToValueAtTime(level,begin+fade);
        amp.gain.exponentialRampToValueAtTime(.00001,end);
        output.connect(amp).connect(bus);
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
      const cue=shot.cue,chord=harmonies[sequence[chapter][index]];
      if(chord&&music){
        const mood=cue==='two'||cue==='three'?.47:1;
        chord.forEach((note,i)=>{
          const f=hz(note),amp=music*mood*(i<2?.19:.07);
          tone(.05*i,f,len*1.7,amp,Math.min(1.25,len*.27),f*.997,true);
          tone(.06*i,f*1.005,len*1.6,amp*.56,1.4,f*1.002);
        });
        const motif=cue==='dawn'?[69,74,76,78,81]:[chord[3]+12,chord[4]+12,chord[2]+12];
        motif.forEach((note,i)=>{
          const t=.26+i*(cue==='dawn'?.7:.89),f=hz(note);
          tone(t,f,3.6,.092*music*mood,.035,f*.998,true);
          tone(t,f*2.002,1.7,.023*music*mood,.01,f*2,true);
        });
      }
      for(const [i,t] of (taps[cue]||[]).entries()){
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
    return {play,stop}
  }
  root.StarfighterScore={create,taps};
})(window);
