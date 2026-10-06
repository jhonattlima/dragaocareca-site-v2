'use strict';
// Protótipo: estado apenas em memória. Nenhuma chamada de rede, cookie ou armazenamento.
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const iconPaths = {
  arcano: '<path d="M50 13 81 78H19L50 13Z"/><path d="M50 27v33M37 56h26M28 78v9h44v-9"/><path d="m50 38-7 11 7 10 7-10-7-11Z"/>',
  guardiao: '<path d="M50 12 80 24v27c0 19-14 29-30 38-16-9-30-19-30-38V24L50 12Z"/><path d="M50 27v45M33 45h34M44 72h12"/>',
  trovador: '<path d="M33 18v36c-12 1-20 9-20 20s11 16 21 11c8-4 13-14 13-24V29l30-7v29c-12 0-21 7-21 18s12 16 22 11c8-4 13-14 13-25V10L33 18Z"/>',
  silvestre: '<path d="M80 17C41 10 19 28 19 54c0 16 14 29 28 28 27-2 36-33 33-65Z"/><path d="M22 88 65 37M44 62l-8-17M54 50l15 2M32 74l17 1"/>',
  sombra: '<path d="M50 11C22 30 17 55 18 82h64c1-27-4-52-32-71Z"/><path d="M30 70c1-19 6-33 20-44 14 11 19 25 20 44"/><path d="M36 59h9M55 59h9M44 76h12"/>',
  engenho: '<path d="m43 12-3 13-10 5-12-3-7 13 10 9v12l-10 9 7 13 13-3 9 5 3 13h15l3-13 10-5 12 3 7-13-10-9V49l10-9-7-13-13 3-9-5-3-13H43Z"/><circle cx="50" cy="55" r="16"/><path d="M50 45v20M40 55h20"/>'
};
const emblems = [
  {id:'arcano',name:'Arcano',color:'#bfc5cc'},
  {id:'guardiao',name:'Guardião',color:'#c6b393'},
  {id:'trovador',name:'Trovador',color:'#d0b5a5'},
  {id:'silvestre',name:'Silvestre',color:'#b8c3a5'},
  {id:'sombra',name:'Sombra',color:'#b5b6c4'},
  {id:'engenho',name:'Engenho',color:'#c5b9a5'}
];
const svg = id => `<svg viewBox="0 0 100 110" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[id] || iconPaths.arcano}</svg>`;
let state = { created:false, attribute:3, emblem:'arcano', portrait:'', zoom:1, xp:0, completed:new Set(), upgrade:null };
let toastTimer;
let imageGeneration=0;
let returnFocus;
let previousOverflow='';

$('.crest-placeholder').innerHTML=svg('arcano');
$('#emblem-options').innerHTML=emblems.map(item=>`<button type="button" data-emblem="${item.id}" aria-label="Usar brasão ${item.name}" aria-pressed="${item.id===state.emblem}" title="${item.name}">${svg(item.id)}</button>`).join('');

