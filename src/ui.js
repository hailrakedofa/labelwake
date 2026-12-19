(() => {
  const C=LabelCore, $=q=>document.querySelector(q), els=Object.fromEntries([...document.querySelectorAll('[data-key]')].map(n=>[n.dataset.key,n]));
  const sample=['JASMINE RICE | Bin A-01','RED LENTILS | Bin A-02','ROLLED OATS | Bin A-03','CHICKPEAS | Bin A-04','BLACK BEANS | Bin B-01','COUSCOUS | Bin B-02','POLENTA | Bin B-03','CORN FLOUR | Bin B-04','PUMPKIN SEEDS | Bin C-01','SESAME SEEDS | Bin C-02','GROUND CINNAMON | Bin C-03','COCOA POWDER | Bin C-04'].join('\n');
  const ctx=document.createElement('canvas').getContext('2d');
  const measure=(x,w)=>{ctx.font=w+' 100px Arial, Liberation Sans, sans-serif';return ctx.measureText(x).width/100;};
  let used=new Set(), ready=null, lastGrid='', projectBase='', openRequest=0, pendingProject=null;
  const readGeometry=()=>Object.fromEntries(Object.entries(els).map(([k,el])=>[k,el.value]));
  const projectStamp=()=>JSON.stringify([$('#preset').value,readGeometry(),[...used].sort((a,b)=>a-b),$('#labeltext').value]);
  const pct=(v,t)=>C.round(v*100/t)+'%';
  function loadPreset(key){
    if(key==='custom'){ $('#geometry').open=true;return; }
    for(const [k,v] of Object.entries({...C.presets[key],shiftX:0,shiftY:0}))els[k].value=v;
    used.clear();lastGrid='';render();
  }
  function resetDemo(){
    $('#preset').value='letter'; loadPreset('letter');
    used=new Set([0,1,2,4,7,10,13,16,19]);
    $('#labeltext').value=sample; render();
  }
  function render(focus){
    ready=null;
    let g,labels;
    const sheet=$('#sheet'), msg=$('#notice'), positions=['placed','peeled','vacant'];
    $('#overflow').hidden=true; $('#print').disabled=true; $('#svg').disabled=true; $('#proof').disabled=true;
    $('#print-target').replaceChildren();$('#print-rules').textContent=''; 
    $('#save-project').disabled=true;
    try {g=C.normalize(readGeometry());labels=C.parseLabels($('#labeltext').value);}
    catch(error){sheet.replaceChildren();msg.textContent=error.message;positions.forEach(id=>$('#'+id).textContent='—');$('#input-count').textContent='Check the highlighted sheet message';$('#paper-width').textContent='';$('#paper-height').textContent='';$('#stage-caption').textContent='No valid layout to print';return;}
    const key=g.cols+'×'+g.rows;
    if(lastGrid&&key!==lastGrid) used.clear();
    lastGrid=key;
    $('#save-project').disabled=false;
    const plan=C.allocate(g,used,labels), layouts=new Map();
    let small=0,outside=0;
    for(const s of plan.slots) if(s.label){const t=C.typeset(s.label,g,measure);layouts.set(s.i,t);if(t.small)small++;if(!C.placementSafety(g,s,t))outside++;}
    ready={g,plan,layouts,printable:plan.placed>0&&!small&&!outside};
    $('#print').disabled=!ready.printable; $('#svg').disabled=!ready.printable;
    $('#proof').disabled=false; $('#overflow').hidden=!plan.overflow.length;
    const warnings=[];
    if(plan.overflow.length) warnings.push(plan.overflow.length+' label'+(plan.overflow.length===1?'':'s')+' will not fit on this sheet. Save the remaining text for another sheet.');
    if(small)warnings.push(small+' label'+(small===1?' has':'s have')+' text below the minimum print size. Shorten the text or use larger labels.');
    if(outside)warnings.push(outside+' label'+(outside===1?' reaches':'s reach')+' beyond the paper after shifting. Reduce the alignment shifts.');
    msg.textContent=warnings.join('\n');
    for(const id of positions)$('#'+id).textContent=String(plan[id]);
    $('#input-count').textContent=labels.length+' label'+(labels.length===1?'':'s')+' entered';
    $('#paper-width').textContent=g.paperW+' mm';$('#paper-height').textContent=g.paperH+' mm';
    $('#stage-caption').textContent=key+' slots · Row-by-row fill'+(g.shiftX||g.shiftY?' · Alignment shift applied':'');
    sheet.style.aspectRatio=g.paperW+' / '+g.paperH;
    const frag=document.createDocumentFragment();
    for(const s of plan.slots){
      const b=document.createElement('button');b.type='button';b.className='slot'+(s.used?' used':s.label?' ready':'');b.dataset.slot=s.i;
      b.style.left=pct(s.x,g.paperW);b.style.top=pct(s.y,g.paperH);b.style.width=pct(g.w,g.paperW);b.style.height=pct(g.h,g.paperH);
      b.setAttribute('aria-pressed',String(s.used));b.setAttribute('aria-label','Peeled slot '+(s.i+1)+(s.used?'':s.label?' · '+s.label.a:' · empty'));
      const sp=document.createElement('span');sp.setAttribute('aria-hidden','true');sp.textContent=String(s.i+1);b.append(sp);
      frag.append(b);
    }
    sheet.replaceChildren(frag);
    const art=C.artwork(g,plan.slots,layouts,'labels').replace('<svg ','<svg aria-hidden="true" focusable="false" ');
    sheet.insertAdjacentHTML('beforeend',art);
    if(focus!==undefined) sheet.querySelector('[data-slot="'+focus+'"]')?.focus({preventScroll:true});
    if(ready.printable) setPrint('labels');
  }
  function setPrint(mode){
    if(!ready)return;
    const {g,plan,layouts}=ready;
    $('#print-rules').textContent='@page { size:'+g.paperW+'mm '+g.paperH+'mm; margin:0; } @media print{#print-target{width:'+g.paperW+'mm;height:'+g.paperH+'mm;}}';
    $('#print-target').innerHTML=C.artwork(g,plan.slots,layouts,mode);
  }
  function showPrint(mode){
    if(!ready||mode==='labels'&&!ready.printable)return;
    setPrint(mode);
    window.print();
  }
  window.addEventListener('afterprint',()=>{if(ready?.printable)setPrint('labels');else $('#print-target').replaceChildren();});
  function save(name,content,type){
    const u=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);
  }
  function projectMessage(message,problem=false){
    const status=$('#project-status');status.classList.toggle('problem',problem);status.textContent=message;
  }
  function applyProject(p){
    const g=p.geometry;
    for(const k of C.keys)els[k].value=g[k];
    $('#preset').value=p.preset;
    if(p.preset==='custom')$('#geometry').open=true;
    if(g.shiftX||g.shiftY)$('#alignment').open=true;
    used=new Set(p.peeledSlots.map(i=>i-1));
    lastGrid=g.cols+'×'+g.rows;
    $('#labeltext').value=p.labels;
    render();
    projectBase=projectStamp();
    projectMessage('Project opened. Your sheet is ready to review.');
  }
  $('#save-project').onclick=()=>{
    if(!ready)return;
    try{
      save('Labelwake-sheet.labelwake.json',C.writeProject($('#preset').value,ready.g,used,$('#labeltext').value),'application/json;charset=utf-8');
      projectMessage('Project download prepared. Open it here to resume later.');
    }catch(error){projectMessage(error.message,true);}
  };
  const projectPicker=$('#project-file'), replaceProject=$('#replace-project');
  $('#open-project').onclick=()=>projectPicker.click();
  projectPicker.addEventListener('change',async()=>{
    const file=projectPicker.files[0], request=++openRequest;
    projectPicker.value='';
    if(!file)return;
    let p;
    try {
      if(file.size>C.PROJECT_MAX_BYTES)throw Error('This project file exceeds 640 KiB.');
      p=C.readProject(await file.text());
    } catch(error) {
      if(request===openRequest)projectMessage(error.message+' Current sheet kept.',true);
      return;
    }
    if(request!==openRequest)return;
    if(projectStamp()===projectBase)applyProject(p);
    else{
      pendingProject=p;
      replaceProject.showModal();
    }
  });
  $('#keep-sheet').onclick=()=>replaceProject.close();
  $('#load-sheet').onclick=()=>{
    const p=pendingProject;
    if(p)applyProject(p);
    pendingProject=null;
    replaceProject.close();
  };
  replaceProject.addEventListener('close',()=>{
    if(pendingProject)projectMessage('Project not opened. Current sheet kept.');
    pendingProject=null;
    $('#open-project').focus({preventScroll:true});
  });
  $('#preset').addEventListener('change',e=>loadPreset(e.target.value));
  for(const [k,v] of Object.entries(els))v.addEventListener('input',()=>{if(!k.startsWith('shift'))$('#preset').value='custom';render();});
  $('#labeltext').addEventListener('input',()=>render());
  $('#clear-text').onclick=()=>{$('#labeltext').value='';render();$('#labeltext').focus();};
  $('#reset').onclick=()=>{used.clear();render();};
  $('#demo').onclick=resetDemo;
  $('#blank').onclick=()=>{used.clear();$('#labeltext').value='';render();$('#labeltext').focus();};
  $('#sheet').addEventListener('keydown',e=>{
    const b=e.target.closest('button[data-slot]');if(!ready||!b)return;
    const i=Number(b.dataset.slot),{cols,rows}=ready.g;
    const target={ArrowUp:i-cols,ArrowDown:i+cols,ArrowLeft:i%cols===0?-1:i-1,ArrowRight:i%cols===cols-1?-1:i+1}[e.key];
    if(target===undefined)return;
    e.preventDefault();if(target>=0&&target<cols*rows)$('#sheet').querySelector('[data-slot="'+target+'"]')?.focus();
  });
  $('#sheet').onclick=e=>{const b=e.target.closest('button[data-slot]');if(!b)return;const n=Number(b.dataset.slot);if(used.has(n))used.delete(n);else used.add(n);render(n);};
  $('#print').onclick=()=>showPrint('labels');
  $('#proof').onclick=()=>showPrint('proof');
  $('#svg').onclick=()=>{if(ready?.printable)save('Labelwake-sheet.svg',C.artwork(ready.g,ready.plan.slots,ready.layouts,'labels'),'image/svg+xml');};
  $('#overflow').onclick=()=>{if(ready?.plan.overflow.length)save('Labelwake-remaining-labels.txt',ready.plan.overflow.map(x=>x.raw).join('\n')+'\n','text/plain;charset=utf-8');};
  resetDemo();
  projectBase=projectStamp();
})();
