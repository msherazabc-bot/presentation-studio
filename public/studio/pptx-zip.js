// Small, bounded ZIP reader for local .pptx inspection. No URL fetches or writes.
export const ZIP_LIMITS={file:25_000_000,entries:5000,entry:12_000_000,total:100_000_000,xml:2_000_000};
export function abortCheck(signal){if(signal?.aborted)throw new DOMException('PowerPoint import cancelled.','AbortError');}
const bad=message=>{throw new Error(message||'This PowerPoint archive is damaged or unsupported.');};
const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export function crc32(data){let crc=0xffffffff;for(const value of data)crc=table[(crc^value)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
export function openPptxZip(input){
 const data=input instanceof Uint8Array?input:new Uint8Array(input);
 if(data.length>ZIP_LIMITS.file)bad('Choose a PowerPoint smaller than 25 MB.');
 if(data.length<22||data[0]!==80||data[1]!==75)bad('Choose an unencrypted .pptx file. Older .ppt and password-protected files are not supported.');
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength),u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
 let end=-1;for(let p=data.length-22;p>=Math.max(0,data.length-65557);p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===data.length){end=p;break;}
 if(end<0)bad();
 const count=u16(end+10),directory=u32(end+16),size=u32(end+12);
 if(u16(end+4)||u16(end+6)||count!==u16(end+8)||count===65535||directory===0xffffffff||size===0xffffffff)bad('Multi-part and ZIP64 PowerPoints are not supported.');
 if(count>ZIP_LIMITS.entries||directory+size!==end)bad('This PowerPoint archive exceeds the supported structure limits.');
 const entries=new Map(),ranges=[];let p=directory,total=0;
 for(let i=0;i<count;i++){
  if(p+46>end||u32(p)!==0x02014b50)bad();
  const flags=u16(p+8),method=u16(p+10),checksum=u32(p+16),compressed=u32(p+20),length=u32(p+24),nameLength=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42);
  if(p+46+nameLength+extra+comment>end||u16(p+34)||offset+30>directory)bad();
  if(flags&0x41)bad('Encrypted PowerPoints are not supported. Save an unencrypted .pptx copy first.');
  if(![0,8].includes(method)||length>ZIP_LIMITS.entry||length===0xffffffff||compressed===0xffffffff)bad('An archive part uses unsupported compression or exceeds 12 MB.');
  total+=length;if(total>ZIP_LIMITS.total)bad('This PowerPoint expands beyond the 100 MB import limit.');
  let name;try{name=new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(p+46,p+46+nameLength));}catch{bad('An archive filename could not be read.');}
  if(!name||name.startsWith('/')||name.includes('\\')||/[\x00-\x1f]/.test(name)||name.split('/').some(x=>x==='.'||x==='..')||entries.has(name))bad('The archive contains an ambiguous or unsafe part name.');
  if(u32(offset)!==0x04034b50||u16(offset+6)!==flags||u16(offset+8)!==method)bad();
  const localName=u16(offset+26),start=offset+30+localName+u16(offset+28),finish=start+compressed;
  if(start>directory||finish>directory||localName!==nameLength)bad();
  for(let n=0;n<nameLength;n++)if(data[offset+30+n]!==data[p+46+n])bad();
  if(!(flags&8)&&(u32(offset+14)!==checksum||u32(offset+18)!==compressed||u32(offset+22)!==length))bad();
  ranges.push([offset,finish]);entries.set(name,{start,finish,length,method,checksum});p+=46+nameLength+extra+comment;
 }
 if(p!==end)bad();ranges.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)if(ranges[i][0]<ranges[i-1][1])bad('Archive parts overlap.');
 return {names:[...entries.keys()],has:name=>entries.has(name),async read(name,{signal,max=ZIP_LIMITS.entry}={}){
  abortCheck(signal);const entry=entries.get(name);if(!entry)bad('A required PowerPoint part is missing: '+name);
  if(entry.length>max)bad('A PowerPoint part exceeds the supported size: '+name);
  const compressed=data.subarray(entry.start,entry.finish);let result;
  if(entry.method===0){if(compressed.length!==entry.length)bad();result=compressed.slice();}
  else{
   let stream;try{stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));}catch{bad('This browser cannot decompress PowerPoint files. Try a current browser.');}
   const reader=stream.getReader(),chunks=[];let size=0;
   try{while(true){abortCheck(signal);const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>entry.length||size>max)bad('An archive part expanded beyond its declared size.');chunks.push(part.value);}result=new Uint8Array(size);let at=0;for(const chunk of chunks){result.set(chunk,at);at+=chunk.length;}}
   finally{await reader.cancel().catch(()=>{});}
  }
  abortCheck(signal);if(result.length!==entry.length||crc32(result)!==entry.checksum)bad('A PowerPoint part failed its integrity check: '+name);return result;
 }};
}
