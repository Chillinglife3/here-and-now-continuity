const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('dist/app.js','utf8');
const expiry=src.slice(src.indexOf('function expiry('),src.indexOf('\nfunction connect('));
function run(date,time){const RealDate=Date;class FakeDate extends RealDate{constructor(...args){super(...(args.length?args:[date]))}static now(){return new RealDate(date).getTime()}};return vm.runInNewContext(expiry+';expiry(time)',{Date:FakeDate,Intl,time})}
assert.equal(new Date(run('2026-11-28T12:00:00Z','היום')).toISOString(),'2026-11-28T22:00:00.000Z');
assert.equal(new Date(run('2026-11-28T12:00:00Z','מחר')).toISOString(),'2026-11-29T22:00:00.000Z');
assert.equal(new Date(run('2026-07-01T12:00:00Z','היום')).toISOString(),'2026-07-01T21:00:00.000Z');
assert.equal(new Date(run('2026-11-28T12:00:00Z','עכשיו')).toISOString(),'2026-11-28T13:00:00.000Z');
assert.equal(new Date(run('2026-11-28T23:00:00Z','היום')).toISOString(),'2026-11-29T22:00:00.000Z');
const escapeLine=src.split('\n').find(l=>l.startsWith('const esc='));const escaped=vm.runInNewContext(escapeLine+`;esc('<img src=x onerror="alert(1)">&')`);assert.equal(escaped,'&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;');
console.log('PASS 6 assertions: winter/summer/rollover/relative expiry and HTML escaping. Not server security tests.');
