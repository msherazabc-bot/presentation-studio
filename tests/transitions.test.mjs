import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanTransition,cleanTransitionSpeed,playSlideTransition} from '../public/studio/transitions.js';
import {createDeck,makeSlide,validateDeck} from '../public/studio/core.js';
import {exportHTML} from '../public/studio/renderer.js';
test('transition settings survive roundtrip and reject arbitrary effects',()=>{
 const deck=createDeck('Transitions',[{...makeSlide('One','Text'),transition:'fade',transitionSpeed:'slow'},{...makeSlide('Two','Text'),transition:'slide'}]);
 assert.deepEqual(validateDeck(deck).slides.map(s=>s.transition),['fade','slide']);
 assert.equal(validateDeck(deck).slides[0].transitionSpeed,'slow');assert.equal(cleanTransitionSpeed('invalid'),'normal');assert.equal(cleanTransitionSpeed(undefined),'normal');assert.equal(cleanTransition('script'),'none');assert.equal(cleanTransition(null),'none');
 const html=exportHTML(deck,'');assert.match(html,/data-transition="fade"/);assert.match(html,/data-transition="slide"/);assert.match(html,/data-transition-speed="slow"/);assert.match(html,/data-transition-speed="normal"/);assert.match(html,/const playSlideTransition=/);assert.doesNotThrow(()=>new Function(html.match(/<script>([\s\S]*?)<\/script>/)[1]));
});
test('transition direction, accessibility, cleanup and reduced motion',async()=>{
 const calls=[],durations=[];let removed=false,unwrapped=false,reduced=false;
 const animate=(frames,options)=>{calls.push(frames);durations.push(options.duration);return {finished:Promise.resolve()};};
 const article={replaceWith(){}};
 const wrapper={append(){},animate,parentNode:true,childNodes:[article],replaceWith(){unwrapped=true;}};
 const previous={classList:{add(){}},setAttribute(k,v){this[k]=v;},remove(){removed=true;},animate};
 const frame={animate,querySelector:()=>article,append(){},ownerDocument:{createElement:()=>wrapper,defaultView:{matchMedia:()=>({matches:reduced})}}};
 playSlideTransition(frame,previous,'slide',-1);assert.equal(calls[0][0].transform,'translateX(-100%)');assert.equal(calls[1][1].transform,'translateX(100%)');assert.equal(previous.inert,true);assert.equal(previous['aria-hidden'],'true');
 await new Promise(resolve=>setImmediate(resolve));assert.ok(removed&&unwrapped);
 calls.length=0;reduced=true;playSlideTransition(frame,previous,'fade');assert.equal(calls.length,0);
 reduced=false;playSlideTransition(frame,previous,'none');playSlideTransition(frame,null,'fade');assert.equal(calls.length,0);
 playSlideTransition(frame,previous,'fade');assert.equal(calls[1][1].opacity,0);assert.ok(durations.every(d=>d===450));durations.length=0;for(const speed of ['fast','slow','invalid'])playSlideTransition(frame,previous,'fade',1,speed);assert.deepEqual(durations,[250,250,900,900,450,450]);
});