function character(){
  return {
    name:$('#character-name').value.trim() || 'Seu personagem',
    species:$('#species').value.trim() || 'Espécie livre',
    className:$('#character-class').value.trim() || 'Classe livre',
    story:$('#story').value.trim(),
    attribute:state.created ? state.attribute : Number($('input[name=attribute]:checked')?.value || 3),
    skills:[
      {kind:'Espécie',name:$('#species-skill').value.trim(),effect:$('#species-effect').value.trim(),focus:$('#species-focus').value},
      {kind:'Classe',name:$('#class-skill').value.trim(),effect:$('#class-effect').value.trim(),focus:$('#class-focus').value},
      {kind:'Especial',name:$('#special-skill').value.trim(),effect:$('#special-effect').value.trim(),limit:$('#special-limit').value.trim()}
    ]
  };
}
function vitals(data){
  return {life:(data.attribute-1)*5+(state.upgrade==='life'?5:0),mana:(6-data.attribute)*5+(state.upgrade==='mana'?5:0)};
}
function vitalsMarkup(data){
  const v=vitals(data);
  return `<div class="vital"><span aria-hidden="true">♡</span><div><strong>${v.life}</strong><small>VIDA</small></div></div><div class="vital mana"><span aria-hidden="true">✧</span><div><strong>${v.mana}</strong><small>MANA</small></div></div>`;
}
function paintPortrait(element){
  const selected=emblems.find(item=>item.id===state.emblem);
  element.innerHTML=state.portrait ? '<img alt="Retrato escolhido para o personagem">' : svg(state.emblem);
  element.style.background=`radial-gradient(ellipse at 50% 30%,#ede4cf,${selected.color})`;
  if(state.portrait){element.querySelector('img').src=state.portrait;element.style.setProperty('--zoom',state.zoom);}
}
function sheetMarkup(data,{publicView=false}={}){
  const level=Math.floor(state.xp/100);
  const skills=data.skills.filter(skill=>skill.name);
  return `<p class="eyebrow">FICHA DA GUILDA</p><div class="portrait" aria-label="Retrato do personagem"></div><div class="level-crest">NÍVEL ${level} · ${level?'PRIMEIRA AVENTURA':'INICIANTE'}</div><h2>${escapeText(data.name)}</h2><p class="identity-line">${escapeText(data.species)} · ${escapeText(data.className)}</p><div class="sheet-rule"></div>${data.story?`<p class="story">“${escapeText(data.story)}”</p>`:'<p class="story">Uma história esperando para acontecer.</p>'}<div class="vitals">${vitalsMarkup(data)}</div><p class="sheet-attribute">ATRIBUTO ${data.attribute} · ${data.attribute<=3?'MAIS MENTE':'MAIS FÍSICO'}</p>${publicView&&skills.length?`<div class="sheet-rule"></div><div class="skills-public"><h3>Talentos em construção</h3><ul>${skills.map(skill=>`<li><strong>${escapeText(skill.name)}</strong><small>${skill.kind} · proposta em revisão</small>${skill.effect?`<span>${escapeText(skill.effect)}</span>`:''}${skill.limit?`<small>Limitação: ${escapeText(skill.limit)}</small>`:''}</li>`).join('')}</ul></div>`:''}<p class="sheet-footnote">UMA GUILDA, MUITAS HISTÓRIAS</p>`;
}
function render(){
  const data=character();
  $('#editor-vitals').innerHTML=vitalsMarkup(data);
  paintPortrait($('#editor-portrait'));
  $('#story-count').textContent=$('#story').value.length;
  for(const selector of ['#live-preview','#journey-sheet']){
    $(selector).innerHTML=sheetMarkup(data);
    paintPortrait($(selector).querySelector('.portrait'));
    $(selector).classList.toggle('character-submitted',state.xp>=100);
  }
  $('#public-sheet').innerHTML=`<div class="card sheet-preview${state.xp>=100?' character-submitted':''}">${sheetMarkup(data,{publicView:true})}</div>`;
  paintPortrait($('#public-sheet .portrait'));
  $$('[data-emblem]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.emblem===state.emblem&&!state.portrait)));
  $('#remove-portrait').hidden=!state.portrait;
  $('#zoom-label').hidden=!state.portrait;
  const level=Math.floor(state.xp/100);
  $('#level-badge').textContent=`Nível ${level}`;
  $('#xp-heading').textContent=level ? 'A primeira aventura já é parte da sua história.' : 'Complete missões para chegar ao nível 1.';
  $('#xp-number').textContent=`${state.xp} XP no total`;
  $('#xp-next').textContent=`${100-state.xp%100} XP para o nível ${level+1}`;
  $('#xp-fill').style.width=`${state.xp%100}%`;
  $('#benefit-one').classList.toggle('unlocked',level>=1);
  $('#benefit-one .benefit-state').textContent=level>=1?'Liberado':'Bloqueado';
  $('#upgrade-button').hidden=level<1||!!state.upgrade;
  $('#reward-message').hidden=!state.upgrade;
  $('#reward-message').textContent=state.upgrade==='life'?'Aprimoramento escolhido: +5 de vida.':state.upgrade==='mana'?'Aprimoramento escolhido: +5 de mana.':'Talento selecionado para aprimoramento. O efeito precisa da revisão do mestre.';
  $$('[data-mission]').forEach(button=>{const done=state.completed.has(button.dataset.mission);button.disabled=done;button.textContent=done?'✓ Concluída nesta simulação':'Simular missão concluída';button.closest('.mission').classList.toggle('completed',done);});
}
function showPage(name,{updateHash=true}={}){
  if(name==='jornada'&&!state.created)name='ficha';
  const pages={dados:'#basic-page',ficha:'#character-page',jornada:'#journey-page'};
  if(!pages[name])name='dados';
  $$('.page').forEach(page=>page.hidden=page.id!==pages[name].slice(1));
  const index=['dados','ficha','jornada'].indexOf(name);
  $$('.steps li').forEach((item,i)=>{item.classList.toggle('done',i<index);if(i===index)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');});
  if(updateHash)history.replaceState(null,'','#'+name);
  document.title=(name==='dados'?'Seus dados':name==='ficha'?'Monte sua ficha':'Sua jornada')+' · Guilda do Dragão Careca';
  render();window.scrollTo({top:0,behavior:'instant'});
  const title=$(pages[name]+' h1');title.setAttribute('tabindex','-1');title.focus({preventScroll:true});
}
function showError(selector,message){$(selector).textContent=message;$(selector).hidden=!message;}
function openDialog(dialog){returnFocus=document.activeElement;previousOverflow=document.body.style.overflow;dialog.showModal();document.body.style.overflow='hidden';}
function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,5000);}
$$('dialog').forEach(dialog=>{
  dialog.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{document.body.style.overflow=previousOverflow;returnFocus?.focus();});
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const b=dialog.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dialog.close();});
});
function inappropriate(value){
  const tokens=normalize(value).replace(/[^a-z0-9 ]/g,' ').split(/\s+/);
  return tokens.some(word=>['porra','caralho','puta','puto','foda','fodase','sexo','porn','porno','pornografia','fuck','shit','buceta','pica'].includes(word));
}
function validateCharacter(data){
  if(!Number.isInteger(data.attribute)||data.attribute<2||data.attribute>5)return 'Escolha um atributo inteiro de 2 a 5.';
  if(data.name.length<2||data.name.length>40)return 'Escolha um nome de personagem com 2 a 40 caracteres.';
  if(!data.species||!data.className)return 'Preencha a espécie e a classe. Você pode inventar as suas.';
  if([data.name,data.species,data.className].some(text=>/[<>\r\n]/.test(text)))return 'Use um nome em texto, sem marcações ou quebras de linha.';
  if([data.name,data.species,data.className,data.story,...data.skills.flatMap(s=>[s.name,s.effect,s.limit||''])].some(inappropriate))return 'Vamos escolher textos sem nomes chulos ou conteúdo +18. A equipe também revisará a ficha.';
  if(/^(admin|administrador|moderador|equipe da guilda)$/i.test(data.name))return 'Esse nome pode ser confundido com a equipe. Escolha outro nome de personagem.';
  if(data.skills.some(s=>!s.name&&s.effect))return 'Dê um nome ao talento que você descreveu, ou deixe os dois campos para depois.';
  const special=data.skills[2];
  if(special.name&&!special.limit)return 'Sua habilidade especial precisa de uma limitação. Preencha o campo em Habilidades e toque especial.';
  return '';
}
$('#basic-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(!$('#real-name').value.trim()){showError('#basic-error','Preencha seu nome para a equipe identificar a conta.');return;}
  showError('#basic-error','');showPage('ficha');
});
$('#character-form').addEventListener('submit',event=>{
  event.preventDefault();const data=character();const error=validateCharacter(data);
  showError('#character-error',error);
  if(error){$('#character-error').scrollIntoView({block:'center'});return;}
  state.attribute=data.attribute;state.created=true;
  $$('input[name=attribute]').forEach(input=>input.disabled=true);
  $('#attribute-lock').hidden=false;$('#create-button').textContent='Salvar personalização →';
  showPage('jornada');toast('Ficha pronta na simulação. Nenhum dado foi enviado.');
});
$('#character-form').addEventListener('input',render);
$('#back-basic').addEventListener('click',()=>showPage('dados'));
$('#edit-character').addEventListener('click',()=>showPage('ficha'));
$$('.preview-open').forEach(button=>button.addEventListener('click',()=>{render();openDialog($('#public-preview'));}));
$$('[data-class]').forEach(button=>button.addEventListener('click',()=>{
  $('#character-class').value=button.dataset.class;
  if(!state.portrait){state.emblem={Mago:'arcano',Guerreiro:'guardiao',Bardo:'trovador',Druida:'silvestre',Ladino:'sombra',Inventor:'engenho'}[button.dataset.class];}
  render();
}));
$$('[data-emblem]').forEach(button=>button.addEventListener('click',()=>{imageGeneration++;state.portrait='';state.emblem=button.dataset.emblem;state.zoom=1;$('#portrait-upload').value='';render();}));
$('#portrait-upload').addEventListener('change',event=>{
  const file=event.target.files[0];if(!file)return;
  const generation=++imageGeneration;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){showError('#portrait-error','Escolha uma imagem JPG, PNG ou WebP.');event.target.value='';return;}
  if(file.size>3*1024*1024){showError('#portrait-error','A imagem precisa ter até 3 MB. Escolha uma versão menor.');event.target.value='';return;}
  const reader=new FileReader();
  reader.onload=()=>{const image=new Image();image.onload=()=>{if(generation!==imageGeneration)return;state.portrait=reader.result;state.zoom=1;$('#portrait-zoom').value='1';showError('#portrait-error','');render();};image.onerror=()=>showError('#portrait-error','Não foi possível abrir esta imagem. Tente outra.');image.src=reader.result;};
  reader.onerror=()=>showError('#portrait-error','Não foi possível ler esta imagem.');reader.readAsDataURL(file);
});
$('#remove-portrait').addEventListener('click',()=>{imageGeneration++;state.portrait='';state.zoom=1;$('#portrait-upload').value='';render();});
$('#portrait-zoom').addEventListener('input',event=>{state.zoom=Number(event.target.value);render();});
$$('[data-mission]').forEach(button=>button.addEventListener('click',()=>{
  const id=button.dataset.mission;if(!state.created||state.completed.has(id))return;
  state.completed.add(id);state.xp+=id==='film'?40:60;render();
  toast(state.xp>=100?'Nível 1 alcançado! Sua primeira moldura foi liberada.':'Missão de exemplo concluída: +40 XP.');
}));
$('#upgrade-button').addEventListener('click',()=>{if(state.xp>=100&&!state.upgrade)openDialog($('#upgrade-dialog'));});
$$('[data-upgrade]').forEach(button=>button.addEventListener('click',()=>{
  if(state.xp<100||state.upgrade)return;
  state.upgrade=button.dataset.upgrade;$('#upgrade-dialog').close();render();toast('Aprimoramento escolhido nesta prévia.');
}));
$('#restart').addEventListener('click',()=>{
  imageGeneration++;state={created:false,attribute:3,emblem:'arcano',portrait:'',zoom:1,xp:0,completed:new Set(),upgrade:null};
  $('#basic-form').reset();$('#character-form').reset();$$('input[name=attribute]').forEach(input=>input.disabled=false);
  $('#attribute-lock').hidden=true;$('#create-button').textContent='Criar minha ficha →';showError('#character-error','');showError('#portrait-error','');showPage('dados');
});
$('.menu-trigger').addEventListener('click',()=>{$('#site-menu input').value='';filterMenu();openDialog($('#site-menu'));});
function filterMenu(){const q=normalize($('#site-menu input').value.trim());let count=0;$$('#site-menu [data-search]').forEach(link=>{link.hidden=!normalize(link.textContent+' '+link.dataset.search).includes(q);if(!link.hidden)count++;});$('#menu-status').hidden=!q;$('#menu-status').textContent=count?`${count} ${count===1?'página encontrada':'páginas encontradas'}.`:'Nenhuma página encontrada.';}
$('#site-menu input').addEventListener('input',filterMenu);
window.addEventListener('hashchange',()=>showPage(location.hash.slice(1),{updateHash:false}));
showPage(location.hash.slice(1)||'dados');
