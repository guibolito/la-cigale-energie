(function(){
var b=document.querySelector('.menu-b'),m=document.querySelector('.mnav');
if(b&&m)b.addEventListener('click',function(){var o=m.classList.toggle('open');b.setAttribute('aria-expanded',o)});

(function(){
var c=document.getElementById('calc');if(!c)return;
var steps=[].slice.call(c.querySelectorAll('.qty')),chk=[].slice.call(c.querySelectorAll('.chk input')),mode='one',last='';
var tot=document.getElementById('calc-total'),lines=document.getElementById('calc-lines'),est=document.getElementById('calc-est'),md=document.getElementById('calc-mode');
var q={};steps.forEach(function(s){q[s.dataset.k]=s.dataset.k==='mono'?1:0;});
function f(n){return n.toLocaleString('fr-FR')}
function calc(){
 var t=0,ni=0,ne=0,sp=false,L=[],parts=[];
 steps.forEach(function(s){var k=s.dataset.k,n=q[k];s.querySelector('output').textContent=n;s.querySelector('.m').disabled=!n;
  if(!n)return;var p=+s.dataset.p*n;t+=p;ni+=(+s.dataset.i)*n;ne+=(+s.dataset.e)*n;if(k==='spe')sp=true;
  L.push([n+' × '+s.dataset.n,p+' €']);parts.push(n+' '+s.dataset.n);});
 chk.forEach(function(x){var k=x.dataset.k,n=k==='antibact'?ni:ne;if(k==='acces'||k==='hp')n=ne;x.disabled=!n&&!x.checked&&false;
  if(x.checked&&n){var p=(+x.dataset.p)*n;t+=p;L.push([x.dataset.n+' × '+n,'+ '+p+' €']);parts.push(x.dataset.n)}});
 if(mode==='year'&&t){var r=Math.round(t*0.1);t-=r;L.push(['Contrat annuel −10 %','− '+r+' €']);parts.push('contrat annuel')}
 tot.textContent=f(t);md.textContent=mode==='year'?'par an':'ponctuel';est.hidden=!sp;
 lines.innerHTML='';L.forEach(function(l){var li=document.createElement('li');li.innerHTML='<span></span><span></span>';li.children[0].textContent=l[0];li.children[1].textContent=l[1];lines.appendChild(li)});
 last=t?'Estimation du site : '+parts.join(', ')+' = '+t+' € TTC'+(sp?' (à partir de)':'')+'.':'';
}
steps.forEach(function(s){var k=s.dataset.k;s.querySelector('.pl').addEventListener('click',function(){q[k]=Math.min(9,q[k]+1);calc()});s.querySelector('.m').addEventListener('click',function(){q[k]=Math.max(0,q[k]-1);calc()})});
chk.forEach(function(x){x.addEventListener('change',calc)});
[].forEach.call(c.querySelectorAll('.seg button'),function(b){b.addEventListener('click',function(){mode=b.dataset.mode;[].forEach.call(c.querySelectorAll('.seg button'),function(o){o.classList.toggle('on',o===b)});calc()})});
calc();
var go=document.getElementById('calc-go');
if(go)go.addEventListener('click',function(){var m=document.querySelector('#devis-form textarea[name=message]');if(m&&last)m.value=last});
})();
var f=document.querySelector('form.f');if(!f)return;
var msg=f.querySelector('.msg');
f.addEventListener('submit',function(e){
 e.preventDefault();
 if(f.site_web&&f.site_web.value)return;
 var d=new FormData(f);var btn=f.querySelector('button[type=submit]');btn.disabled=true;
 var wa=function(){
  var t='Bonjour, je souhaite un devis pour le nettoyage de ma climatisation.\nNom : '+f.nom.value+'\nTéléphone : '+f.telephone.value+'\nCommune : '+f.commune.value+'\nNombre de clims : '+f.nb.value+(f.message.value?'\nMessage : '+f.message.value:'');
  window.location.href='https://wa.me/'+f.dataset.wa+'?text='+encodeURIComponent(t);
 };
 var map={'Particulier':'particulier','Professionnel / artisan':'professionnel','Agence ou conciergerie':'agence','Syndic / copropriété':'syndic'};
 var payload={nom:f.nom.value,telephone:f.telephone.value,email:f.email.value,commune:f.commune.value,site_web:f.site_web.value,consentement:f.consentement.checked,besoin:'Entretien',demandeur:map[f.demandeur.value]||'particulier',
  message:'[Nettoyage – '+f.nb.value+' clim(s)] '+f.message.value};
 fetch(f.dataset.api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}).then(function(r){
  if(!r.ok)throw 0;msg.className='msg ok';msg.textContent='Merci ! Votre demande est envoyée. Nous vous répondons sous 24 h ouvrées.';f.reset();btn.disabled=false;
 }).catch(function(){msg.className='msg err';msg.textContent='Envoi automatique indisponible : nous ouvrons WhatsApp pour que votre demande nous parvienne tout de suite.';btn.disabled=false;setTimeout(wa,1200)});
});
})();
