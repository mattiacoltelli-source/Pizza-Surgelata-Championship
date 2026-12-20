// Prova a due telefoni contro il database VERO (crea e poi lascia una stanza di prova). Non fa parte di npm test.
// Uso: python3 -m http.server 8777  poi  node tests/online.test.cjs   (serve Playwright installato)
const {chromium}=require('playwright');
const U='http://localhost:8777/index.html';
(async()=>{
 const b=await chromium.launch();
 const mk=async()=>{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await c.newPage();p.errs=[];
  p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))p.errs.push(m.text())});return p;};
 const H=await mk(), G=await mk();
 await H.goto(U);await H.waitForTimeout(500);
 await H.click('[data-modo=online]');await H.waitForSelector('[data-on-nome]');
 await H.fill('[data-on-nome]','Mattia');await H.click('[data-on=crea]');
 await H.waitForSelector('.codice');const code=(await H.textContent('.codice')).trim();console.log('code',code);
 await G.goto(U);await G.waitForTimeout(300);await G.click('[data-modo=online]');await G.waitForSelector('[data-on-nome]');
 await G.fill('[data-on-nome]','Luca');await G.fill('[data-on-codice]',code);await G.click('[data-on=entra]');
 await G.waitForSelector('.codice');
 await H.waitForFunction(()=>document.querySelectorAll('#lista-giudici li').length===2,null,{timeout:8000});console.log('host vede 2 giudici (realtime/polling)');
 // host imposta 2 pizze
 for(let i=0;i<3;i++){await H.click('[data-on-pizze="-1"]');}
 await H.fill('[data-on-marca="0"]','Buitoni'); // subito "Inizia": la marca non deve andare persa
 await H.click('[data-on=inizia]');
 await G.waitForSelector('[data-on-vota]',{timeout:8000});
 const vota=async(p,pi,val)=>{await p.click(`[data-on-vota="${pi}"]`);for(let k=0;k<9;k++)await p.click(`[data-c="${k}"][data-v="${val}"]`);await p.click('#conferma');await p.waitForSelector('[data-on-vota]');};
 await vota(H,0,8);await vota(H,1,6);
 console.log('host svela abilitato prima degli altri?',await H.locator('[data-on=svela]').isDisabled());
 await vota(G,0,5);await vota(G,1,9);
 await H.waitForFunction(()=>!document.querySelector('[data-on=svela]').disabled,null,{timeout:8000});
 await H.locator('[data-on=svela]').dispatchEvent('click');
 await G.waitForFunction(()=>!document.getElementById('finale').hidden,null,{timeout:8000});console.log('cerimonia parte anche sul guest');
 await H.waitForFunction(()=>!document.getElementById('finale').hidden);
 await H.waitForSelector('#c-b-esci');await G.waitForSelector('#c-b-esci');
 await G.locator('#c-b-esci').dispatchEvent('click');
 await G.waitForSelector('.classifica',{timeout:8000});
 console.log('guest risultati:',(await G.locator('.classifica li b').allTextContents()).join(' > '),'| bottone nuova per guest:',await G.locator('[data-act=nuova]').count());
 await H.locator('#c-b-esci').dispatchEvent('click');
 await H.waitForSelector('.classifica',{timeout:8000});
 console.log('host risultati:',(await H.locator('.classifica li b').allTextContents()).join(' > '),'| medie:',(await H.locator('.mediafin').allTextContents()).join(','),'| bottone nuova host:',await H.locator('[data-act=nuova]').count());
 await G.waitForTimeout(1500);
 console.log('guest dopo finish ancora risultati:',await G.locator('.classifica').count());
 // rientro: ricarica il guest
 await G.reload();await G.waitForSelector('.classifica',{timeout:8000});console.log('guest ricaricato: rientra nei risultati');
 console.log('errori',H.errs,G.errs);
 if(H.errs.length||G.errs.length||!/Buitoni/.test(await H.locator('.classifica').textContent())){console.error('FAIL');process.exit(1)}
 await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
