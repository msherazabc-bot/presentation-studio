// Only packaged into the Windows runtime. Credentials remain in the native settings window.
const button=document.createElement('button');button.textContent='AI settings';button.className='btn';
button.style.cssText='position:fixed;right:20px;bottom:18px;z-index:9999;background:#263e36;color:white;box-shadow:0 2px 10px #0003';
button.addEventListener('click',async()=>{try{const r=await fetch('/api/studio/desktop/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error();button.textContent='Settings opened in Windows';}catch{button.textContent='Reopen Studio from its launcher';}setTimeout(()=>button.textContent='AI settings',3000);});
document.body.append(button);

const style=document.createElement("style");style.textContent="body:has(.present-overlay) > .desktop-ai-button{display:none}";document.head.append(style);button.classList.add("desktop-ai-button");
