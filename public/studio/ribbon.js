// Presentation controls share the editor's existing delegated actions.
const paths={
 alignLeft:'M4 5h16M4 10h10M4 15h16M4 20h10',alignCenter:'M4 5h16M7 10h10M4 15h16M7 20h10',alignRight:'M4 5h16M10 10h10M4 15h16M10 20h10',
 bullets:'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',numbered:'M10 6h10M10 12h10M10 18h10M3 3h2v5M3 11h3l-3 4h3M3 18h3v4H3',
 marker:'m6 15 9-12 5 4-9 12-5-4ZM6 15l-2 5h7M3 23h18',clearMarker:'m8 12 7-9 5 4-6 8M4 4l16 16M3 23h18',
 front:'M3 3h12v12H3ZM15 9h6v12H9v-6',back:'M9 9h12v12H9ZM9 15H3V3h12v6',reset:'M4 9a8 8 0 1 1 0 7M4 3v6h6',
 text:'M4 5h16M12 5v15M8 20h8',spacing:'M10 5h10M10 12h10M10 19h10M4 3v18M1 6l3-3 3 3M1 18l3 3 3-3',
 group:'M3 3h18v18H3ZM7 7h6v6H7ZM11 11h6v6h-6',ungroup:'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M7 7h6v6H7ZM11 11h6v6h-6',
 reuse:'M3 4h12v12H3ZM9 20h12V8M7 10h9m-3-3 3 3-3 3',horizontal:'M3 4v16M21 4v16M7 8h3v8H7ZM14 8h3v8h-3',vertical:'M4 3h16M4 21h16M8 7h8v3H8ZM8 14h8v3H8'
};
export function ribbonIcon(name,icon){return paths[name]?`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`:icon(name);}
export function ribbonButton(action,label,name,icon,extra=''){return `<button type="button" class="icon-btn ribbon-button" data-action="${action}" title="${label}" aria-label="${label}" ${extra}>${ribbonIcon(name,icon)}</button>`;}
export function presentationRibbon(icon,history,count){
 const actions=[['view-outline','Outline','outline'],['view-design','Design','palette'],['text-add','Add text box','text'],['pptx-import','Import PowerPoint','upload'],['import','Open project file','folder'],['export-project','Save project file','file'],['export','Export presentation','download'],['quality','Check presentation','check'],['ai-revise','Refine slide with AI','spark'],['ai-activity','AI activity','book'],['present','Present slides','play']];
 return `<div class="presentation-ribbon" role="group" aria-label="Presentation tools">${actions.map(a=>ribbonButton(...a,icon)).join('')}<button class="ribbon-count" data-action="slide-count" title="Change slide count" aria-label="Change slide count">${count} slides</button>${ribbonButton('help','Help','info',icon)}${history}</div><div class="media-tools" id="media-tools" role="group" aria-label="Selected object tools" hidden></div>`;
}
// Keep the original labels for screen readers and tooltips. Existing selection
// preservation and event handlers continue to target these same buttons/inputs.
export function compactSelectionTools(root,icon){
 const map={'object-animate':'spark','layer-front':'front','layer-back':'back','text-edit':'text','text-reset':'reset','text-duplicate':'copy','text-delete':'trash','text-highlight':'marker','text-highlight-clear':'clearMarker','text-align-left':'alignLeft','text-align-center':'alignCenter','text-align-right':'alignRight','text-list-none':'text','text-list-bullets':'bullets','text-list-numbered':'numbered','text-format-reset':'reset','media-reset':'reset','media-copy':'copy','media-reuse':'reuse','media-remove':'trash','brand-remove-logo':'trash','multi-group':'group','multi-ungroup':'ungroup','multi-clear':'close'};
 for(const button of root.querySelectorAll('button')){
  const label=button.getAttribute('aria-label')||button.textContent.trim();
  button.setAttribute('aria-label',label);button.title=label;button.classList.add('ribbon-button');
  const action=button.dataset.action,name=action==='multi-arrange'?({left:'alignLeft',centre:'alignCenter',right:'alignRight',horizontal:'horizontal',vertical:'vertical'}[button.dataset.arrange]):map[action];
  if(name)button.innerHTML=ribbonIcon(name,icon);
  if(action==='media-smaller')button.textContent='−';if(action==='media-larger')button.textContent='+';
 }
 const format=root.querySelector('.text-format-controls');
 if(format){
  for(const label of format.querySelectorAll('label')){const input=label.querySelector('input');if(!input)continue;label.title=input.getAttribute('aria-label');for(const node of [...label.childNodes])if(node.nodeType===3)node.remove();if(input.dataset.textFormat==='lineSpacing')label.insertAdjacentHTML('afterbegin',ribbonIcon('spacing',icon));}
  const scope=format.querySelector('#text-format-scope');scope?.setAttribute('role','status');
  const row=document.createElement('div');row.className='ribbon-format-row';
  for(const child of [...format.children])if(child!==scope&&!child.classList.contains('list-edit-hint'))row.append(child);
  format.append(row);root.prepend(format);
 }
 const objectRow=document.createElement('div');objectRow.className='ribbon-object-row';
 for(const child of [...root.children])if(child!==format)objectRow.append(child);
 root.append(objectRow);
}
