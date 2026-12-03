(() => {
'use strict';
// Format visible brand mentions, including sections replaced during navigation.
function paintBrand(root){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(node){
  const parent=node.parentElement;
  if(!parent||parent.closest('script,style,textarea,input,svg,.brand,.city-brand,.pethub-word,[contenteditable]'))return NodeFilter.FILTER_REJECT;
  return /pethub/i.test(node.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
 }});
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(node=>{const value=node.nodeValue;const re=/pethub(?:\.id)?/gi;let match,last=0;const fragment=document.createDocumentFragment();
  while((match=re.exec(value))){fragment.append(document.createTextNode(value.slice(last,match.index)));const word=document.createElement('span');word.className='pethub-word';const pet=document.createElement('span'),hub=document.createElement('span');pet.className='pethub-pet';pet.textContent='Pet';hub.className='pethub-hub';hub.textContent='Hub';word.append(pet,hub);if(/\.id$/i.test(match[0])){const id=document.createElement('span');id.className='pethub-id';id.textContent='.id';word.append(id);}fragment.append(word);last=re.lastIndex;}
  fragment.append(document.createTextNode(value.slice(last)));node.replaceWith(fragment);
 });
}
let queued=false;const observer=new MutationObserver(records=>{if(queued||!records.some(r=>r.type==='characterData'||r.addedNodes.length))return;queued=true;requestAnimationFrame(()=>{queued=false;paintBrand(document.body);});});
paintBrand(document.body);observer.observe(document.body,{subtree:true,childList:true,characterData:true});
})();
