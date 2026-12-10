(() => {
  const routes={mision:'asociacion.html',transparencia:'transparencia.html',actividades:'actividades.html',evento:'evento.html',asociados:'cuenta.html',preinscripcion:'cuenta.html#preinscripcion',noticias:'actualidad.html',newsHeading:'actualidad.html#newsHeading','noticia-pinceladas-del-caos':'actualidad.html#noticia-pinceladas-del-caos',videos:'galeria.html',contacto:'contacto.html'};
  // Preserve old shared links without discarding authentication tokens or errors.
  if ((location.pathname==='/' || location.pathname.endsWith('/index.html')) && !location.search) {
    const target=routes[location.hash.slice(1)];
    if(target) {location.replace(new URL(target,location.href));return;}
    if(/(?:access_token=|error=|type=recovery)/.test(location.hash)) {location.replace('cuenta.html'+location.hash);return;}
  }
  const year=document.querySelector('#year');if(year)year.textContent=new Date().getFullYear();
  if(!document.querySelector('#authDialog'))document.querySelector('#menuBtn')?.addEventListener('click',()=>{
    const nav=document.querySelector('#mainNav'),button=document.querySelector('#menuBtn');
    const open=nav.classList.toggle('open');button.setAttribute('aria-expanded',String(open));
  });
})();
