import test from 'node:test';
import {execFileSync} from 'node:child_process';
test('browser entry module links with all deployed named exports',()=>{
 // Link without evaluating: catches missing exports before any DOM code runs.
 execFileSync(process.execPath,['--experimental-vm-modules','--input-type=module','-e',`
  import {SourceTextModule} from 'node:vm';
  import {readFileSync} from 'node:fs';
  const modules=new Map();
  function load(url){if(!modules.has(url))modules.set(url,new SourceTextModule(readFileSync(new URL(url),'utf8'),{identifier:url}));return modules.get(url);}
  const root=load(${JSON.stringify(new URL('../public/studio/app.js',import.meta.url).href)});
  await root.link((specifier,parent)=>load(new URL(specifier,parent.identifier).href));
 `],{stdio:'pipe'});
});
