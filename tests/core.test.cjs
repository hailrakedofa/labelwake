const assert=require('node:assert/strict'), test=require('node:test');
const C=require('../src/core.js');
const letter=(o={})=>C.normalize({...C.presets.letter,shiftX:0,shiftY:0,...o});
const labels=n=>Array.from({length:n},(_,i)=>({a:'Item '+(i+1),b:'',raw:'Item '+(i+1)}));
test('generic Letter and A4 both close within the sheet',()=>{
  for(const input of Object.values(C.presets)){
    const g=C.normalize({...input,shiftX:0,shiftY:0}), a=C.allocate(g,new Set(),[]);
    assert.equal(a.slots.length,g.cols*g.rows);
    assert.ok(a.slots.at(-1).x+g.w<=g.paperW+.000001);
    assert.ok(a.slots.at(-1).y+g.h<=g.paperH+.000001);
  }
});
test('reject missing, tiny, invalid-count, and edge overrun geometry',()=>{
  for(const val of [{left:''},{h:7.9},{rows:31},{cols:2.5},{w:80},{left:35},{top:27},{shiftY:-11},{paperW:215.9001}])assert.throws(()=>letter(val));
  assert.doesNotThrow(()=>letter({shiftX:-10}));
});
test('occupied slots neither consume labels nor expand counts',()=>{
  const a=C.allocate(letter(),new Set([0,1,2,4,7,10,13,16,19,999]),labels(12));
  assert.deepEqual([a.placed,a.peeled,a.vacant],[12,9,9]);
  assert.equal(a.slots[3].label.a,'Item 1');
  assert.equal(a.slots[20].label.a,'Item 12');
  assert.equal(a.slots[4].label,null);
});
test('overflow is a stable suffix of the entrance order',()=>{
  const a=C.allocate(letter(),new Set([0,1,2]),labels(31));
  assert.equal(a.placed,27);
  assert.deepEqual(a.overflow.map(x=>x.a),['Item 28','Item 29','Item 30','Item 31']);
});
test('repeated label strings remain separate placements',()=>{
  const a=C.allocate(letter(),new Set([1]),C.parseLabels('Tea\nTea\nTea'));
  assert.deepEqual(a.slots.filter(s=>s.label).map(s=>s.i),[0,2,3]);
  assert.equal(a.placed,3);
});
test('all peeled means no printed labels and all kept as overflow',()=>{
  const a=C.allocate(letter(),new Set(Array.from({length:30},(_,i)=>i)),labels(7));
  assert.deepEqual([a.placed,a.peeled,a.vacant,a.overflow.length],[0,30,0,7]);
});
test('parses CRLF, non-Latin and legitimate extra delimiters as plain text',()=>{
  assert.deepEqual(C.parseLabels('  \r\n TEA | Bin A \r\n Café | A | B\n茶|01\rLAST '),[
    {a:'TEA',b:'Bin A',raw:'TEA | Bin A'},{a:'Café',b:'A | B',raw:'Café | A | B'},{a:'茶|01',b:'',raw:'茶|01'},{a:'LAST',b:'',raw:'LAST'}
  ]);
});
test('invalid user lines never become partially printed work',()=>{
  assert.throws(()=>C.parseLabels('Tea\n'+'X'.repeat(161)),/Line 2/);
  assert.throws(()=>C.parseLabels(Array(251).fill('x').join('\n')),/250/);
  assert.throws(()=>C.parseLabels('Tea\u0007'),/non-printing/);
});
test('type fitting derives the limiting line, and unsafe shifts are detectable',()=>{
  const g=letter(), s=C.allocate(g,new Set(),[{a:'Long',b:'tiny'}]).slots[0];
  const n=C.typeset(s.label,g,(str,w)=>w===400?100:2);
  assert.ok(n.small&&n.sub<1.75);
  const m=C.typeset(s.label,g,()=>1);
  assert.ok(!m.small&&m.sub>1.75);
  assert.ok(C.placementSafety(g,s,m));
  assert.ok(!C.placementSafety(letter({shiftX:-10}),s,m));
});
test('print SVG never draws peeled slots, and treats text as text',()=>{
  const g=letter(), a=C.allocate(g,new Set([0]),C.parseLabels('A & B <large> | "17"'));
  const layout=new Map([[1,C.typeset(a.slots[1].label,g,()=>1)]]);
  const svg=C.artwork(g,a.slots,layout,'labels');
  assert.match(svg,/viewBox="0 0 215.9 279.4" width="215.9mm"/);
  assert.match(svg,/A &amp; B &lt;large&gt;/);
  assert.match(svg,/&quot;17&quot;/);
  assert.doesNotMatch(svg,/<rect|<large>/);
  assert.notEqual(svg,C.artwork({...g,shiftX:1.2},a.slots,layout,'labels'));
});
test('alignment proof draws each outline and exact tick-to-tick ruler',()=>{
  const g=letter(), a=C.allocate(g,new Set([0]),labels(1));
  const svg=C.artwork(g,a.slots,new Map(),'proof');
  assert.equal((svg.match(/<rect /g)||[]).length,31);
  assert.match(svg,/h100" stroke/);
  assert.doesNotMatch(svg,/Item 1/);
});
test('row-major placement against an independent nested-loop oracle',()=>{
  let state=6357;
  function pick(n){state=(state*1664525+1013904223)>>>0;return state%n;}
  for(let trial=0;trial<700;trial++){
    const cols=1+pick(5),rows=1+pick(9),g=letter({cols,rows,w:28,h:19,gapX:2,gapY:1,left:12,top:11});
    const used=new Set(Array.from({length:cols*rows},(_,i)=>i).filter(()=>pick(5)===1));
    const queue=labels(pick(61)),out=C.allocate(g,used,queue);
    let q=0;
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){
      const index=y*cols+x, slot=out.slots[index];
      assert.equal(slot.label,used.has(index)?null:(queue[q++]??null));
      assert.equal(slot.x,12+x*30);assert.equal(slot.y,11+y*20);
    }
    assert.equal(out.placed+out.peeled+out.vacant,rows*cols);
    assert.deepEqual(out.overflow,queue.slice(q));
  }
});

