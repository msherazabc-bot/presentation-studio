import {originalSlide} from './pptx-original.js';
import {openPptxZip,ZIP_LIMITS,abortCheck} from './pptx-zip.js';
import {createDeck,makeSlide,validateDeck} from './core.js';
const NS={p:['http://schemas.openxmlformats.org/presentationml/2006/main','http://purl.oclc.org/ooxml/presentationml/main'],a:['http://schemas.openxmlformats.org/drawingml/2006/main','http://purl.oclc.org/ooxml/drawingml/main'],r:['http://schemas.openxmlformats.org/officeDocument/2006/relationships','http://purl.oclc.org/ooxml/officeDocument/relationships'],rel:['http://schemas.openxmlformats.org/package/2006/relationships'],mc:['http://schemas.openxmlformats.org/markup-compatibility/2006']};
const children=node=>Array.from(node?.childNodes||[]).filter(n=>n.nodeType===1);
const is=(node,group,name)=>node?.localName===name&&NS[group].includes(node.namespaceURI);
const direct=(node,group,name)=>children(node).filter(n=>is(n,group,name));
function descendants(node,group,name){const result=[],stack=[node];while(stack.length){const n=stack.pop();if(is(n,group,name))result.push(n);stack.push(...children(n).reverse());}return result;}
const attr=(node,name)=>node?.getAttribute(name)||'';
const relId=(node,name='id')=>NS.r.map(ns=>node.getAttributeNS(ns,name)).find(Boolean)||'';
const relationType=(type,name)=>NS.r.some(ns=>type===ns+'/'+name);
export function resolvePart(base,target){
 let decoded;try{decoded=decodeURIComponent(target);}catch{throw Error('A PowerPoint relationship has an invalid target.');}
 if(!decoded||/[\\\x00-\x1f?#]/.test(decoded)||/^[A-Za-z][A-Za-z0-9+.-]*:/.test(decoded)||decoded.startsWith('//'))throw Error('A PowerPoint relationship has an unsafe target.');
 const parts=decoded.startsWith('/')?[]:base.split('/').slice(0,-1);for(const part of decoded.replace(/^\//,'').split('/')){if(part==='..'){if(!parts.length)throw Error('A relationship escapes the PowerPoint package.');parts.pop();}else if(part&&part!=='.')parts.push(part);}return parts.join('/');
}
function parseXML(bytes,name,Parser){
 let text;try{const utf16=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';text=new TextDecoder(utf16,{fatal:true}).decode(bytes);}catch{throw Error('Unreadable XML encoding in '+name);}
 if(/<!\s*(DOCTYPE|ENTITY)/i.test(text))throw Error('XML entities and document types are not supported.');
 if(!Parser)throw Error('This browser cannot read PowerPoint XML.');
 let doc;try{doc=new Parser().parseFromString(text,'application/xml');}catch{throw Error('Invalid PowerPoint XML in '+name);}
 if(!doc.documentElement||doc.getElementsByTagName('parsererror').length)throw Error('Invalid PowerPoint XML in '+name);
 let count=0;const stack=[[doc.documentElement,0]];while(stack.length){const [node,depth]=stack.pop();if(++count>50000||depth>80)throw Error('The PowerPoint XML is too complex to import.');for(const c of children(node))stack.push([c,depth+1]);}return doc.documentElement;
}
function textBody(body){return direct(body,'a','p').map(p=>children(p).map(n=>is(n,'a','br')?'\n':is(n,'a','r')||is(n,'a','fld')?direct(n,'a','t').map(t=>t.textContent).join(''):'').join('')).join('\n');}
function chunks(text,limit){if(!text)return [''];const result=[];while(text.length>limit){let end=text.lastIndexOf('\n',limit);if(end<Math.floor(limit/2))end=limit;if(/[\uD800-\uDBFF]/.test(text[end-1]))end--;result.push(text.slice(0,end));text=text.slice(end);}if(text)result.push(text);return result;}
function imageType(data){
 if(data.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>data[i]===v)&&String.fromCharCode(...data.slice(12,16))==='IHDR'){const v=new DataView(data.buffer,data.byteOffset,data.byteLength);return {mime:'image/png',width:v.getUint32(16),height:v.getUint32(20)};}
 if(data[0]===255&&data[1]===216){let p=2;while(p+9<data.length){if(data[p++]!==255)return null;while(data[p]===255)p++;const marker=data[p++];if(marker===0xda||marker===0xd9)return null;if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;const length=(data[p]<<8)|data[p+1];if(length<2||p+length>data.length)return null;if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker))return {mime:'image/jpeg',height:(data[p+3]<<8)|data[p+4],width:(data[p+5]<<8)|data[p+6]};p+=length;}}
 return null;
}
function dataURL(data,mime){let binary='';for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));return 'data:'+mime+';base64,'+btoa(binary);}
export async function inspectPptx(input,{filename='Presentation.pptx',signal,onProgress=()=>{},Parser=globalThis.DOMParser,scanOnly=false,selectedSlides,includeHidden=false,preserveLayout=false}={}){
 abortCheck(signal);const zip=openPptxZip(input);
 const xml=async name=>{abortCheck(signal);return parseXML(await zip.read(name,{signal,max:ZIP_LIMITS.xml}),name,Parser);};
 const relationships=async part=>{
  const slash=part.lastIndexOf('/'),name=part?part.slice(0,slash+1)+'_rels/'+part.slice(slash+1)+'.rels':'_rels/.rels',map=new Map();
  if(!zip.has(name))return map;const root=await xml(name);if(!is(root,'rel','Relationships'))throw Error('Invalid PowerPoint relationships.');
  for(const r of direct(root,'rel','Relationship')){const id=attr(r,'Id');if(!id||map.has(id))throw Error('Duplicate or missing PowerPoint relationship identifier.');map.set(id,{type:attr(r,'Type'),external:attr(r,'TargetMode')==='External',target:attr(r,'Target')});}return map;
 };
 const types=await xml('[Content_Types].xml');
 if(zip.names.some(n=>/vbaProject|activeX/i.test(n))||Array.from(types.childNodes).some(n=>/macroEnabled/i.test(n.getAttribute?.('ContentType')||'')))throw Error('Macro-enabled or ActiveX presentations are not supported. Save a standard .pptx copy.');
 const rootRels=await relationships(''),office=[...rootRels.values()].filter(r=>relationType(r.type,'officeDocument'));
 if(office.length!==1||office[0].external)throw Error('This file does not contain a supported PowerPoint presentation.');
 const main=resolvePart('',office[0].target),presentation=await xml(main);if(!is(presentation,'p','presentation'))throw Error('Choose a PowerPoint .pptx presentation.');
 const ids=direct(direct(presentation,'p','sldIdLst')[0],'p','sldId');if(!ids.length||ids.length>500)throw Error('This importer supports 1–500 source slides for selection.');
 if(selectedSlides!==undefined&&(!Array.isArray(selectedSlides)||!selectedSlides.length||selectedSlides.length>60||new Set(selectedSlides).size!==selectedSlides.length||selectedSlides.some(n=>!Number.isInteger(n)||n<1||n>ids.length)))throw Error('Select 1–60 source slides.');
 if(!scanOnly&&selectedSlides===undefined&&ids.length>60)throw Error('Select 1–60 slides from this PowerPoint first.');
 const catalog=[],skipped=[],imageCache=new Map();
 const mainRels=await relationships(main),slides=[],reports=[],globalWarnings=[{code:'rebuilt-design',message:'Original positioning, fonts, colours, bullets, cropping and effects are not reproduced. Content is rebuilt into editable Studio layouts.'},{code:'master-content',message:'Slide master, layout and background artwork/text are not imported. Compare the result with your original PowerPoint.'}];
 const inheritedParts=zip.names.filter(n=>/^ppt\/(slideMasters|slideLayouts|theme)\//.test(n)&&n.endsWith('.xml')).length;
 const size=direct(presentation,'p','sldSz')[0],width=Number(attr(size,'cx')),height=Number(attr(size,'cy'));if(width&&height&&Math.abs(width/height-16/9)>.02)globalWarnings.push({code:'aspect-ratio',message:'The source uses a different aspect ratio. Studio currently maps its layout onto a 16:9 slide; compare proportions with the original.'});
 if(preserveLayout){globalWarnings.splice(0,2,{code:'original-layout',message:'No Studio template is applied. Positions, text runs, bullets, supported pictures and layout artwork are preserved. Fonts unavailable on this device use a fallback; complex effects and unsupported objects are listed below.'});}
 if(preserveLayout&&(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0))throw Error('The PowerPoint slide dimensions are invalid.');
 const seenSlides=new Set();let embeddedTotal=0,totalPixels=0;
 for(let index=0;index<ids.length;index++){
  abortCheck(signal);onProgress(index,ids.length);await new Promise(resolve=>setTimeout(resolve,0));abortCheck(signal);
  const relation=mainRels.get(relId(ids[index]));if(!relation||relation.external||!relationType(relation.type,'slide'))throw Error('Slide '+(index+1)+' has no valid package relationship.');
  const part=resolvePart(main,relation.target);if(seenSlides.has(part))throw Error('Duplicate slide references are not supported.');seenSlides.add(part);
  const root=await xml(part);if(!is(root,'p','sld'))throw Error('Invalid slide part.');const hidden=['0','false'].includes(attr(root,'show'));
  const previewTitle=descendants(root,'p','sp').map(node=>{const ph=descendants(node,'p','ph')[0];return ['title','ctrTitle'].includes(attr(ph,'type'))?textBody(direct(node,'p','txBody')[0]):'';}).find(Boolean)||'Slide '+(index+1);
  if(scanOnly){catalog.push({sourceSlide:index+1,title:previewTitle.slice(0,300),hidden,text:descendants(root,'p','txBody').map(textBody).join('\n').slice(0,1500),pictures:descendants(root,'p','pic').length});continue;}
  if((selectedSlides&&!selectedSlides.includes(index+1))||(hidden&&!includeHidden)){skipped.push({sourceSlide:index+1,hidden});continue;}
  const rels=await relationships(part),warnings=[],warn=(code,message)=>{if(!warnings.some(w=>w.code===code))warnings.push({code,message});};
  const report={sourceSlide:index+1,title:'',textCharacters:0,notesCharacters:0,picturesFound:0,picturesImported:0,tables:0,charts:0,groups:0,outputSlides:[],warnings};
  const textBlocks=[],pictures=[];let title='';
  async function walk(container){for(const node of children(container)){
   abortCheck(signal);
   if(is(node,'p','sp')){
    const body=direct(node,'p','txBody')[0],value=body?textBody(body):'',placeholder=descendants(node,'p','ph')[0];
    if(value){if(!title&&['title','ctrTitle'].includes(attr(placeholder,'type')))title=value;else textBlocks.push(value);}
    if(!value)warn('drawing-shapes','Non-text drawing shapes or empty placeholders are not recreated.');
   }else if(is(node,'p','pic')){
    report.picturesFound++;const blip=descendants(node,'a','blip')[0],id=blip?relId(blip,'embed'):'',r=rels.get(id);
    if(!r||r.external||!relationType(r.type,'image')){warn('external-image','A linked or unsupported picture is not imported; no external file was fetched.');continue;}
    const path=resolvePart(part,r.target);if(!zip.has(path)){warn('missing-image','An embedded picture is missing from the package.');continue;}
    const cached=imageCache.get(path);const bytes=cached?.bytes||await zip.read(path,{signal}),image=cached?.image||imageType(bytes);
    if(!image){warn('image-format','Only embedded PNG and JPEG pictures are imported. Other picture formats need manual replacement.');continue;}
    if(bytes.length>1_349_000||!image.width||!image.height||image.width>16000||image.height>16000||image.width*image.height>32_000_000){warn('image-size','A picture exceeds the supported byte or pixel limits and needs manual replacement.');continue;}
    if(!cached&&totalPixels+image.width*image.height>32_000_000){warn('total-image-pixels','The combined picture pixel limit was reached. Remaining pictures need manual replacement.');continue;}
    if(!cached&&typeof globalThis.createImageBitmap==='function'){try{const bitmap=await createImageBitmap(new Blob([bytes],{type:image.mime}));const matches=bitmap.width*bitmap.height===image.width*image.height&&bitmap.width<=16000&&bitmap.height<=16000;bitmap.close();if(!matches)throw Error('Unexpected raster size');}catch{warn('image-decode','A picture could not be decoded and needs manual replacement.');continue;}}
    if(!cached)totalPixels+=image.width*image.height;
    if(!cached&&embeddedTotal+bytes.length>20_000_000)throw Error('Imported pictures exceed the 20 MB workspace import limit. Split the source file.');if(!cached)embeddedTotal+=bytes.length;
    if(!cached)imageCache.set(path,{bytes,image,src:dataURL(bytes,image.mime)});
    const alt=attr(descendants(node,'p','cNvPr')[0],'descr');if(alt.length>300)warn('long-image-description','An image description exceeds 300 characters and has been shortened; review it against the original.');
    pictures.push({src:imageCache.get(path).src,alt:alt.slice(0,300)});report.picturesImported++;
   }else if(is(node,'p','grpSp')){report.groups++;warn('groups','Grouped objects are flattened into text and separate pictures; their positioning is not retained.');await walk(node);
   }else if(is(node,'p','graphicFrame')){
    const tables=descendants(node,'a','tbl');if(tables.length){for(const table of tables){report.tables++;const rows=direct(table,'a','tr').map(row=>direct(row,'a','tc').map(cell=>textBody(direct(cell,'a','txBody')[0])).join('\t'));textBlocks.push(rows.join('\n'));}warn('tables','Table text is imported as rows separated by line breaks and cells separated by tabs. Cell layout, merges and styling are not retained.');}
    else {const chart=Array.from(node.getElementsByTagNameNS('*','chart')).length;report.charts+=chart;warn(chart?'charts':'graphics',chart?'Charts are not converted. Their data and rendering need manual recreation.':'SmartArt, diagrams or other graphic objects need manual recreation.');}
   }else if(is(node,'mc','AlternateContent'))warn('alternate-content','An alternate-format object is not converted. Check the original slide for content requiring manual recreation.');
   else if(is(node,'p','cxnSp'))warn('connectors','Connectors and drawing lines are not recreated.');
   else if(!['nvGrpSpPr','grpSpPr','extLst'].includes(node.localName))warn('other-object','An unsupported slide object needs manual review.');
  }}
  const tree=direct(direct(root,'p','cSld')[0],'p','spTree')[0];if(!tree)throw Error('Slide '+(index+1)+' has no shape tree.');await walk(tree);
  if(descendants(root,'p','timing').length||descendants(root,'p','transition').length)warn('motion','Animations and transitions are not imported.');
  if(descendants(root,'a','hlinkClick').length||descendants(root,'a','hlinkMouseOver').length)warn('hyperlinks','Hyperlink labels remain as text; clickable links are not imported.');
  if(attr(root,'show')==='0'||attr(root,'show')==='false')warn('hidden-slide','This source slide was hidden. The imported copy will be visible.');
  if(descendants(root,'mc','AlternateContent').length)warn('alternate-content','Alternate-format content is not reproduced faithfully; compare it with the source.');
  for(const r of rels.values())if(/\/(audio|video|media|oleObject|package|control|comments|comment)\b/.test(r.type))warn('attachments','Audio, video, embedded files or comments are not imported.');
  let notes='';const notesRels=[...rels.values()].filter(r=>relationType(r.type,'notesSlide'));if(notesRels.length>1)throw Error('A slide has ambiguous speaker notes.');
  if(notesRels[0]){
   if(notesRels[0].external)warn('external-notes','Linked speaker notes are not imported.');else{
    const noteRoot=await xml(resolvePart(part,notesRels[0].target)),values=[];if(!is(noteRoot,'p','notes'))throw Error('Invalid speaker notes part.');
    if(descendants(noteRoot,'p','pic').length||descendants(noteRoot,'p','graphicFrame').length)warn('notes-artwork','Speaker-note text is imported, but artwork in the notes page is not.');
    for(const shape of descendants(noteRoot,'p','sp')){const kind=attr(descendants(shape,'p','ph')[0],'type');if(['sldImg','sldNum','dt','hdr','ftr'].includes(kind))continue;const b=direct(shape,'p','txBody')[0];if(b)values.push(textBody(b));}notes=values.join('\n\n');
   }
  }
  if(preserveLayout){
   const cache=new Map([[part,{root,rels,part}]]),load=async name=>{if(!cache.has(name))cache.set(name,{root:await xml(name),rels:await relationships(name),part:name});return cache.get(name);};
   const image=async path=>{if(imageCache.has(path))return imageCache.get(path).src;if(!zip.has(path))return null;const bytes=await zip.read(path,{signal}),info=imageType(bytes);if(!info||bytes.length>1349000||!info.width||!info.height||info.width*info.height>32000000)return null;if(embeddedTotal+bytes.length>20000000||totalPixels+info.width*info.height>32000000)throw Error('Imported images exceed the workspace limit.');embeddedTotal+=bytes.length;totalPixels+=info.width*info.height;const src=dataURL(bytes,info.mime);imageCache.set(path,{src,bytes,image:info});return src;};
   for(let j=warnings.length-1;j>=0;j--)if(['drawing-shapes','groups','connectors','tables'].includes(warnings[j].code))warnings.splice(j,1);
   const original=await originalSlide({root,part,load,resolve:resolvePart,image,width,height,warn});
   if(descendants(root,'p','fade').length&&!descendants(root,'p','timing').length){for(let j=warnings.length-1;j>=0;j--)if(['motion','alternate-content'].includes(warnings[j].code))warnings.splice(j,1);original.animation='fade';}const s={...makeSlide(),...original,notes};slides.push(s);report.title=s.title||'Slide '+(index+1);report.outputSlides=[slides.length];report.textCharacters=[s.title,s.body,...s.textBoxes.map(b=>b.text)].join('').length;report.notesCharacters=notes.length;report.picturesImported=s.images.length;reports.push(report);continue;
  }
  const extractedTitle=title;if(!title)title='Slide '+(index+1);const fullTitle=title;
  if(title.length>300){textBlocks.unshift(title);title='Slide '+(index+1);warn('long-title','A long title was moved into the body in full. A short source-slide label is used as the headline.');}
  const body=textBlocks.join('\n\n'),bodies=chunks(body,6000),noteChunks=chunks(notes,10000),count=Math.max(bodies.length,noteChunks.length,Math.ceil(pictures.length/20),1);
  report.title=title;report.textCharacters=(fullTitle.length>300?0:extractedTitle.length)+body.length;report.notesCharacters=notes.length;
  if(count>1)warn('continuations','Extra text, notes or more than 20 pictures become adjacent continuation slides. Source slide order is retained, but slide count changes.');
  if(slides.length+count>60)throw Error('Preserving this content would exceed 60 Studio slides. Split the source PowerPoint into smaller files; nothing has been added.');
  for(let n=0;n<count;n++){const s=makeSlide(n===0?title:'Slide '+(index+1)+' · continuation '+(n+1),bodies[n]||'','split');s.eyebrow='IMPORTED / SOURCE SLIDE '+(index+1);s.notes=noteChunks[n]||'';s.images=pictures.slice(n*20,(n+1)*20);s.image=null;if(s.images.length)s.layout='gallery';slides.push(s);report.outputSlides.push(slides.length);}
  reports.push(report);onProgress(index+1,ids.length);
 }
 abortCheck(signal);if(scanOnly)return {filename,slides:catalog};if(!slides.length)throw Error('No visible slides selected. Select slides and explicitly include hidden slides if needed.');const title=String(filename).replace(/\.pptx$/i,'')||'Imported presentation';
 if(title.length>160)globalWarnings.push({code:'filename-length',message:'The project name uses the first 160 characters of the filename.'});
 const deck=validateDeck(createDeck(title.slice(0,160),slides));
 return {deck,report:{format:'presentation-studio-pptx-report',version:1,filename,sourceSlides:ids.length,skipped,uniqueImageParts:imageCache.size,outputSlides:slides.length,inheritedParts,warnings:globalWarnings,slides:reports}};
}
