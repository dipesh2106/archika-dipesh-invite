// Customer configuration is local to each invite; artwork and animation code are shared.
const resourceRoot = new URL('../', import.meta.url);
export function replaceBlock(block, value) {
  value = String(value ?? '');
  if (value === block.text) return;
  const oldRuns = block.runs;
  block.text = value;
  block.displayText = value;
  block.lines = value.split('\n');
  block.runs = block.lines.flatMap((line, index) => {
    const styles = oldRuns.filter(run => run.line === index);
    const style = styles.find(run => !run.superscript) || oldRuns[0];
    const ordinal = line.match(/^(\d+)(st|nd|rd|th)$/);
    if (ordinal && styles.some(run => run.superscript)) return [
      {...style, line:index, text:ordinal[1]},
      {...styles.find(run => run.superscript), line:index, text:ordinal[2]}
    ];
    return [{...style, line:index, text:line}];
  });
}
function ordinal(day) {
  const n = Number(day), suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({1:'st',2:'nd',3:'rd'}[n % 10] || 'th');
  return n + suffix;
}
function dateParts(value) {
  const date = new Date(String(value).split(' | ')[0] + (/^\d{4}-\d{2}-\d{2}$/.test(value) ? 'T12:00:00' : ''));
  return Number.isNaN(date.getTime()) ? {day:String(value || ''),month:'',year:''} : {day:ordinal(date.getDate()),month:date.toLocaleString('en',{month:'long'}),year:date.getFullYear()};
}
export function configureSpec(spec, data) {
  const copy = structuredClone(data.text), names = data.couple, f = data.editor.fields;
  copy.cover['couple-names'] = `${names.partnerOne} ${names.connector} ${names.partnerTwo}`;
  copy.cover.venue = [data.event.venue, data.event.city].filter(Boolean).join('\n');
  copy.names['bride-name'] = names.partnerOne;
  copy.names['groom-name'] = names.partnerTwo;
  for (const side of ['bride','groom']) {
    const person = data.editor.partnerOrder === 'groomFirst' ? (side === 'bride' ? 'groom' : 'bride') : side;
    const motherFirst = data.editor.nameOrder === 'femaleFirst';
    const namesFor = roles => (motherFirst ? roles.reverse() : roles).map(role => f[person+role]).filter(Boolean);
    const parents = namesFor(['Father','Mother']).join(' & ');
    const grand = namesFor(['Grandfather','Grandmother']);
    const prefix = data.copy[person+'ParentPrefix'];
    copy.names[side+'-parents'] = [parents ? prefix+parents : '',grand.length ? data.copy[person+'GrandparentPrefix']+grand.join(side==='bride'?' &\n':' & ') : ''].filter(Boolean).join('\n');
  }
  ['mayra-mehendi','cocktail','haldi','wedding'].forEach((slug,index)=>{
    const event = data.events[index], date = dateParts(event?.date || '');
    copy[slug] = {'date-day':date.day,'date-month':[date.month,date.year].filter(Boolean).join(', '),'event-title':event?.name || '',times:(event?.details || '').replaceAll('{{venue}}',event?.venue || ''),venue:[data.copy.venueLabel,event?.venue].filter(Boolean).join('\n'),'dress-code':event?.dressCode || ''};
  });
  // Cover dates follow the first and final celebrations, with no independently stale date.
  [0,3].forEach((index,i)=>{const d=dateParts(data.events[index]?.date || '');copy.cover[i?'date-11':'date-10']=[d.day,d.month].filter(Boolean).join('\n')});
  if(data.signatureVersion===1){
    if(data.signatureCover){copy.cover['date-10']=data.signatureCover.dateText;copy.cover['date-11']=data.signatureCover.extra||'';copy.cover.venue=data.signatureCover.venue;}
    for(const [slug,binding] of Object.entries(data.sceneBindings)){
      if(slug!==binding.source)spec.scenes[slug]=structuredClone(spec.scenes[binding.source]);
      if(binding.eventIndex===undefined)continue;
      const event=data.events[binding.eventIndex],date=dateParts(event.date);
      copy[slug]={'date-day':date.day,'date-month':[date.month,date.year].filter(Boolean).join(', '),'event-title':event.name,times:event.details,venue:event.venue,'dress-code':event.dressCode};
    }
  }
  for (const [slug,scene] of Object.entries(spec.scenes)) for (const block of scene.blocks) {
    if (Object.hasOwn(copy[slug] || {},block.id)) replaceBlock(block,copy[slug][block.id]);
    // Customer schedules can contain a ceremony on every line rather than venue notes.
    // Keep the original colours while using the primary timing font size throughout.
    if (block.id === 'times' && data.uniformEventTimes?.includes(slug)) {
      for (const run of block.runs) {
        run.sizePx = block.sizePx;
        run.renderSizePx = block.sizePx;
        run.fontFamily = block.fontFamily;
        run.fontWeight = block.fontWeight;
      }
      for (const line of block.lineStyles) {
        line.sizePx = block.sizePx;
        line.lineHeightPx = block.lineHeightPx;
      }
    }
  }
  if (data.rsvpForm?.enabled === false) {
    spec.scenes.last.blocks = spec.scenes.last.blocks.filter(block => block.id !== 'rsvp');
  }
  return spec;
}
function syncMeta(data) {
  const s=data.seo; document.title=s.title;
  const set=(key,value)=>{const prop=key.startsWith('og:')?'property':'name';let el=document.head.querySelector(`meta[${prop}="${key}"]`);if(!el){el=document.createElement('meta');el.setAttribute(prop,key);document.head.append(el)}el.content=String(value || '')};
  const image=new URL(s.previewImage,location.href).href;
  for(const [key,value] of Object.entries({'description':s.description,'theme-color':s.themeColor,'og:title':s.title,'og:description':s.description,'og:site_name':s.siteName,'og:image':image,'og:image:alt':s.previewImageAlt,'og:url':s.canonicalUrl,'twitter:title':s.title,'twitter:description':s.description,'twitter:image':image,'twitter:image:alt':s.previewImageAlt}))set(key,value);
}
function createRSVP(data) {
  const c=data.rsvpForm, modal=document.createElement('dialog'); modal.id='ls-rsvp-dialog'; modal.className='ls-rsvp'; modal.setAttribute('aria-labelledby','ls-rsvp-title');
  const close=document.createElement('button');close.type='button';close.className='ls-close';close.textContent=c.closeSymbol;close.setAttribute('aria-label',c.close);
  const title=document.createElement('h2');title.id='ls-rsvp-title';title.textContent=c.title;
  const subtitle=document.createElement('p');subtitle.textContent=c.subtitle;
  const form=document.createElement('form');
  for(const field of c.fields){const label=document.createElement('label');label.textContent=field.label;const input=document.createElement(field.type==='textarea'?'textarea':'input');if(input.tagName==='INPUT')input.type=field.type;input.name=field.key;input.placeholder=field.placeholder || '';input.required=field.required;if(field.min)input.min=String(field.min);if(field.type==='number')input.value='1';if(field.type==='tel')input.pattern='[+0-9 ()-]{8,20}';label.append(input);form.append(label)}
  const error=document.createElement('p');error.setAttribute('role','alert');error.className='ls-error';
  const submit=document.createElement('button');submit.type='submit';submit.textContent=c.submit;
  form.append(error,submit);modal.append(close,title,subtitle,form);document.body.append(modal);
  close.onclick=()=>modal.close();modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
  document.addEventListener('ls:open-rsvp',()=>{modal.showModal();close.focus()});
  form.addEventListener('submit',async e=>{e.preventDefault();if(!form.reportValidity())return;submit.disabled=true;submit.textContent=c.sending;error.textContent='';try{const response=await fetch(c.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:Object.fromEntries(new FormData(form)),weddingDate:data.events[3]?.date,venueName:data.event.venue,venueAddress:data.event.city})});const result=await response.json();if(!response.ok||!result.ok)throw new Error(result.error || c.errorMessage);title.textContent=c.successTitle;subtitle.textContent=c.successMessage;form.hidden=true;close.focus()}catch(e){error.textContent=c.errorMessage}finally{submit.disabled=false;submit.textContent=c.submit}});
}
async function boot() {
  const briefPreview=location.pathname.endsWith('/demo/') && new URLSearchParams(location.search).get('signaturePreview')==='1';
  const response=await fetch('wedding.json',{cache:'no-store'});if(!response.ok)throw new Error('Configuration unavailable');
  const {resolveContent}=await import('./content.js?v=1');
  const source=briefPreview?JSON.parse(sessionStorage.getItem('ls-signature-preview-gulmohar-reverie')||'null'):await response.json();
  if(!source)throw Error('Brief preview unavailable');
  const data=resolveContent(source);data.brand.url='https://www.lovesolutions.in/';window.LS_WEDDING=data;data.music={src:data.assets.music};syncMeta(data);
  if(data.active===false&&!/[?&](preview|editorPreview|embed)=1/.test(location.search)){document.body.textContent=data.copy.inactiveMessage;document.body.className='ls-inactive';return}
  const video=document.querySelector('[data-intro-video]');video.poster=data.assets.introPoster;
  const legacyCurtain = /\/curtain-v4\.mp4(?:[?#]|$)/.test(data.assets.introVideo);
  video.querySelector('source').src=legacyCurtain ? new URL('intro/curtain-editable-v1.mp4',resourceRoot).href : data.assets.introVideo;
  video.load();document.querySelector('[data-intro-poster]').src=data.assets.introPoster;
  if (legacyCurtain || /\/curtain-editable-v1\.mp4(?:[?#]|$)/.test(data.assets.introVideo)) {
    const {mountIntroNames}=await import('./intro-names.js?v=1');
    mountIntroNames(document.querySelector('[data-intro]'),video,data.couple);
  }
  document.querySelector('[data-intro]').setAttribute('aria-label',data.accessibility.intro);
  window.LS_TEXT_SPEC=fetch(new URL('data/textspec.json',resourceRoot)).then(r=>r.json()).then(spec=>configureSpec(spec,data));
  window.LS_SCENES=fetch(new URL('data/scenes.json',resourceRoot)).then(r=>r.json()).then(scenes=>{const visit=o=>{if(!o||typeof o!=='object')return;if(o.assetKey&&data.assets.artwork[o.assetKey])o.src=data.assets.artwork[o.assetKey];Object.values(o).forEach(v=>{if(typeof v==='object')visit(v)})};visit(scenes);if(data.signatureVersion===1){for(const [slug,binding] of Object.entries(data.sceneBindings)){if(slug!==binding.source){scenes.scenes[slug]=structuredClone(scenes.scenes[binding.source]);scenes.scenes[slug].templateScene=binding.source;}}}if(Array.isArray(data.sceneOrder)&&data.sceneOrder.length){const order=data.sceneOrder.filter(slug=>Object.hasOwn(scenes.scenes,slug));if(order.length)scenes.order=order}return scenes});
  if (data.rsvpForm?.enabled !== false) createRSVP(data);
  const {mountSceneActions}=await import('./scene-actions.js?v=sample-maps-20261121');
  mountSceneActions(data);
  if(briefPreview){document.querySelector('[data-intro]').remove();document.documentElement.classList.remove('intro-active');document.querySelectorAll('[inert]').forEach(el=>el.removeAttribute('inert'));data.navigation={...data.navigation,autoAdvanceSeconds:0,allowAllScenes:true};}else await import('./intro.js?v=ls1');await import('./main.js?v=footer-20261102');
}
boot().catch(error=>{console.error(error);document.documentElement.classList.remove('intro-active');const p=document.createElement('p');p.className='ls-load-error';p.textContent=window.LS_WEDDING?.copy.loadError || 'Please refresh to load the invitation.';document.body.append(p)});