const projectText=(g=letter(),used=new Set([5,2]),labels='Café | Bin 2\n  Green Tea  \nKiwi')=>C.writeProject('custom',g,used,labels);
test('project round-trip keeps exact geometry, raw labels and sorted one-based marks',()=>{
  const g=letter({shiftX:-1.375,shiftY:.125}),raw='  Café | Bin 2  \n\nGreen Tea  ';
  const project=C.readProject(projectText(g,new Set([5,2]),raw));
  assert.deepEqual(project,{format:'labelwake-sheet',version:1,preset:'custom',geometry:g,peeledSlots:[3,6],labels:raw});
  assert.equal(projectText(project.geometry,new Set(project.peeledSlots.map(i=>i-1)),project.labels),projectText(g,new Set([5,2]),raw));
  assert.deepEqual(C.readProject(C.writeProject('a4',{...C.presets.a4,shiftX:-2,shiftY:1},new Set(),'' )).geometry,{...C.presets.a4,shiftX:-2,shiftY:1});
});
test('project files reject unknown formats and versions without guessing',()=>{
  for(const value of ['not JSON','null','[]','{"format":"other","version":1}','{"format":"labelwake-sheet","version":2}','{"format":"labelwake-sheet","version":"1"}'])
    assert.throws(()=>C.readProject(value),/JSON|project file|version/);
});
test('project files reject malformed labels, geometry, preset and peeled slots',()=>{
  const saved=JSON.parse(projectText());
  for(const patch of [
    {labels:null},{labels:4},{labels:'W'.repeat(161)},{labels:Array(251).fill('x').join('\n')},
    {geometry:null},{geometry:{...saved.geometry,w:''}},{geometry:{...saved.geometry,cols:99}},{geometry:{...saved.geometry,left:71}},
    {preset:'a4'},{preset:'constructor'},{preset:{toString:'invalid'}},
    {peeledSlots:'1'},{peeledSlots:[1,1]},{peeledSlots:[0]},{peeledSlots:[31]},{peeledSlots:[2.1]},{peeledSlots:['2']}
  ]) assert.throws(()=>C.readProject(JSON.stringify({...saved,...patch})));
});
test('project can keep every slot peeled, an empty list, and allow a nonprintable draft',()=>{
  const all=Array.from({length:30},(_,i)=>i),g=letter({shiftX:-10});
  const saved=C.readProject(projectText(g,new Set(all),''));
  assert.equal(saved.peeledSlots.length,30);
  assert.deepEqual([saved.peeledSlots[0],saved.peeledSlots.at(-1),saved.labels,saved.geometry.shiftX],[1,30,'',-10]);
  assert.equal(C.readProject(projectText(g,new Set([0]),'W'.repeat(125))).labels.length,125);
});
