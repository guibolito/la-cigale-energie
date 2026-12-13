(function(){
var b=document.querySelector('.menu-b'),m=document.querySelector('.mnav');
if(b&&m)b.addEventListener('click',function(){var o=m.classList.toggle('open');b.setAttribute('aria-expanded',o)});

(function(){
var c=document.getElementById('calc');if(!c)return;
var $=function(s){return c.querySelector(s)},$$=function(s){return [].slice.call(c.querySelectorAll(s))};
var qs=$$('.qty'),chk=$$('.chk input'),mode='one',q={},tot=$('#calc-total'),lines=$('#calc-lines'),est=$('#calc-est'),md=$('#calc-mode');
qs.forEach(function(s){q[s.dataset.k]=s.dataset.k==='mono'?1:0});
var date='',heure='',total=0,recap='',opts={},surdevis=false;
function f(n){return n.toLocaleString('fr-FR')}
function calc(){
 var t=0,base=0,ni=0,ne=0,sp=false,L=[],parts=[];opts={};
 qs.forEach(function(s){var k=s.dataset.k,n=q[k];s.querySelector('output').textContent=n;s.querySelector('.m').disabled=!n;
  if(!n)return;var p=+s.dataset.p*n;t+=p;base+=p;ni+=(+s.dataset.i)*n;ne+=(+s.dataset.e)*n;if(k==='spe')sp=true;L.push([n+' × '+s.dataset.n,p+' €']);parts.push(n+' '+s.dataset.n)});
 var p2=0;surdevis=(q.spe>0)||Math.max(ni,ne)>5;
 chk.forEach(function(x){var k=x.dataset.k;if(!x.checked)return;
  if(k==='anticorr'&&ne){opts[k]=true;var p=(+x.dataset.p)*ne;t+=p;L.push([x.dataset.n+' × '+ne,'+ '+p+' €']);parts.push('anticorrosion')}
  if(k==='passage2'&&base){opts[k]=true;p2=Math.round(base*0.6);L.push(['2e passage à l’automne (−40 %)','+ '+p2+' €']);parts.push('2e passage à l’automne')}});
 if(mode==='year'&&t){var r=Math.round(t*0.1);t-=r;L.push(['Contrat 2 ans −10 %','− '+r+' €']);parts.push('contrat 2 ans')}
 t+=p2;
 total=t;var go=$('#calc-go'),note=$('#calc-note');if(go)go.textContent=surdevis?'Demander mon devis par téléphone →':'Choisir mon créneau →';if(note){note.hidden=!surdevis;note.textContent=q.spe>0?'Gainable, cassette ou console : uniquement sur devis. Pas de réservation en ligne, nous vous rappelons pour un rendez-vous téléphonique.':'Plus de 5 clims : uniquement sur devis. Pas de réservation en ligne, nous vous rappelons pour un rendez-vous téléphonique.'}
 tot.textContent=f(t);md.textContent=mode==='year'?'1er nettoyage':'ponctuel';est.hidden=!sp;
 lines.innerHTML='';L.forEach(function(l){var li=document.createElement('li');li.innerHTML='<span></span><span></span>';li.children[0].textContent=l[0];li.children[1].textContent=l[1];lines.appendChild(li)});
 recap=parts.join(' · ')+' — '+f(t)+' € TTC'+(sp?' (à partir de)':'');
 var g=$('#calc-go');if(g)g.disabled=!t;
}
qs.forEach(function(s){var k=s.dataset.k;s.querySelector('.pl').addEventListener('click',function(){q[k]=Math.min(9,q[k]+1);calc()});s.querySelector('.m').addEventListener('click',function(){q[k]=Math.max(0,q[k]-1);calc()})});
chk.forEach(function(x){x.addEventListener('change',calc)});
$$('.seg button').forEach(function(b){b.addEventListener('click',function(){mode=b.dataset.mode;$$('.seg button').forEach(function(o){o.classList.toggle('on',o===b)});calc()})});
function show(n){$$('.pn').forEach(function(p){p.hidden=+p.dataset.pn!==n});$$('.wiz li').forEach(function(l){l.classList.toggle('on',+l.dataset.w<=Math.min(n,3))});c.scrollIntoView({block:'start',behavior:'smooth'})}
$$('[data-back]').forEach(function(b){b.addEventListener('click',function(){show(+b.dataset.back)})});
function post(u,b){return fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().catch(function(){return{ok:false}}).then(function(j){j._s=r.status;return j})})}
function basket(){return{q:q,o:opts,mode:mode}}
function loadSlots(){
 date='';heure='';$('#to3').disabled=true;$('#days').innerHTML='';$('#hours').innerHTML='';$('#msg2').textContent='Chargement des disponibilités…';
 $('#rc2').textContent=recap;
 post('/api/creneaux',basket()).then(function(j){
  if(!j.ok){$('#msg2').innerHTML='Les créneaux ne sont pas disponibles pour le moment. <a href="#devis">Demandez un devis</a>, nous vous rappelons.';return}
  if(j.agendaOk===false){$('#msg2').textContent='La réservation en ligne du créneau n’est pas disponible pour le moment. Laissez vos coordonnées : nous vous rappelons sous 24 h ouvrées pour fixer le jour.';$('#to3').disabled=false;return}
  if(j.tropLong){$('#msg2').innerHTML='Cette intervention demande plusieurs jours : <a href="#devis">demandez un devis</a>, nous planifions avec vous.';return}
  $('#dur').textContent='Durée prévue sur place : environ '+j.dureeLabel+(j.journeeEntiere?' (journée complète)':'')+'. Nous prévoyons large pour travailler sans précipitation.';
  if(!j.jours.length){$('#msg2').innerHTML='Plus de créneau libre ces prochaines semaines. <a href="#devis">Demandez un devis</a>, nous vous proposons une date.';return}
  $('#msg2').textContent='';
  j.jours.slice(0,14).forEach(function(d){var b=document.createElement('button');b.type='button';b.className='day';b.textContent=d.label;b.addEventListener('click',function(){
   $$('.day').forEach(function(x){x.classList.remove('on')});b.classList.add('on');date=d.date;heure='';$('#to3').disabled=true;
   var h=$('#hours');h.innerHTML='';d.heures.forEach(function(t){var u=document.createElement('button');u.type='button';u.className='hr';u.textContent=t.replace(':','h');u.addEventListener('click',function(){$$('.hr').forEach(function(x){x.classList.remove('on')});u.classList.add('on');heure=t;$('#to3').disabled=false});h.appendChild(u)})});
   $('#days').appendChild(b)});
 }).catch(function(){$('#msg2').innerHTML='Connexion impossible. <a href="#devis">Demandez un devis</a>.'});
}
$('#calc-go').addEventListener('click',function(){if(!total)return;if(surdevis){date='';heure='';$('#rc3').textContent=recap+' · devis par téléphone';show(3);return}show(2);loadSlots()});
$('#to3').addEventListener('click',function(){var d=$('.day.on');$('#rc3').textContent=recap+(d&&heure?' · '+d.textContent+' à '+heure.replace(':','h'):' · date à convenir');show(3)});
var form=$('#resa-form');
form.addEventListener('submit',function(e){e.preventDefault();var m=$('#msg3');m.textContent='';
 var fd=new FormData(form),o={};fd.forEach(function(v,k){o[k]=v});
 if(!o.nom||!/^[+0-9 .()-]{8,}$/.test(o.telephone||'')||!o.commune||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email||'')||!(o.marque||'').trim()){m.textContent='Indiquez votre nom, un téléphone, un e-mail valide, la marque et le modèle de vos unités intérieures, et votre commune.';return}
 if(!form.consentement.checked){m.textContent='Cochez la case de consentement.';return}
 var btn=$('#send');btn.disabled=true;btn.textContent='Envoi…';
 var body=basket();for(var k in o)body[k]=o[k];body.consentement=true;body.date=date;body.heure=heure;
 post('/api/reserver',body).then(function(j){btn.disabled=false;btn.textContent='Envoyer ma demande';
  if(j.ok){$('#done-t').textContent=(date?'Créneau demandé : '+j.quand+'. ':'Demande de devis enregistrée. ')+'Total estimé : '+f(j.total)+' € TTC. Référence '+j.ref+'.';show(4);return}
  if(j._s===409){show(2);loadSlots();$('#msg2').textContent='Ce créneau vient d’être pris. Choisissez-en un autre.';return}
  m.innerHTML='Envoi impossible. Appelez-nous au <a href="tel:+33699058834">06 99 05 88 34</a> ou écrivez-nous sur WhatsApp.'
 }).catch(function(){btn.disabled=false;btn.textContent='Envoyer ma demande';m.innerHTML='Connexion impossible. Appelez-nous au <a href="tel:+33699058834">06 99 05 88 34</a>.'})});
var dv=$('#calc-devis');if(dv)dv.addEventListener('click',function(){var m=document.querySelector('#devis-form textarea[name=message]');if(m&&recap)m.value='Estimation du site : '+recap+'.'});
calc();
})();
var f=document.querySelector('form.f');if(!f)return;
var msg=f.querySelector('.msg');
f.addEventListener('submit',function(e){
 e.preventDefault();
 if(f.site_web&&f.site_web.value)return;
 if(!f.email.value||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value)||!f.marque.value.trim()||!f.nom.value.trim()||!f.telephone.value.trim()||!f.consentement.checked){msg.className='msg err';msg.textContent='Merci de renseigner nom, téléphone, e-mail valide, marque et modèle des unités intérieures, et d’accepter la case de consentement.';return}
 var d=new FormData(f);var btn=f.querySelector('button[type=submit]');btn.disabled=true;
 var wa=function(){
  var t='Bonjour, je souhaite un devis pour le nettoyage de ma climatisation.\nNom : '+f.nom.value+'\nTéléphone : '+f.telephone.value+'\nCommune : '+f.commune.value+'\nEmail : '+f.email.value+'\nMarque/modèle : '+f.marque.value+'\nNombre de clims : '+f.nb.value+(f.message.value?'\nMessage : '+f.message.value:'');
  window.location.href='https://wa.me/'+f.dataset.wa+'?text='+encodeURIComponent(t);
 };
 var map={'Particulier':'particulier','Professionnel / artisan':'professionnel','Agence ou conciergerie':'agence','Syndic / copropriété':'syndic'};
 var payload={nom:f.nom.value,telephone:f.telephone.value,email:f.email.value,commune:f.commune.value,site_web:f.site_web.value,consentement:f.consentement.checked,besoin:'Entretien',demandeur:map[f.demandeur.value]||'particulier',
  marque:f.marque.value,message:'[Nettoyage – '+f.nb.value+' clim(s)] '+f.message.value};
 fetch(f.dataset.api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}).then(function(r){
  if(!r.ok)throw 0;msg.className='msg ok';msg.textContent='Merci ! Votre demande est envoyée. Nous vous répondons sous 24 h ouvrées.';f.reset();btn.disabled=false;
 }).catch(function(){msg.className='msg err';msg.textContent='Envoi automatique indisponible : nous ouvrons WhatsApp pour que votre demande nous parvienne tout de suite.';btn.disabled=false;setTimeout(wa,1200)});
});
})();
