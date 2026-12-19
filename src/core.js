/* Labelwake layout model. Millimetres throughout; positions are never inferred from CSS pixels. */
const LabelCore = (() => {
  const presets={
    letter:{paperW:215.9,paperH:279.4,cols:3,rows:10,w:66.675,h:25.4,gapX:3.175,gapY:0,left:4.762,top:12.7},
    a4:{paperW:210,paperH:297,cols:3,rows:8,w:63.5,h:33.9,gapX:2.5,gapY:0,left:7.25,top:12.9}
  };
  const keys=['paperW','paperH','cols','rows','w','h','gapX','gapY','left','top','shiftX','shiftY'];
  const round=n=>Math.round(n*1000)/1000;
  function normalize(raw){
    const g={};
    for(const k of keys){ const v=String(raw[k]??'').trim();
      if(!/^-?\d+(?:\.\d{1,3})?$/.test(v)||!Number.isFinite(Number(v))) throw Error('Enter numbers with no more than three decimal places.');
      g[k]=Number(v);
    }
    if(g.paperW<70||g.paperH<100||g.paperW>350||g.paperH>455) throw Error('Paper must be 70–350 mm wide and 100–455 mm tall.');
    if(!Number.isInteger(g.cols)||!Number.isInteger(g.rows)||g.cols<1||g.rows<1||g.cols>12||g.rows>30||g.cols*g.rows>150) throw Error('Use 1–12 columns, 1–30 rows, and a maximum of 150 slots.');
    if(g.w<15||g.h<8||g.gapX<0||g.gapY<0||g.left<0||g.top<0) throw Error('Use labels at least 15 × 8 mm and nonnegative margins and gaps.');
    if(Math.abs(g.shiftX)>10||Math.abs(g.shiftY)>10) throw Error('Printer shifts must be between −10 and +10 mm.');
    if(round(g.left+g.w*g.cols+g.gapX*(g.cols-1))>g.paperW||round(g.top+g.h*g.rows+g.gapY*(g.rows-1))>g.paperH) throw Error('The grid runs past the paper. Reduce the label size, gaps, or margins.');
    return g;
  }
  function parseLabels(raw){
    if(raw.length>90000) throw Error('The label list exceeds 90,000 characters.');
    const out=[];
    for(const [i,l] of raw.replace(/\r\n?/g,'\n').split('\n').entries()){
      if(!l.trim()) continue;
      const split=l.trim().match(/^(.+?)\s+\|\s+(.*)$/);
      const a=(split?split[1]:l).trim(), b=(split?split[2]:'').trim();
      if(a.length>160||b.length>160) throw Error('Line '+(i+1)+' is too long. Use no more than 160 characters per line of label text.');
      if(/[\u0000-\u0008\u000b-\u001f\ufffe\uffff]/.test(a+b)) throw Error('Line '+(i+1)+' contains a non-printing character.');
      out.push({a,b,raw:l.trim()});
      if(out.length>250) throw Error('Use up to 250 labels at a time.');
    }
    return out;
  }
  function allocate(g,used,labels){
    let n=0;
    const slots=Array.from({length:g.cols*g.rows},(_,i)=>{
      const x=round(g.left+(i%g.cols)*(g.w+g.gapX)),y=round(g.top+Math.floor(i/g.cols)*(g.h+g.gapY));
      return {i,x,y,used:used.has(i),label:used.has(i)?null:(labels[n++]??null)};
    });
    const peeled=slots.filter(s=>s.used).length, placed=Math.min(n,labels.length);
    return {slots,peeled,placed,overflow:labels.slice(placed),vacant:slots.length-peeled-placed};
  }
  function typeset(label,g,measure){
    const pad=Math.min(3, g.h*.2, g.w*.12);
    const available=g.w-2*pad, room=g.h-2*pad;
    let size=Math.min(5.8,room/(label.b?2.05:1.15));
    const advance=Math.max(.0001,measure(label.a,700),label.b?measure(label.b,400)*.73:0);
    size=Math.min(size,available/advance);
    size=Math.floor(size*1000)/1000;
    const start=label.b?g.h/2-size*.13:g.h/2+size*.35;
    return {size,start,pad,inkWidth:advance*size,sub:size*.73,next:start+size*.98,small:size<1.94||(label.b&&size*.73<1.75)};
  }
  function placementSafety(g,s,t){
    const x=s.x+g.shiftX+t.pad,y=s.y+g.shiftY;
    return x>=0&&x+t.inkWidth<=g.paperW+.001&&y+t.start-t.size>=0&&y+(s.label.b?t.next+t.sub*.25:t.start+t.size*.25)<=g.paperH;
  }
  const PROJECT_MAX_BYTES=640*1024, PROJECT_FORMAT='labelwake-sheet';
  function project(data){
    if(!data||data.format!==PROJECT_FORMAT)throw Error('Choose a Labelwake project file (.labelwake.json).');
    if(data.version!==1)throw Error('This Labelwake project version is not supported.');
    const {preset,geometry,labels,peeledSlots}=data;
    const fixed=typeof preset==='string'&&Object.hasOwn(presets,preset)?presets[preset]:null;
    if(typeof preset!=='string'||(!fixed&&preset!=='custom')||!geometry||
       keys.some(k=>!Object.hasOwn(geometry,k)||typeof geometry[k]!=='number')||typeof labels!=='string')
      throw Error('The project is missing its sheet settings or label text.');
    const g=normalize(geometry);
    if(fixed&&Object.keys(fixed).some(k=>fixed[k]!==g[k]))throw Error('The project geometry does not match its preset.');
    parseLabels(labels);
    if(!Array.isArray(peeledSlots)||peeledSlots.length>g.cols*g.rows||
       peeledSlots.some(i=>!Number.isInteger(i)||i<1||i>g.cols*g.rows)||new Set(peeledSlots).size!==peeledSlots.length)
      throw Error('The project has invalid or repeated peeled slot numbers.');
    return {format:PROJECT_FORMAT,version:1,preset,geometry:g,peeledSlots:[...peeledSlots].sort((a,b)=>a-b),labels};
  }
  function writeProject(preset,geometry,used,labels){
    return JSON.stringify(project({format:PROJECT_FORMAT,version:1,preset,geometry,peeledSlots:[...used].map(i=>i+1),labels}),null,2)+'\n';
  }
  function readProject(text){
    let data;
    try {data=JSON.parse(text);}
    catch {throw Error('This file is not readable project JSON.');}
    return project(data);
  }
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  function labelMark(g,s,t,shifted){
    const x=round(s.x+t.pad+(shifted?g.shiftX:0)), y=s.y+(shifted?g.shiftY:0);
    const a='<text x="'+x+'" y="'+round(y+t.start)+'" font-size="'+t.size+'" font-weight="700" xml:space="preserve">'+esc(s.label.a)+'</text>';
    const b=s.label.b?'<text x="'+x+'" y="'+round(y+t.next)+'" font-size="'+round(t.sub)+'" font-weight="400" xml:space="preserve">'+esc(s.label.b)+'</text>':'';
    return a+b;
  }
  function artwork(g,slots,layouts,mode){
    const statics='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+g.paperW+' '+g.paperH+'" width="'+g.paperW+'mm" height="'+g.paperH+'mm" font-family="Arial, Liberation Sans, sans-serif" fill="#101018">';
    const cells=mode==='proof'?slots.map(s=>'<rect x="'+round(s.x+g.shiftX)+'" y="'+round(s.y+g.shiftY)+'" width="'+g.w+'" height="'+g.h+'" fill="none" stroke="#151518" stroke-width=".18"/>').join(''):'';
    let ruler='';
    if(mode==='proof'){
      const x1=(g.paperW-(g.paperW>=120?100:50))/2,y=Math.min(g.paperH-11,g.paperH*.8),len=g.paperW>=120?100:50,step=10;
      for(let a=0;a<=len;a+=step) ruler+='<path d="M'+round(x1+a)+' '+round(y-2)+'v4" stroke="#101018" stroke-width=".24"/>';
      ruler+='<path d="M'+round(x1)+' '+round(y)+'h'+len+'" stroke="#101018" stroke-width=".24"/><rect x="'+round(x1)+'" y="'+round(y+2.6)+'" width="'+len+'" height="6" fill="white"/><text x="'+round(x1+len/2)+'" y="'+round(y+6)+'" font-size="3" text-anchor="middle">'+len+' mm between end ticks · Actual size</text>';
    }
    return statics+(mode==='proof'?cells+ruler:slots.filter(s=>s.label).map(s=>labelMark(g,s,layouts.get(s.i),true)).join(''))+'</svg>';
  }
  return {presets,keys,round,normalize,parseLabels,allocate,typeset,placementSafety,esc,labelMark,artwork,PROJECT_MAX_BYTES,writeProject,readProject};
})();
if(typeof module!=='undefined') module.exports=LabelCore;
