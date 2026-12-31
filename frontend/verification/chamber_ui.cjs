const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true})
 try{
 const page=await b.newPage({viewport:{width:1540,height:950}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:8021');const btn=n=>page.getByRole('button',{name:n,exact:true})
 await btn('Sandbox').click()
 const list=page.locator('.ch-list button[aria-pressed]')
 await list.nth(49).waitFor()
 const names=(await list.allTextContents()).map(n=>n.trim())
 for(const n of names){
 await btn(n).click();await btn('Introduce '+n).click()
 await page.locator('.ch-present button').first().waitFor()
 await page.locator('.ch-view title').filter({hasText:new RegExp('^'+n+'$')}).waitFor({state:'attached'})
 await page.locator('.ch-present button[aria-label^=Remove]').click()
 await page.locator('.ch-present button').first().waitFor({state:'detached'})
 }
 await btn('Magnet').click();await btn('Introduce Magnet').click()
 await btn('Initiate Experiment').click()
 await page.getByRole('textbox',{name:'Message',exact:true}).fill('Inspect the magnet.')
 await btn('Send').click()
 await page.locator('.ch-log article[data-category="NEW MEMORY"]').first().waitFor({timeout:65000})
 for(const n of ['Mirror','Potted plant','Black hole anomaly','Desk lamp','Pendulum','Cat']){
 await btn(n).click();await btn('Introduce '+n).click()
 }
 await btn('Suspend Experiment').click()
 await btn('Resume Experiment').waitFor()
 await page.screenshot({path:process.env.CHAMBER_SCREENSHOT || require('node:path').join(require('node:os').tmpdir(),'aig-chamber.png'),fullPage:true})
 console.log('All 50 rendered and removed; autonomous investigation, conversation, memory and suspension passed.',errors)
 if(errors.length)throw Error('Browser errors')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
