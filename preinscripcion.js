import { createDetailsForm } from './preinscription-form.js';
export function createPreinscription(root, client, openAuth) {
  if (!root) return {setUser() {}};
  let user = null, revision = 0;
  const doc = root.ownerDocument;
  const node = (tag,text,cls) => {const e=doc.createElement(tag); if(text)e.textContent=text;if(cls)e.className=cls;return e;};
  const notices=node('div','','preinscription-notices');
  const msg=node('p','','form-msg'); msg.setAttribute('role','status');
  const content=node('div');
  root.append(notices,msg,content);
  function button(text,handler) {const b=node('button',text,'btn btn-small');b.type='button';b.addEventListener('click',handler);return b;}
  async function rpc(action,payload={}) {
    const stamp=revision;
    const {data,error}=await client.rpc('workshop_preinscription',{action,payload});
    if(stamp!==revision) throw Object.assign(new Error(),{stale:true});
    if(error) throw new Error(['22023','40001','42501'].includes(error.code)?error.message:'No se pudo completar la operación. Comprueba tu conexión y vuelve a intentarlo.');
    return data;
  }
  async function load() {
    if(!user)return;
    const stamp=++revision;content.replaceChildren();msg.textContent='Cargando inscripciones…';
    try {
      const results=await Promise.allSettled([rpc('mine'),rpc('notifications')]);if(stamp!==revision)return;
      if(results[0].status==='rejected')throw results[0].reason;
      const rows=results[0].value;
      notices.replaceChildren();
      if(results[1].status==='fulfilled')renderNotifications(results[1].value);
      else msg.textContent='No se pudieron consultar los avisos. Actualiza para confirmar el último estado.';
      if(results[1].status==='fulfilled')msg.textContent='';
      if(!rows?.length)content.append(node('p','No hay inscripciones disponibles.'));
      for(const row of rows||[])render(row);
    }catch(e){if(e.stale)return;msg.textContent=e.message;content.append(button('Reintentar',()=>void load()));}
  }
  function renderNotifications(rows) {
    if(!rows?.length)return;
    notices.append(node('h4','Avisos de tus solicitudes'));
    const labels={confirmed:'Tu plaza está confirmada.',waitlist:'Tu solicitud está en lista de espera.',rejected:'Tu solicitud no ha sido aceptada.',pending:'Tu solicitud vuelve a estar pendiente.',cancelled:'La inscripción ha sido cancelada.'};
    for(const notice of rows){
      const card=node('article','','card');
      card.append(node('strong',labels[notice.new_status]||'El estado de tu inscripción ha cambiado.'));
      if(notice.title)card.append(node('p',notice.title));
      card.append(node('p','Actualizado: '+new Date(notice.created_at).toLocaleString('es-ES',{timeZone:'Europe/Madrid'})));
      notices.append(card);
    }
  }
  function render(row) {
    const card=node('article','','card');card.append(node('h3',row.title));
    const labels={pending:'Pendiente de confirmación',confirmed:'Inscripci\u00f3n confirmada',waitlist:'En lista de espera',rejected:'No aceptada',cancelled:'Cancelada'};
    card.append(node('p',row.starts_at?new Date(row.starts_at).toLocaleString('es-ES',{timeZone:'Europe/Madrid'}):'Fecha y horario por confirmar.'));
    if(row.status)card.append(node('p',`Estado: ${labels[row.status]}. Participantes: ${row.participants}; menores: ${row.minors}.`));
    if(row.status&&row.status!=='cancelled'&&row.status!=='rejected') {
      const edit=button(row.details?'Modificar datos':'Completar datos de la inscripción',()=>{
        edit.disabled=true;
        const editor=createDetailsForm(doc,user,row.details || {attendees:Array.from({length:row.participants || 1},()=>({}))}), form=editor.form;
        const send=node('button','Guardar datos','btn');send.type='submit';form.append(send);
        form.addEventListener('submit',async event=>{
          event.preventDefault();if(send.disabled||!form.reportValidity())return;
          try{form.querySelector('[name=availability]').checked=true;const values=editor.read();send.disabled=true;await rpc('update',{workshop_id:row.id,expected_updated_at:row.updated_at,...values});await load();}
          catch(error){if(!error.stale){msg.textContent=error.message;send.disabled=false;}}
        });
        form.append(button('Cerrar edición',()=>{form.remove();edit.disabled=false;}));card.append(form);
      });card.append(edit);
      if(!row.details)card.append(node('p','Tu solicitud está guardada. Completa los nuevos datos para ayudarnos a organizar el grupo.'));
      const stamp=revision;
      const cancelArea=node('div');
      const cancel=button('Cancelar preinscripción',()=>{cancel.hidden=true;confirmation.hidden=false;yes.focus();});
      const confirmation=node('div');confirmation.hidden=true;
      confirmation.append(node('p','¿Cancelar esta inscripción para todos sus participantes?'));
      const yes=button('Sí, cancelar mi preinscripción',async e=>{
        e.target.disabled=true;keep.disabled=true;
        try{await rpc('cancel',{workshop_id:row.id});await load();if(stamp+1===revision)msg.textContent='Inscripción cancelada.';}
        catch(error){if(!error.stale){msg.textContent=error.message;e.target.disabled=false;keep.disabled=false;}}
      });
      const keep=button('Mantener preinscripción',()=>{confirmation.hidden=true;cancel.hidden=false;cancel.focus();});
      confirmation.append(yes,keep);cancelArea.append(cancel,confirmation);card.append(cancelArea);
    }else if(row.is_open&&row.status!=='rejected') {
      const editor=createDetailsForm(doc,user,row.details || {});
      const form=editor.form;
      const send=node('button','Enviar inscripción','btn');send.type='submit';form.append(send);
      let busy=false;
      form.addEventListener('submit',async event=>{
        event.preventDefault();if(busy||!form.reportValidity())return;
        let values; try { form.querySelector('[name=availability]').checked=true; values=editor.read(); } catch(error) { msg.textContent=error.message; return; }
        busy=true;send.disabled=true;form.setAttribute('aria-busy','true');msg.textContent='Enviando…';
        const owner=user?.id;
        try{const result=await rpc('submit',{workshop_id:row.id,...values});await load();if(user?.id===owner)msg.textContent=result?.status==='confirmed'?'Inscripci\u00f3n confirmada. La plaza queda reservada.':result?.status==='waitlist'?'Aforo completo: te hemos a\u00f1adido a la lista de espera. Consulta aqu\u00ed tus avisos.':'Preinscripción recibida. Consulta aquí su estado.';}
        catch(e){if(!e.stale)msg.textContent=e.message;}
        finally{busy=false;send.disabled=false;form.removeAttribute('aria-busy');}
      });card.append(form);
    }else card.append(node('p','Inscripción cerrada.'));
    content.append(card);
  }
  const refresh=button('Actualizar estado',()=>void load());root.append(refresh);refresh.hidden=true;
  const cta=doc.querySelector('#preinscriptionCta');
  if(cta && typeof client.rpc==='function') {
    void client.rpc('workshop_preinscription_availability').then(({data,error})=>{
      const event=data?.find?.(row=>row.id===cta.dataset.workshop);
      const state=doc.querySelector('#evento .event-state');
      if(error||!event){if(state)state.textContent='CONSULTA LA DISPONIBILIDAD AL ACCEDER';return;}
      if(state)state.textContent=event.is_open?'INSCRIPCIONES ABIERTAS · 1.ª EDICIÓN':'INSCRIPCIONES CERRADAS · 1.ª EDICIÓN';
      if(!event.is_open)cta.textContent='Consultar mi inscripción';
    }).catch(()=>{const state=doc.querySelector('#evento .event-state');if(state)state.textContent='CONSULTA LA DISPONIBILIDAD AL ACCEDER';});
  }
  cta?.addEventListener('click',()=>{if(!user){try{doc.defaultView.sessionStorage.setItem('7p-preinscription','1');}catch{}openAuth();}else{root.scrollIntoView({behavior:'smooth'});void load();}});
  return {setUser(next){
    if(next?.id===user?.id)return;
    revision++;user=next;content.replaceChildren();msg.textContent='';refresh.hidden=!user;root.hidden=!user;
    if(user){void load();let pending=false;try{pending=doc.defaultView.sessionStorage.getItem('7p-preinscription')==='1';doc.defaultView.sessionStorage.removeItem('7p-preinscription');}catch{}
      if(pending||doc.defaultView.location.hash==='#preinscripción')root.scrollIntoView({behavior:'smooth'});
    }
  }};
}

