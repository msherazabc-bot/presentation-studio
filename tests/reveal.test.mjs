import test from 'node:test';
import assert from 'node:assert/strict';
import {createRevealController} from '../public/studio/reveal.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {renderSlide,exportHTML} from '../public/studio/renderer.js';
import {cleanObjectAnimation} from '../public/studio/object-animation.js';
const setting={effect:'none',speed:'normal',delay:0,trigger:'click',reveal:'items',order:2};
function element(text='',children=[]){const attrs=new Map(),classes=new Set();return {textContent:text,dataset:{},children,classes,setAttribute(k,v){attrs.set(k,v);},getAttribute(k){return attrs.get(k);},removeAttribute(k){attrs.delete(k);},classList:{add(k){classes.add(k);},toggle(k,on){on?classes.add(k):classes.delete(k);}},querySelectorAll(){return children;}};}
function box(mode,order,children=[]){const el=element('text',children);el.dataset={revealMode:mode,revealOrder:String(order)};el.setAttribute('data-object-motion','fade');el.setAttribute('data-motion-speed','slow');return el;}
test('reveals advance one item, preserve geometry, reverse and stop at boundaries',()=>{
 const a=element('first bullet'),b=element('second bullet'),whole=box('box',1),list=box('items',2,[a,b]),root={querySelectorAll:()=>[list,whole]};
 const c=createRevealController(root);assert.equal(c.total,3);assert.equal(c.previous(),false);assert.ok(a.classes.has('reveal-pending'));
 c.next();assert.ok(!whole.classes.has('reveal-pending'));assert.ok(a.classes.has('reveal-pending'));
 c.next();assert.ok(!a.classes.has('reveal-pending'));assert.ok(b.classes.has('reveal-pending'));assert.equal(a.getAttribute('aria-hidden'),'false');
 c.previous();assert.ok(a.classes.has('reveal-pending'));c.next();c.next();assert.equal(c.next(),false);assert.equal(c.count,3);
 const revisit=createRevealController(root);assert.equal(revisit.count,0);assert.equal(a.getAttribute('data-object-motion'),'fade');assert.equal(createRevealController(root,Infinity).count,3);
});
test('empty paragraph items are skipped and empty boxes have one reveal',()=>{
 const first=box('items',1,[element(''),element('Visible')]),second=box('items',1);const c=createRevealController({querySelectorAll:()=>[first,second]});assert.equal(c.total,2);
});
test('click reveal without a visual effect persists and rejects unsupported metadata',()=>{
 const s=makeSlide('Heading','First\nSecond');s.bodyAnimation=setting;
 assert.deepEqual(validateDeck(createDeck('Reveal',[s])).slides[0].bodyAnimation,setting);
 assert.equal(cleanObjectAnimation({effect:'none',trigger:'script'}),undefined);
 assert.deepEqual(cleanObjectAnimation({...setting,order:Infinity,reveal:'bad'}),{...setting,order:1,reveal:'box'});
});
test('rich lines and bullets reveal in presentation, static/editor exports keep all content',()=>{
 const s=makeSlide('Heading','First\nSecond');s.bodyAnimation=setting;s.bodyRich={text:s.body,ranges:[{start:0,end:5,style:{bold:true}}]};
 const html=renderSlide(s,'signal',0,1,{animate:true});assert.match(html,/data-reveal-mode="items"/);assert.equal((html.match(/data-reveal-line/g)||[]).length,2);assert.match(html,/rich-run/);
 for(const options of [{},{editable:true}])assert.doesNotMatch(renderSlide(s,'signal',0,1,options),/data-reveal-mode|reveal-pending/);
 s.bodyStyle={list:'numbered'};assert.equal((renderSlide(s,'signal',0,1,{animate:true}).match(/<li>/g)||[]).length,2);
 const exported=exportHTML(createDeck('Reveal',[s]),'');assert.match(exported,/createRevealController/);assert.match(exported,/Reveal next item/);assert.match(exported,/keydown/);
});

test('offline navigation consumes reveals before advancing and restores previous slide fully',async()=>{
 const {exportPresentationRuntime}=await import('../public/studio/reveal.js');
 const list=box('items',1,[element('One'),element('Two')]);
 const slides=[{...element(),querySelectorAll:()=>[list]},{...element(),querySelectorAll:()=>[]}];
 const controls=Object.fromEntries(['prev','next','count','announcement','full','slide-agenda','agenda-return'].map(id=>[id,element()]));const handlers={};
 const doc={querySelector:q=>controls[q.slice(1)],querySelectorAll:()=>slides,getElementById:id=>controls[id],addEventListener:(type,fn)=>{handlers[type]=fn;}};
 const {bindAgenda}=await import('../public/studio/renderer.js');
 controls['slide-agenda'].parentElement={focus(){}};
 new Function('document','createRevealController','bindAgenda',`(${exportPresentationRuntime.toString()})()`)(doc,createRevealController,bindAgenda);
 assert.equal(controls.count.textContent,'1 / 2 · Reveal 0 / 2');assert.equal(controls.prev.disabled,true);
 controls.next.onclick();assert.equal(controls.count.textContent,'1 / 2 · Reveal 1 / 2');
 controls.next.onclick();assert.equal(controls.count.textContent,'1 / 2 · Reveal 2 / 2');
 controls.next.onclick();assert.equal(controls.count.textContent,'2 / 2');assert.equal(controls.next.disabled,true);
 controls.prev.onclick();assert.equal(controls.count.textContent,'1 / 2 · Reveal 2 / 2');
 controls.prev.onclick();assert.equal(controls.count.textContent,'1 / 2 · Reveal 1 / 2');
 const key=k=>handlers.keydown({key:k,target:{closest:()=>null},preventDefault(){}});
 key('Home');assert.equal(controls.count.textContent,'1 / 2 · Reveal 0 / 2');
 key(' ');assert.equal(controls.count.textContent,'1 / 2 · Reveal 1 / 2');
 controls['slide-agenda'].value='1';controls['slide-agenda'].onchange();
 assert.equal(controls.count.textContent,'2 / 2');
 controls['agenda-return'].onclick();
 assert.equal(controls.count.textContent,'1 / 2 · Reveal 1 / 2');
 assert.equal(controls['agenda-return'].hidden,true);
 key('End');assert.equal(controls.count.textContent,'2 / 2');
});
