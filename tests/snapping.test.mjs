import test from 'node:test';
import assert from 'node:assert/strict';
import {snapFrame} from '../public/studio/snapping.js';
const f={x:31,y:21,w:20,h:10};
test('snaps both axes to nearest object anchors and reports guides',()=>{const result=snapFrame(f,[{x:30,y:20,w:40,h:30}],500,300);assert.equal(result.frame.x,30);assert.equal(result.frame.y,20);assert.deepEqual(result.guides,[{axis:'x',position:50},{axis:'y',position:20}]);assert.deepEqual(f,{x:31,y:21,w:20,h:10});});
test('slide centre and edges snap with a fixed six pixel threshold',()=>{assert.equal(snapFrame({x:41,y:13,w:20,h:10},[],500,300).frame.x,40);assert.equal(snapFrame({x:41,y:13,w:20,h:10},[],1000,600).frame.x,41);assert.equal(snapFrame({x:.8,y:13,w:20,h:10},[],500,300).frame.x,0);});
test('Alt bypass returns unmodified geometry and no guides',()=>{assert.deepEqual(snapFrame(f,[{x:30,y:20,w:40,h:30}],500,300,true),{frame:f,guides:[]});});
test('snapping never moves boxes beyond the slide and ignores distant targets',()=>{const frame={x:0,y:0,w:99,h:99};const result=snapFrame(frame,[{x:1,y:1,w:99,h:99}],500,300);assert.ok(result.frame.x>=0&&result.frame.x+result.frame.w<=100);assert.ok(result.frame.y>=0&&result.frame.y+result.frame.h<=100);assert.deepEqual(snapFrame({x:17,y:17,w:11,h:11},[],1000,1000).guides,[]);});
test('group bounds snap with unchanged width and height for rigid translation',()=>{const frame={x:20.5,y:15,w:30,h:40};const result=snapFrame(frame,[],500,300);assert.equal(result.frame.x,20);assert.equal(result.frame.w,30);assert.equal(result.frame.h,40);});
