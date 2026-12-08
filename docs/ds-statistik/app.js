'use strict';
(() => {
  const order=['bayes','verteilungen','grosse-zahlen','grenzwertsatz','schaetzer','likelihood','intervalle','testen','chi-quadrat'];
  const quizSources={
    bayes:'VL 02, Folien 19 und 23',
    verteilungen:'VL 04, Folien 9–15 und 22–23; VL 06, Folien 33–35',
    'grosse-zahlen':'VL 08, Folie 9',
    grenzwertsatz:'VL 08, Folien 10–17',
    schaetzer:'VL 09, Folien 8–11 und 16',
    likelihood:'VL 09, Folien 26–28 und 35–36',
    intervalle:'VL 10, Folien 7 und 9–12',
    testen:'VL 11, Folien 24–25 und 29–33',
    'chi-quadrat':'VL 13, Folien 10–14 und 28–30'
  };
  const symbols={
    bayes:'<path d="M3 17h8l11-11h14M11 17l11 11h14"/><circle cx="37" cy="6" r="3"/><circle cx="37" cy="28" r="3"/>',
    verteilungen:'<path d="M2 28h8v-4h7v-8h8V9h8V4h9"/>',
    'grosse-zahlen':'<path d="M2 5l5 23 5-15 5 9 5-6 6 4 5-3 5 2 5-1"/><path stroke-dasharray="3 3" d="M2 18h41"/>',
    grenzwertsatz:'<path d="M2 28c10 0 11-2 15-15s9-13 13 0 5 15 13 15"/>',
    schaetzer:'<path d="M3 28q4 0 8-14t8 0 8 14M15 28q4 0 8-10t8 0 10 10"/>',
    likelihood:'<path d="M2 28q11-24 20-23t19 23"/><path d="M22 6v23" stroke-dasharray="2 3"/>',
    intervalle:'<path d="M8 7h20M16 14h21M3 22h19M14 28h21"/><path d="M21 3v28" stroke-dasharray="2 3"/>',
    testen:'<path d="M2 28c8 0 9-5 13-16s8-9 12 3 8 13 15 13M31 7v21" />',
    'chi-quadrat':'<path d="M3 28V18h6v10M13 28V7h6v21M23 28V13h6v15M33 28V21h6v7"/>'
  };
  const registry=new Map(stations.map(x=>[x.id,x]));
  const sessions=new Map(),article=document.querySelector('#station'),ribbon=document.querySelector('#ribbon');
  let active,values,data;
  function getId(){const hash=location.hash.slice(1);return registry.has(hash)?hash:order[0];}
  function navigate(id){
    if(location.hash.slice(1)!==id){location.hash=id;}
    else if(active?.id!==id){open(id);}
  }
  function offset(n){return order[(order.indexOf(active.id)+n+order.length)%order.length];}
  function makeRibbon(previousId){
    const oldIndex=order.indexOf(previousId),newIndex=order.indexOf(active.id);
    const firstTile=index=>Math.max(0,Math.min(index-1,order.length-3));
    const direction=(newIndex-oldIndex+order.length)%order.length===1?1:-1;
    const compact=window.matchMedia('(max-width:600px)').matches;
    const tiles=ribbon.querySelectorAll('.tile');
    const oldTile=compact?ribbon.querySelector('.active'):(direction===1?tiles[0]:tiles[tiles.length-1]);
    const oldPosition=oldTile?.offsetLeft||0;
    const oldWidth=oldTile?.offsetWidth||0;
    const oldCopy=oldTile?.cloneNode(true);
    ribbon.replaceChildren();
    for(const id of order.slice(firstTile(newIndex),firstTile(newIndex)+3)){
      const info=registry.get(id),tile=document.createElement('button');
      tile.type='button';tile.className='tile'+(id===active.id?' active':'');
      tile.setAttribute('aria-label',info.short+', Station '+(order.indexOf(info.id)+1)+' von '+order.length);
      if(id===active.id)tile.setAttribute('aria-current','page');
      tile.innerHTML='<svg viewBox="0 0 45 34" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[info.id]+'</svg><span><small>'+info.lecture+' · '+(order.indexOf(info.id)+1)+' / '+order.length+'</small><b>'+info.short+'</b></span>';
      tile.onclick=()=>navigate(info.id);ribbon.append(tile);
    }
    if(!oldCopy||oldIndex===newIndex||(!compact&&firstTile(oldIndex)===firstTile(newIndex))||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const stride=(oldWidth+(compact?0:10))*direction;
    const movement={duration:210,easing:'ease-out'};
    for(const tile of ribbon.children){
      if(tile.offsetWidth)tile.animate([{transform:'translateX('+stride+'px)'},{transform:'translateX(0)'}],movement);
    }
    oldCopy.className='ribbon-exit';oldCopy.removeAttribute('aria-current');oldCopy.setAttribute('aria-hidden','true');oldCopy.tabIndex=-1;
    oldCopy.style.cssText='left:'+oldPosition+'px;width:'+oldWidth+'px';
    ribbon.append(oldCopy);
    oldCopy.animate([{transform:'translateX(0)',opacity:1},{transform:'translateX('+(-stride)+'px)',opacity:0}],movement).onfinish=()=>oldCopy.remove();
  }
  function syncFields(){
    const host=article.querySelector('.fields'),fields=active.fields(values,data);
    const signature=JSON.stringify(fields.map(f=>[f.key,f.type,f.label,f.min,f.max,f.step,f.options]));
    if(host.dataset.signature!==signature){
      const previousFocus=document.activeElement.id;
      host.replaceChildren();
      for(const field of fields){
        const wrap=document.createElement('div'),lab=document.createElement('label');
        wrap.className='field';lab.htmlFor='field-'+field.key;lab.textContent=field.label;wrap.append(lab);
        let control;
        if(field.type==='select'){
          control=document.createElement('select');
          for(const [v,label] of field.options){const opt=document.createElement('option'); opt.value=v;opt.textContent=label;control.append(opt);}
          wrap.append(control);
        } else {
          control=document.createElement('input'); control.type=field.type==='number'?'number':'range';
          control.min=field.min;control.max=field.max;control.step=field.step||1;
          const rail=document.createElement('div'),output=document.createElement('output');
          rail.className='range-line'; output.htmlFor='field-'+field.key;rail.append(control,output);wrap.append(rail);
        }
        control.id='field-'+field.key;
        control.addEventListener(field.type==='select'?'change':'input',()=>{
          values[field.key]=field.type==='select'?control.value:Number(control.value);
          active.change?.(field.key,values,data);refresh();
        });
        host.append(wrap);
      }
      host.dataset.signature=signature;
      if(previousFocus)document.getElementById(previousFocus)?.focus({preventScroll:true});
    }
    for(const field of fields){
      const control=document.getElementById('field-'+field.key),v=values[field.key];
      control.value=String(v);
      if(field.type!=='select'){
        const formatted=field.format?field.format(v):S.fmt(v);
        control.nextElementSibling.textContent=formatted;control.setAttribute('aria-valuetext',formatted);
      }
    }
  }
  function syncActions(){
    const host=article.querySelector('.actions'),buttons=active.actions?.(values,data)||[];
    while(host.children.length>buttons.length)host.lastChild.remove();
    buttons.forEach((action,i)=>{
      const el=host.children[i]||document.createElement('button');
      el.type='button';el.className='action'+(action.primary?' primary':'');el.textContent=action.label;el.disabled=!!action.disabled;
      el.onclick=()=>{action.run();refresh();article.querySelector('[role="status"]').textContent=article.querySelector('.metrics')?.innerText.replace(/\s+/g,' ')||'Simulation aktualisiert.';};
      if(!el.parentNode)host.append(el);
    });
  }
  function results(){article.querySelector('.results').innerHTML=active.render(values,data);}
  function refresh(){syncFields();syncActions();results();}
  function open(id){
    const previousId=active?.id;
    active=registry.get(id);
    if(!sessions.has(id)){
      const settings={...active.defaults};
      sessions.set(id,{settings,data:active.init(settings)});
    }
    ({settings:values,data}=sessions.get(id));makeRibbon(previousId);
    document.title=active.short+' · Interaktive Kursbegleitung';
    article.innerHTML='<header class="station-head"><p class="meta">'+active.lecture+'</p><h2 id="station-title" tabindex="-1">'+active.title+'</h2><p class="question">'+active.question+'</p></header>'+
      '<section class="settings" aria-label="Parameter und Aktionen"><div class="fields"></div><div class="actions"></div></section>'+
      '<section class="results" aria-label="Simulationsergebnisse"></section><div class="sr" role="status"></div>'+
      '<div class="learn"><details><summary>Verständnisfrage</summary><p>'+active.quiz+'</p><details><summary>Antwort anzeigen</summary><p>'+active.answer+'</p><p class="hint">'+quizSources[id]+'</p></details></details></div>';
    refresh();
  }
  document.querySelector('#prev').onclick=()=>navigate(offset(-1));
  document.querySelector('.skip').onclick=e=>{e.preventDefault();document.querySelector('#station-title').focus();};
  document.querySelector('#next').onclick=()=>navigate(offset(1));
  ribbon.parentElement.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();navigate(offset(e.key==='ArrowRight'?1:-1));}
  });
  let touchStart=null;
  ribbon.addEventListener('touchstart',e=>{touchStart=[e.touches[0].clientX,e.touches[0].clientY];},{passive:true});
  ribbon.addEventListener('touchend',e=>{
    if(!touchStart)return;
    const dx=e.changedTouches[0].clientX-touchStart[0],dy=e.changedTouches[0].clientY-touchStart[1];
    if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.3){if(e.cancelable)e.preventDefault();navigate(offset(dx<0?1:-1));}touchStart=null;
  },{passive:false});
  ribbon.addEventListener('touchcancel',()=>{touchStart=null;});
  let timer;
  window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(results,100);});
  window.addEventListener('hashchange',()=>{const hadTileFocus=ribbon.contains(document.activeElement);open(getId());if(hadTileFocus)ribbon.querySelector('.active').focus({preventScroll:true});});
  open(getId());
})();
