(() => {
  'use strict';
  const boards = window.lastSignalBoards;
  const $ = selector => document.querySelector(selector);
  const base = 'assets/story/last-signal/';
  const pad = n => String(n).padStart(2, '0');
  const painting = n => base + pad(n) + '.webp';
  const library = $('#library'), stage = $('#stage'), voice = new Audio();
  const chapters = boards.slice(0,25).map(b => b.id);
  const paths = [[...chapters,26,27,28,29,30], [...chapters,31,32,33,29,34]];
  let branch = 0, id = 1, line = 0, playing = false, ended = false;
  let timer, generation = 0;
  const route = () => paths[branch];
  const index = () => route().indexOf(id);
  function script(){
    const board = boards[id-1];
    return branch && board.alternate || board.lines;
  }
  function stop(){
    generation++;
    clearTimeout(timer);
    voice.onended = voice.onerror = null;
    voice.pause();
    playing = false;
    $('#play').textContent = ended ? '↻ Replay' : '▶ Play';
  }
  function caption(){
    const cue = script()[line];
    $('#speaker').textContent = cue.who;
    $('#words').textContent = cue.text;
  }
  function finish(){
    stop();
    document.body.classList.remove('clean');
    if(id===25) $('#decision').hidden = false;
    else $('#again').hidden = false;
  }
  function play(){
    stop();
    if(ended){line=0;ended=false}
    playing = true;
    $('#play').textContent = 'Ⅱ Pause';
    const ticket = generation;
    const cue = script()[line];
    caption();
    const advance = () => {
      if(ticket !== generation) return;
      if(line+1 < script().length){line++;play();return}
      if(id===25 || index()===route().length-1){ended=true;finish();return}
      jump(route()[index()+1],true);
    };
    // Keep captions readable on short radio calls, even without an Ogg decoder.
    const resume = voice.getAttribute('src')===cue.file && !voice.ended && !voice.error;
    const start = performance.now() - (resume ? voice.currentTime*1000 : 0);
    const duration = Math.max(2050, cue.seconds*1000, cue.text.length*54);
    let scheduled = false;
    function schedule(){
      if(ticket!==generation || scheduled) return;
      scheduled=true;
      timer=setTimeout(advance,Math.max(0,duration-(performance.now()-start))+380);
    }
    voice.onended = voice.onerror = schedule;
    if(!resume) voice.src = cue.file;
    voice.play().catch(schedule);
  }
  function jump(target,auto=false){
    if(!target) return;
    stop();
    voice.removeAttribute('src');
    id = target;
    if(id>=31) branch=1;
    if(id<=28 || id===30) branch=0;
    line=0;
    ended=false;
    const board=boards[id-1];
    $('#art').src=painting(id);
    $('#art').alt=board.title;
    $('#mission').textContent=board.mission.replace(' (both endings)','');
    $('h1').textContent=board.title;
    $('#count').textContent=pad(id)+' / '+boards.length;
    $('#decision').hidden=id!==25 || auto;
    $('#again').hidden=id!==30 && id!==34;
    $('#previous').disabled=id===1;
    $('#next').disabled=id===25 || index()===route().length-1;
    $('#play').textContent='▶ Play';
    $('#track').replaceChildren(...route().map((item,i)=>{
      const tick=document.createElement('i');
      tick.className=item===id?'on':i<index()?'done':'';
      return tick;
    }));
    for(const tile of $('section').children) tile.setAttribute('aria-current',Number(tile.value)===id);
    caption();
    if(auto) play();
    const next=route()[index()+1];
    if(next) new Image().src=painting(next);
  }
  function step(dir){
    if(dir===1 && id===25){
      document.body.classList.remove('clean');
      $('#decision').hidden=false;
      return;
    }
    jump(route()[index()+dir],playing);
  }
  $('#previous').onclick=()=>step(-1);
  $('#next').onclick=()=>step(1);
  $('#play').onclick=()=>playing?stop():play();
  $('#first').onclick=()=>jump(26,true);
  $('#second').onclick=()=>jump(31,true);
  $('#again').onclick=()=>jump(branch?26:31,true);
  $('#mute').onclick=()=>{
    voice.muted=!voice.muted;
    $('#mute').setAttribute('aria-pressed',voice.muted);
    $('#mute').textContent=voice.muted?'Sound off':'Sound on';
  };
  $('#cc').onclick=()=>{
    const on=$('#cc').getAttribute('aria-pressed')!=='true';
    $('#cc').setAttribute('aria-pressed',on);
    $('#caption').style.visibility=on?'visible':'hidden';
  };
  function closePlayer(){
    stop();
    if(window.parent!==window) window.parent.postMessage('last-signal-close','*');
    else location.href='index.html?nointro';
  }
  $('#exit').onclick=closePlayer;
  $('#gallery').onclick=()=>{
    stop();
    library.showModal();
    $('section [aria-current=true]').scrollIntoView({block:'center'});
  };
  $('#close').onclick=()=>library.close();
  for(const board of boards){
    const tile=document.createElement('button');
    tile.value=board.id;
    const img=new Image(), label=document.createElement('small');
    img.loading='lazy';img.alt='';img.src=painting(board.id);
    label.textContent=board.mission;
    tile.append(img,label,pad(board.id)+'  '+board.title);
    tile.onclick=()=>{library.close();jump(board.id)};
    $('section').append(tile);
  }
  let down,swiped=false;
  stage.onpointerdown=e=>{down=e.clientX;swiped=false};
  stage.onpointerup=e=>{
    const distance=e.clientX-down;
    if(Math.abs(distance)>50){swiped=true;step(distance<0?1:-1)}
  };
  function toggleArt(){
    document.body.classList.toggle('clean');
    stage.focus({preventScroll:true});
  }
  stage.onclick=e=>{if(!swiped || !e.detail)toggleArt()};
  $('#expand').onclick=toggleArt;
  document.addEventListener('keydown',e=>{
    if(library.open) return;
    if(e.key==='ArrowLeft')step(-1);
    else if(e.key==='ArrowRight')step(1);
    else if(e.key==='Escape'){
      if(document.body.classList.contains('clean'))toggleArt();
      else closePlayer();
    }else if(e.code==='Space')$('#play').click();
    else if(e.key.toLowerCase()==='f')toggleArt();
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  const requested=Number(new URLSearchParams(location.search).get('board'));
  jump(boards[requested-1]?.id || 1);
})();
