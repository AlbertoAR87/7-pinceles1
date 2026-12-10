import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
const pages=['index.html','asociacion.html','transparencia.html','actividades.html','evento.html','cuenta.html','actualidad.html','contacto.html','galeria.html'];
test('pages have their own content and navigation points to documents; only account loads private UI',async()=>{
 for(const page of pages){
  const dom=new JSDOM(await readFile(page,'utf8'));const doc=dom.window.document;
  assert.equal(doc.querySelectorAll('h1').length,1,page);
  assert.equal(doc.querySelectorAll('#mainNav').length,1,page);
  for(const a of doc.querySelectorAll('#mainNav a'))assert.ok(!a.getAttribute('href').startsWith('#'),page+' '+a.textContent);
  const ids=[...doc.querySelectorAll('[id]')].map(e=>e.id);assert.equal(ids.length,new Set(ids).size,page);
  assert.equal(Boolean(doc.querySelector('#memberPanel')),page==='cuenta.html',page);
  assert.equal(Boolean(doc.querySelector('script[src^="app.js"]')),page==='cuenta.html',page);
  dom.window.close();
 }
});
test('account pages never load third-party analytics even with prior consent',async()=>{
 const dom=new JSDOM('<body></body>',{url:'https://sietepinceles.es/cuenta.html',runScripts:'outside-only'});
 dom.window.localStorage.setItem('7p-analytics-consent-v1',JSON.stringify({choice:'accepted',expires:Date.now()+10000}));
 dom.window.eval(await readFile('analytics.js','utf8'));assert.equal(dom.window.document.querySelector('script'),null);dom.window.close();
});
