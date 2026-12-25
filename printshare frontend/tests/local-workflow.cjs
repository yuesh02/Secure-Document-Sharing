const {chromium} = require('playwright-core');
const {randomUUID, randomBytes} = require('node:crypto');
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
const base=process.env.SECURE_PRINT_API_URL || 'http://127.0.0.1:8080';
const portal=process.env.TEST_PORTAL || 'http://localhost:3000';
const id=randomUUID(), password=randomBytes(24).toString('hex');
async function api(path,body,token) {
 const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token ? {Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 if(!res.ok) throw Error(path+' '+res.status);
 return res.status===204?null:res.text().then(t=>t?JSON.parse(t):null);
}
const email='shop-'+id+'@example.test', owner='owner-'+id+'@example.test';
async function register(email,role) {
 const page=await browser.newPage();
 await page.goto(portal+'/register');
 await page.getByPlaceholder('Enter your full name').fill(role+' '+id);
 await page.getByPlaceholder('Enter your email').fill(email);
 await page.getByPlaceholder('Minimum 8 characters').fill(password);
 await page.locator('select').selectOption(role);
 const signup=page.waitForResponse(r=>r.url().endsWith('/auth/signup'));
 await page.locator('button[type=submit]').click();
 const registered=await (await signup).json();
 await page.waitForURL('**/login');
 await page.close();
 return registered.id;
}
const shopId=await register(email,'PRINT_SHOP');
await register(owner,'USER');
async function login(email,pw) {
 const page=await browser.newPage();
 page.on('dialog',d=>d.accept());
 await page.goto(portal+'/login');
 await page.locator('input[type=email]').fill(email);
 await page.locator('input[type=password]').fill(pw);
 await page.getByRole('button',{name:'Sign In',exact:true}).click();
 await page.waitForURL('**/dashboard');
 return page;
}
const admin=await login('admin@secureprint.local',process.env.LOCAL_VERIFY_ADMIN);
await admin.goto(portal+'/admin/print-shops');
const row=admin.getByRole('row').filter({hasText:email});
await row.getByTitle('Approve').click();
await row.waitFor({state:'detached'});
console.log('Administrator approved registered shop in browser');
const adminSession=await admin.evaluate(()=>JSON.parse(sessionStorage.getItem('securePrintSession')));
const device=await api('/admin/print-devices',{shopId,printer:'Microsoft Print to PDF'},adminSession.token);
const shop=await login(email,password), user=await login(owner,password);
const session=await user.evaluate(()=>JSON.parse(sessionStorage.getItem('securePrintSession')));
const cookie=(await user.context().cookies()).find(c=>c.name==='secure_print_refresh');
if (!cookie?.httpOnly || session.refreshToken) throw Error('Refresh credential exposed to page');
const refresh=()=>fetch(base+'/auth/refresh',{method:'POST',headers:{'X-Session-Request':'1','Cookie':cookie.name+'='+cookie.value}});
if (!(await refresh()).ok || (await refresh()).status!==401) throw Error('Refresh rotation failed');
await user.goto(portal+'/user/documents');
await user.getByRole('button',{name:'Create Secure Document'}).click();
await user.locator('input[type=file]').setInputFiles(process.env.TEST_PDF);
await user.getByRole('button',{name:'Upload & Continue'}).click();
const expiry=new Date(Date.now()+15*60*1000);
await user.locator('input[type=datetime-local]').fill(new Date(expiry.getTime()-expiry.getTimezoneOffset()*60000).toISOString().slice(0,16));
await user.getByRole('button',{name:'Create Secure Access'}).click();
await user.getByRole('button',{name:'Copy token'}).waitFor();
const token=await user.getByText('QR access token',{exact:true}).locator('..').locator('p').nth(1).innerText();
await shop.goto(portal+'/shop/scan-token');
const qr = await user.locator('img[alt*="QR"]').evaluate(async img => {
  const canvas=document.createElement('canvas');
  canvas.width=img.naturalWidth; canvas.height=img.naturalHeight;
  canvas.getContext('2d').drawImage(img,0,0);
  return canvas.toDataURL();
});
await shop.evaluate(async src => {
  const img=new Image(); img.src=src; await img.decode();
  navigator.mediaDevices.getUserMedia=async () => {
    const canvas=document.createElement('canvas'); canvas.width=640; canvas.height=480;
    const ctx=canvas.getContext('2d');
    const draw=()=>{ctx.fillStyle='white'; ctx.fillRect(0,0,640,480); ctx.drawImage(img,225,145,190,190);};
    draw(); const timer=setInterval(draw,100);
    const stream=canvas.captureStream(10);
    stream.getVideoTracks()[0].addEventListener('ended',()=>clearInterval(timer));
    return stream;
  };
}, qr);
await shop.getByRole('button',{name:'Scan QR Code'}).click();
await shop.waitForFunction(expected=>document.querySelector('textarea')?.value===expected,token);
console.log('Camera decoding passed using the actual policy QR and a synthetic video stream');
await shop.getByLabel('Workstation printer').selectOption(device.id);
const requestSent=shop.waitForResponse(r=>r.url().endsWith('/requests') && r.request().method()==='POST');
await shop.getByRole('button',{name:'Submit Print Request'}).click(); if (!(await requestSent).ok()) throw Error('Request failed');
await user.goto(portal+'/user/approvals');
await user.getByRole('button',{name:'Approve',exact:true}).first().click();
await user.getByText('Print request approved successfully.').waitFor();
await shop.goto(portal+'/shop/approved-jobs');
await shop.getByRole('button',{name:'Send to printer'}).click();
await shop.getByText(/Queued for two minutes/).waitFor();
console.log('Shop dispatched the job approved by its owner to the enrolled workstation.');
if (process.env.PRINTSHARE_DISPOSABLE === '1') {
  // Simulate an uncertain callback from the test runner, outside the browser.
  const headers={'X-Device-Secret':device.secret};
  const release=await fetch(base+'/agent/claim',{method:'POST',headers});
  const job=release.headers.get('X-Job-Id');
  if(!release.ok || !job) throw Error('Test device did not receive the job');
  await release.arrayBuffer();
  const result=await fetch(base+'/agent/jobs/'+job+'/result',{
    method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({submitted:false})
  });
  if(!result.ok) throw Error('Test device could not report uncertain delivery');
  await admin.getByRole('button',{name:'Resolve printer delivery'}).click();
  const dialog=admin.getByRole('dialog');
  await dialog.getByRole('combobox').selectOption(job);
  await dialog.getByRole('textbox').fill('Test queue checked. No replacement required.');
  await dialog.getByLabel('Close without reissue').check();
  await dialog.getByRole('button',{name:'Save decision'}).click();
  await dialog.waitFor({state:'hidden'});
  await admin.goto(portal+'/admin/documents');
  await admin.getByText('sample.pdf',{exact:true}).first().waitFor();
  await user.goto(portal+'/user/audit');
  await user.getByText('Sent to printer',{exact:true}).first().waitFor();
  console.log('Admin resolution dialog, document list and owner audit rendered in browser.');
}
}finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});

