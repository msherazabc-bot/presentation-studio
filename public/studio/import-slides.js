import {clone,uid,validateDeck} from './core.js';
// Validate the complete result before touching the current presentation/history.
export function appendImportedSlides(current,imported){
 if(current.slides.length+imported.slides.length>60)throw Error('Adding these slides would exceed the 60-slide limit. Select fewer slides or import as a new presentation.');
 const additions=imported.slides.map(s=>({...clone(s),id:uid()}));
 return validateDeck({...clone(current),slides:[...current.slides,...additions]});
}
