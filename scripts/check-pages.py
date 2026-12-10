from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

pages=['index.html','asociacion.html','transparencia.html','actividades.html','evento.html','cuenta.html','actualidad.html','contacto.html','galeria.html']
class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=[];self.h1=0;self.links=[];self.scripts=[];self.in_nav=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a:self.ids.append(a['id'])
        if tag=='h1':self.h1+=1
        if tag=='nav':self.in_nav=True
        if tag=='a':self.links.append((a.get('href',''),self.in_nav))
        if tag=='script':self.scripts.append(urlparse(a.get('src','')).path)
    def handle_endtag(self,tag):
        if tag=='nav':self.in_nav=False

documents={}
for path in pages:
    p=Page();p.feed(Path(path).read_text(encoding='utf8'));documents[path]=p
    assert p.h1==1,(path,'heading',p.h1)
    assert len(p.ids)==len(set(p.ids)),(path,'duplicate ids')
    assert ('memberPanel' in p.ids)==(path=='cuenta.html'),(path,'private UI')
    assert ('app.js' in p.scripts)==(path=='cuenta.html'),(path,'private bundle')
    assert 'navigation.js' in p.scripts,(path,'navigation')
    for href,nav in p.links:
        assert not(nav and href.startswith('#')),(path,'anchor navigation',href)
for path,p in documents.items():
    for href,_ in p.links:
        url=urlparse(href)
        if url.scheme or url.netloc:continue
        target=url.path or path
        if target in documents and url.fragment:assert url.fragment in documents[target].ids,(path,href)
        if url.path and url.path.endswith('.html'):assert Path(url.path).exists(),(path,'missing page',href)
print('OK: 9 pages, headings, navigation, local links, private account UI and scripts.')
