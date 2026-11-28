/* KDI SHORTS narration voice picker (ASCII file; Korean text is \u-escaped).
   14 Gemini voices chosen by a blind listening test + "my recordings" 3 slots per gender (stored only on this device). */
(function(){
var LIST={f:[['Callirrhoe','밝은'],['Sulafat','따뜻한'],['Leda','부드러운'],['Kore','또렷한'],['Erinome','상큼한'],['Achernar','산뜻한'],['Gacrux','성숙한']],
          m:[['Rasalgethi','밝은'],['Achird','친근한'],['Orus','부드러운'],['Iapetus','믿음직한'],['Zubenelgenubi','활기찬'],['Algenib','편안한'],['Puck','경쾌한']]};
var GN={f:'여성',m:'남성'};
var SLOTS=3,MAXMB=30;
function isMy(id){return /^my:[fm]:[0-2]$/.test(String(id||''));}
function genderOf(id){if(isMy(id))return id.charAt(3);for(var g in LIST)for(var i=0;i<LIST[g].length;i++)if(LIST[g][i][0]===id)return g;return 'f';}
function normalize(v){if(v==='male')return 'Rasalgethi';if(v==='female')return 'Callirrhoe';if(isMy(v))return v;for(var g in LIST)for(var i=0;i<LIST[g].length;i++)if(LIST[g][i][0]===v)return v;return 'Callirrhoe';}
function db(){return new Promise(function(res,rej){try{var r=indexedDB.open('kdi-shorts-voices',1);r.onupgradeneeded=function(){r.result.createObjectStore('my');};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};}catch(e){rej(e);}});}
function getMy(g){return db().then(function(d){return new Promise(function(res){try{var q=d.transaction('my').objectStore('my').get(g);q.onsuccess=function(){var v=q.result;d.close();res(Array.isArray(v)?v:[null,null,null]);};q.onerror=function(){d.close();res([null,null,null]);};}catch(e){d.close();res([null,null,null]);}});}).catch(function(){return [null,null,null];});}
function putMy(g,arr){return db().then(function(d){return new Promise(function(res){try{var t=d.transaction('my','readwrite');t.objectStore('my').put(arr,g);t.oncomplete=function(){d.close();res(true);};t.onerror=function(){d.close();res(false);};}catch(e){d.close();res(false);}});}).catch(function(){return false;});}
function myFile(id){if(!isMy(id))return Promise.resolve(null);var g=id.charAt(3),k=+id.charAt(5);return getMy(g).then(function(a){var x=a[k];if(!x||!x.blob)return null;return new File([x.blob],x.name||'my-voice.m4a',{type:x.blob.type||'audio/mpeg'});});}
function labelOf(id,my){if(isMy(id)){var g=id.charAt(3),k=+id.charAt(5);var x=my&&my[g]&&my[g][k];return GN[g]+' · 내 녹음 '+(k+1)+(x&&x.name?' ('+x.name+')':'');}
  var g2=genderOf(id);for(var i=0;i<LIST[g2].length;i++)if(LIST[g2][i][0]===id)return GN[g2]+' · '+LIST[g2][i][1];return '';}
var css='.vp{display:flex;flex-direction:column;gap:8px}.vpTabs{display:flex;gap:6px}.vpTabs .pill{flex:1;height:40px;font-size:15px}'+
 '.vpGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px}'+
 '.vpIt{display:flex;align-items:center;border:1px solid var(--line2);border-radius:10px;background:#fff;height:44px;overflow:hidden}'+
 '.vpIt.on{border:2px solid var(--ind);background:var(--navy3)}.vpIt .vpPick{flex:1;height:100%;border:0;background:transparent;font:inherit;font-size:14.5px;font-weight:700;color:#2B3443;cursor:pointer;text-align:left;padding:0 10px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
 '.vpIt.on .vpPick{color:var(--ind)}.vpIt.on .vpPick::before{content:"\\2713 "}.vpPlay{width:40px;height:100%;border:0;border-left:1px solid var(--line);background:transparent;font-size:15px;cursor:pointer;color:var(--sub)}'+
 '.vpPlay:hover{background:var(--navy3)}.vpMy{display:flex;flex-direction:column;gap:6px}.vpAdd{height:44px;border:1px dashed var(--line2);border-radius:10px;background:#FAFBFD;font:inherit;font-size:14px;color:var(--sub);cursor:pointer;text-align:left;padding:0 12px}'+
 '.vpDel{width:40px;height:100%;border:0;border-left:1px solid var(--line);background:transparent;font-size:15px;cursor:pointer;color:var(--err)}.vpNow{margin:0;font-size:13.5px;font-weight:700;color:var(--ind)}.vpMsg{margin:0;font-size:13px;color:var(--warn);font-weight:700;min-height:0}';
function mount(el,opts){
  if(!document.getElementById('vpCss')){var st=document.createElement('style');st.id='vpCss';st.textContent=css;document.head.appendChild(st);}
  var my={f:[null,null,null],m:[null,null,null]};var tab=genderOf(opts.get());var audio=new Audio();var playing=null;var upK=0;
  var inp=document.createElement('input');inp.type='file';inp.accept='audio/*,.mp3,.m4a,.wav,.aac';inp.hidden=true;el.parentNode.insertBefore(inp,el);
  function stopPlay(){try{audio.pause();}catch(e){}if(audio._u){URL.revokeObjectURL(audio._u);audio._u=null;}playing=null;}
  audio.onended=function(){playing=null;draw();};
  audio.onerror=function(){if(playing){msg('미리 듣기를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');playing=null;draw();}};
  function msg(t){var m=el.querySelector('.vpMsg');if(m)m.textContent=t||'';}
  function play(id){if(playing===id){stopPlay();draw();return;}stopPlay();msg('');playing=id;
    if(isMy(id)){var x=my[id.charAt(3)][+id.charAt(5)];if(!x){playing=null;return;}audio._u=URL.createObjectURL(x.blob);audio.src=audio._u;}
    else audio.src='/api/voice-sample?v='+encodeURIComponent(id)+'&r=2';
    var p=audio.play();if(p&&p.catch)p.catch(function(){if(playing===id){msg('미리 듣기를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');playing=null;draw();}});draw();}
  function pick(id){opts.set(id);draw();}
  function draw(){var cur=opts.get();var h='<div class="vp"><div class="vpTabs">';
    ['f','m'].forEach(function(g){h+='<button type="button" class="pill'+(tab===g?' on':'')+'" data-tab="'+g+'">'+(g==='f'?'👩 ':'👨 ')+GN[g]+'</button>';});
    h+='</div><p class="hint" style="margin:0">기본 목소리 · 이름을 누르면 골라지고, ▶로 미리 들어요</p><div class="vpGrid">';
    LIST[tab].forEach(function(v){h+='<div class="vpIt'+(cur===v[0]?' on':'')+'"><button type="button" class="vpPick" data-pick="'+v[0]+'">'+v[1]+'</button><button type="button" class="vpPlay" data-play="'+v[0]+'" aria-label="'+v[1]+' 미리 듣기">'+(playing===v[0]?'■':'▶')+'</button></div>';});
    h+='</div><p class="hint" style="margin:4px 0 0">🎙 내 녹음 (최대 3개) · 이 기기 안에만 저장돼요 · 고르면 영상 처음부터 끝까지 깔려요</p><div class="vpMy">';
    for(var k=0;k<SLOTS;k++){var id='my:'+tab+':'+k,x=my[tab][k];
      if(x)h+='<div class="vpIt'+(cur===id?' on':'')+'"><button type="button" class="vpPick" data-pick="'+id+'">내 녹음 '+(k+1)+' · '+String(x.name||'').replace(/[<>&"]/g,'')+'</button><button type="button" class="vpPlay" data-play="'+id+'" aria-label="내 녹음 '+(k+1)+' 듣기">'+(playing===id?'■':'▶')+'</button><button type="button" class="vpDel" data-del="'+k+'" aria-label="내 녹음 '+(k+1)+' 지우기">🗑</button></div>';
      else h+='<button type="button" class="vpAdd" data-add="'+k+'">＋ 녹음 파일 올리기 '+(k+1)+' (MP3·M4A 등)</button>';}
    h+='</div><p class="vpNow">지금 목소리: '+labelOf(cur,my)+'</p><p class="vpMsg" role="status"></p></div>';
    el.innerHTML=h;
    el.querySelectorAll('[data-tab]').forEach(function(b){b.onclick=function(){tab=b.getAttribute('data-tab');draw();};});
    el.querySelectorAll('[data-pick]').forEach(function(b){b.onclick=function(){pick(b.getAttribute('data-pick'));};});
    el.querySelectorAll('[data-play]').forEach(function(b){b.onclick=function(){play(b.getAttribute('data-play'));};});
    el.querySelectorAll('[data-add]').forEach(function(b){b.onclick=function(){upK=+b.getAttribute('data-add');inp.value='';inp.click();};});
    el.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){var k2=+b.getAttribute('data-del');var id2='my:'+tab+':'+k2;if(playing===id2)stopPlay();
      my[tab][k2]=null;putMy(tab,my[tab]).then(function(){if(opts.get()===id2)opts.set(LIST[tab][0][0]);draw();});};});}
  inp.onchange=function(){var f=inp.files&&inp.files[0];if(!f)return;
    if(!(/^audio\//.test(f.type)||/\.(mp3|m4a|wav|aac|ogg)$/i.test(f.name))){msg('소리 파일(MP3·M4A·WAV)만 올릴 수 있어요.');return;}
    if(f.size>MAXMB*1048576){msg('파일이 너무 커요. '+MAXMB+'MB 이하로 올려 주세요.');return;}
    var g=tab,k=upK;my[g][k]={name:f.name,blob:f};putMy(g,my[g]).then(function(ok){if(!ok)msg('이 기기에 저장하지 못했어요. 이번에만 쓰고 다음에는 다시 올려 주세요.');opts.set('my:'+g+':'+k);draw();});};
  Promise.all([getMy('f'),getMy('m')]).then(function(r){my.f=r[0];my.m=r[1];var c=opts.get();if(isMy(c)&&!my[c.charAt(3)][+c.charAt(5)])opts.set(LIST[c.charAt(3)][0][0]);draw();});
  draw();
  return {redraw:function(){tab=genderOf(opts.get());draw();},stop:function(){stopPlay();draw();}};
}
window.KDIVoices={LIST:LIST,isMy:isMy,normalize:normalize,genderOf:genderOf,myFile:myFile,mount:mount};
})();
