import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createDetailsForm} from '../preinscription-form.js';
const user={email:'test@example.invalid',user_metadata:{full_name:'Persona de prueba'}};
test('minors require guardian and accompaniment; total follows added people',()=>{
 const dom=new JSDOM('<main></main>');const doc=dom.window.document;
 const editor=createDetailsForm(doc,user);doc.querySelector('main').append(editor.form);
 const form=editor.form;form.querySelector('[name=phone]').value='600000000';form.querySelector('[name=participant_name]').value='Participante';
 const age=form.querySelector('[name=participant_age]');age.value='8';age.dispatchEvent(new dom.window.Event('input'));
 assert.equal(form.querySelector('[name=guardian]').required,true);assert.equal(form.querySelector('[name=accompaniment]').required,true);
 assert.equal(form.querySelector('[name=contact_email]').readOnly,true);
 assert.throws(()=>editor.read(),/disponibilidad/);
 form.querySelector('[name=availability]').checked=true;
 const data=editor.read();assert.equal(data.minors,1);assert.equal(data.participants,1);assert.equal(data.details.attendees[0].age,8);
 [...form.querySelectorAll('button')].find(b=>b.textContent==='Añadir participante').click();assert.equal(form.querySelectorAll('[name=participant_name]').length,2);
 dom.window.close();
});
test('needs remain optional and require separate explicit consent when filled; content remains plain text',()=>{
 const dom=new JSDOM('<main></main>');const form=createDetailsForm(dom.window.document,user,{needs:'<img src=x>'}).form;
 dom.window.document.querySelector('main').append(form);
 const needs=form.querySelector('[name=needs]'),consent=form.querySelector('[name=needs_consent]');
 assert.equal(consent.required,true);assert.equal(consent.checked,false);assert.equal(form.querySelector('img'),null);
 needs.value='';needs.dispatchEvent(new dom.window.Event('input'));assert.equal(consent.required,false);assert.equal(consent.parentElement.hidden,true);
 dom.window.close();
});
