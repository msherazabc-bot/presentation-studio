import {companyFontCSS,companyFontFamily} from '../../public/studio/company-font.js';
import {jsPDF} from 'jspdf';
import pptxgen from 'pptxgenjs';
import {toPng} from 'html-to-image';

const W=1280,H=720;
const textSelector='.slide-title,.slide-body:not(.slide-list-body),.slide-list li,.slide-eyebrow,h2,.slide-card p,.comparison-half p,.timeline-step p,.metric strong,.metric p,.card-index,.timeline-dot,.slide-gallery figcaption,.slide-footer>span';
function hex(css){const c=document.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d');ctx.fillStyle=css;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3).map(n=>n.toString(16).padStart(2,'0')).join('');}
function imageBox(img){const c=document.createElement('canvas'),rect=img.getBoundingClientRect(),style=getComputedStyle(img);c.width=Math.max(1,Math.round(rect.width));c.height=Math.max(1,Math.round(rect.height));const ctx=c.getContext('2d');let scale=style.objectFit==='cover'?Math.max(c.width/img.naturalWidth,c.height/img.naturalHeight):Math.min(c.width/img.naturalWidth,c.height/img.naturalHeight);const w=img.naturalWidth*scale,h=img.naturalHeight*scale,pos=style.objectPosition.split(' ').map(x=>parseFloat(x)/100);ctx.drawImage(img,(c.width-w)*(Number.isFinite(pos[0])?pos[0]:.5),(c.height-h)*(Number.isFinite(pos[1])?pos[1]:.5),w,h);return c.toDataURL('image/png');}
async function capture(frame,fontCSS){return toPng(frame,{width:W,height:H,pixelRatio:1.5,skipFonts:true,fontEmbedCSS:fontCSS,cacheBust:false,style:{visibility:'visible',opacity:'1'}});}
function formattedRuns(element){
 const runs=[];function walk(n){if(n.nodeType===3){if(!n.textContent)return;const c=getComputedStyle(n.parentElement);runs.push({text:n.textContent,options:{fontSize:parseFloat(c.fontSize)*.75,fontFace:c.fontFamily.split(',')[0].replace(/["']/g,''),color:hex(c.color),...(n.parentElement.closest('.rich-run')?.style.backgroundColor&&n.parentElement.closest('.rich-run').style.backgroundColor!=='transparent'?{highlight:hex(n.parentElement.closest('.rich-run').style.backgroundColor)}:{}),bold:Number(c.fontWeight)>=600,italic:c.fontStyle==='italic',underline:{style:c.textDecorationLine.includes('underline')?'sng':'none'}}});}else if(n.nodeType===1){if(n.matches('.source-bullet'))return;if(n.tagName==='BR')runs.push({text:'\n'});else n.childNodes.forEach(walk);}}element.childNodes.forEach(walk);return runs;
}
export async function exportDocument({deck,renderSlide,format,onProgress=()=>{},signal}){
 const host=document.createElement('div');host.style.cssText='position:fixed;left:-20000px;top:0;width:1280px;pointer-events:none';host.inert=true;host.setAttribute('aria-hidden','true');document.body.append(host);
 const pdf=format==='pdf'?new jsPDF({orientation:'landscape',unit:'pt',format:[960,540],compress:true}):null;
 const pptx=format==='pptx'?new pptxgen():null;if(pptx){pptx.layout='LAYOUT_WIDE';pptx.title=deck.title;pptx.author='Presentation Studio';pptx.subject='Editable text and images; decorative design is flattened. Speaker notes omitted.';}
 try{
  if(deck.brand?.fontAsset)await document.fonts.load(`16px "${companyFontFamily(deck.brand.fontAsset)}"`);await document.fonts?.ready;
  for(let i=0;i<deck.slides.length;i++){
   if(signal?.aborted)throw new DOMException('Export cancelled','AbortError');onProgress(i,deck.slides.length);
   host.innerHTML=`<div class="slide-frame" style="position:relative;width:1280px;height:720px;container-type:inline-size">${renderSlide(deck.slides[i],deck.theme,i,deck.slides.length,{deckTitle:deck.title,brand:deck.brand})}</div>`;
   const frame=host.firstElementChild;await Promise.all([...frame.querySelectorAll('img')].map(img=>img.decode()));
   if(pdf){if(i)pdf.addPage([960,540],'landscape');pdf.addImage(await capture(frame,companyFontCSS(deck.brand?.fontAsset)),'PNG',0,0,960,540,undefined,'FAST');}
   else if(deck.slides[i].layout==='original'&&deck.slides[i].sourceDesign){
    const slide=pptx.addSlide(),base=frame.getBoundingClientRect(),texts=[...frame.querySelectorAll('.source-paragraph')],pics=[...frame.querySelectorAll('.source-image')],objects=[];
    for(const p of texts){const r=p.getBoundingClientRect(),cs=getComputedStyle(p),pad=parseFloat(cs.paddingLeft)||0,parts=formattedRuns(p);
     const marker=p.querySelector('.source-bullet');if(marker)parts.unshift({text:marker.textContent+' ',options:{color:hex(getComputedStyle(marker).color)}});
     objects.push({layer:Number(p.closest('[data-layer]')?.dataset.layer)||2,draw:()=>slide.addText(parts,{x:(r.left-base.left)/96+(marker?0:pad/96),y:(r.top-base.top)/96,w:Math.max(.02,(r.width-(marker?0:pad))/96),h:Math.max(.05,r.height/96),fontSize:parseFloat(cs.fontSize)*.75,align:['center','right'].includes(cs.textAlign)?cs.textAlign:'left',margin:0,vertAnchor:'mid',breakLine:false,fit:'shrink',paraSpaceAfter:0})});
    }
    for(const pic of pics){const r=pic.getBoundingClientRect(),data=await toPng(pic,{pixelRatio:2,skipFonts:true,cacheBust:false});objects.push({layer:Number(pic.dataset.layer)||2,draw:()=>slide.addImage({data,x:(r.left-base.left)/96,y:(r.top-base.top)/96,w:r.width/96,h:r.height/96})});}
    frame.querySelectorAll('.source-text,.source-image').forEach(el=>el.style.opacity='0');slide.addImage({data:await capture(frame,companyFontCSS(deck.brand?.fontAsset)),x:0,y:0,w:13.333333,h:7.5});objects.sort((a,b)=>a.layer-b.layer).forEach(o=>o.draw());
   }
   else{
    const slide=pptx.addSlide(),base=frame.getBoundingClientRect(),nodes=[...frame.querySelectorAll(textSelector)].filter(n=>!n.closest('.text-placeholder')),images=[...frame.querySelectorAll('img')];
    const texts=nodes.map(n=>{const r=n.getBoundingClientRect(),cs=getComputedStyle(n),isList=n.matches('.slide-list li'),indent=isList?parseFloat(cs.fontSize)*.75*1.2:0;return {layer:Number(n.closest('[data-layer]')?.dataset.layer)||2,text:n.querySelector('.rich-run')?formattedRuns(n):n.innerText,options:{x:(r.left-base.left)/96-indent/72,y:(r.top-base.top)/96,w:Math.max(.02,r.width/96+indent/72),h:Math.max(.05,r.height/96+.04),fontSize:parseFloat(cs.fontSize)*.75,fontFace:deck.brand?.fontAsset?.family||cs.fontFamily.split(',')[0].replace(/["']/g,''),bold:Number(cs.fontWeight)>=600,italic:['italic','oblique'].includes(cs.fontStyle),underline:{style:cs.textDecorationLine.includes('underline')?'sng':'none'},align:['center','right'].includes(cs.textAlign)?cs.textAlign:'left',color:hex(cs.color),...(isList?{bullet:n.parentElement.tagName==='OL'?{type:'number',numberType:'arabicPeriod',numberStartAt:[...n.parentElement.children].indexOf(n)+1,indent}:{type:'bullet',indent}}:{}),...(Number.isFinite(parseFloat(cs.lineHeight))?{lineSpacing:parseFloat(cs.lineHeight)*.75}:{}),margin:0,breakLine:false,vertAnchor:'top',fit:'shrink',paraSpaceAfter:0,transparency:0}};});
    const pictures=images.map(img=>{const r=img.getBoundingClientRect();return {layer:Number(img.closest('[data-layer]')?.dataset.layer)||0,data:imageBox(img),x:(r.left-base.left)/96,y:(r.top-base.top)/96,w:r.width/96,h:r.height/96,altText:img.alt};});
    nodes.forEach(n=>n.style.opacity='0');images.forEach(img=>img.style.opacity='0');
    const decorations=[...frame.querySelectorAll('[data-layer]')].filter(n=>n.matches('figure')||n.querySelector('.slide-card,.comparison-half,.timeline-step,.metric'));
    decorations.forEach(n=>n.style.opacity='0');
    slide.addImage({data:await capture(frame,companyFontCSS(deck.brand?.fontAsset)),x:0,y:0,w:13.333333,h:7.5});
    const objects=[...pictures.map(p=>({layer:p.layer,draw:()=>{const {layer,...picture}=p;slide.addImage(picture);}})),...texts.filter(t=>Array.isArray(t.text)?t.text.some(r=>r.text.trim()):t.text.trim()).map(t=>({layer:t.layer,draw:()=>slide.addText(t.text,t.options)}))];
    // Keep grouped card/gallery backgrounds in their object's stacking position.
    if(decorations.length){const art=frame.querySelector('.slide-art'),background=art.style.background;art.style.background='transparent';
     const other=[...art.querySelectorAll('.animated-background,.slide-eyebrow,.slide-footer,.slide-sculpture,.statement-mark,.slide-copy')].filter(n=>!decorations.some(d=>n===d||d.contains(n)));const oldStyles=other.map(n=>n.style.cssText);
     other.forEach(n=>{if(n.matches('.slide-copy')){n.style.background='transparent';n.style.borderColor='transparent';}else n.style.opacity='0';});
     for(const element of decorations){element.style.opacity='1';const data=await capture(frame,companyFontCSS(deck.brand?.fontAsset));element.style.opacity='0';objects.push({layer:Number(element.dataset.layer)-.1,draw:()=>slide.addImage({data,x:0,y:0,w:13.333333,h:7.5})});}
     art.style.background=background;other.forEach((n,i)=>n.style.cssText=oldStyles[i]);
    }
    objects.sort((a,b)=>a.layer-b.layer).forEach(object=>object.draw());
   }
   await new Promise(r=>setTimeout(r,0));
  }
  if(signal?.aborted)throw new DOMException('Export cancelled','AbortError');onProgress(deck.slides.length,deck.slides.length);
  return pdf?pdf.output('blob'):await pptx.write({outputType:'blob',compression:true});
 }finally{host.remove();}
}

