(function(){
var b=document.querySelector('.menu-b'),m=document.querySelector('.mnav');
if(b&&m)b.addEventListener('click',function(){var o=m.classList.toggle('open');b.setAttribute('aria-expanded',o)});

(function(){
var c=document.getElementById('calc');if(!c)return;
var tot=document.getElementById('calc-total'),f=c.querySelectorAll('input[name=forfait]'),o=c.querySelectorAll('input[name=opt]'),last='';
function calc(){
 var r=c.querySelector('input[name=forfait]:checked');if(!r)return;
 var i=+r.dataset.int,e=+r.dataset.ext,t=+r.value,parts=[r.dataset.n];
 o.forEach(function(x){var on=x.checked;var k=x.dataset.k;var q=k==='antibact'?i:e;x.disabled=(q===0);if(q===0&&on){x.checked=false;on=false}
  if(on){t+=(+x.value)*q;parts.push(x.dataset.n)}});
 tot.textContent=t;last='Estimation du site : '+parts.join(' + ')+' = '+t+' € TTC.';
}
[].forEach.call(f,function(x){x.addEventListener('change',calc)});[].forEach.call(o,function(x){x.addEventListener('change',calc)});calc();
var go=document.getElementById('calc-go');
if(go)go.addEventListener('click',function(){var m=document.querySelector('#devis-form textarea[name=message]');if(m&&!m.value)m.value=last});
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
