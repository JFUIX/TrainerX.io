import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
test('backend parses as ECMAScript module',()=>{execFileSync(process.execPath,['--check','server.mjs'])});
test('browser scripts parse',()=>{
 for(const name of ['public/workspace.js','public/theme.js'])new Function(readFileSync(name,'utf8'));
});
test('docker image includes UI',()=>{const file=readFileSync('Dockerfile','utf8');assert.match(file,/COPY public \.\/public/)});
test('schema includes payments and training',()=>{const sql=readFileSync('schema.sql','utf8');for(const name of ['fee_payments','workout_plans','diet_plans'])assert.ok(sql.includes(name))});

test('workspace has one entry script and one copy of each enrollment form',()=>{
 const html=readFileSync('public/index.html','utf8');
 const workspace=readFileSync('public/workspace.js','utf8');
 assert.equal((html.match(/<script src="\/workspace\.js" defer><\/script>/g)||[]).length,1);
 assert.equal((workspace.match(/id="memberForm"/g)||[]).length,1);
 assert.equal((html.match(/id="setupForm"/g)||[]).length,1);
});
test('Docker image includes database reset utility',()=>{const file=readFileSync('Dockerfile','utf8');assert.match(file,/COPY[^\n]*reset-once\.mjs/)});

test('plans and merged membership management are reachable',()=>{const html=readFileSync('public/workspace.js','utf8');assert.match(html,/if\(view==='Plans'\)/);assert.match(html,/if\(view==='Members'&&\['owner','reception'\]/);assert.doesNotMatch(html,/if\(view==='Memberships'\)/);assert.match(html,/id="membershipForm"/);assert.match(html,/,'planForm','Create plan'\)/);assert.match(html,/bind\('planForm',/)});


test('gym currency can only be changed in workspace settings',()=>{
 const workspace=readFileSync('public/workspace.js','utf8');
 const dashboard=workspace.slice(workspace.indexOf('function renderInsight('),workspace.indexOf("if(name==='Settings')"));
 assert.doesNotMatch(dashboard,/Display currency|gym-account\/currency/);
 assert.equal((workspace.match(/id="settingsCurrency"/g)||[]).length,1);
 assert.equal((workspace.match(/api\('\/gym-account\/currency','PUT'/g)||[]).length,1);
 assert.doesNotMatch(workspace,/Fee \(PKR\)|Amount received \(PKR\)|Monthly fee PKR/);
});

test('marketing homepage preserves the existing sign-in and trial routes',()=>{
 const server=readFileSync('server.mjs','utf8');
 const marketing=readFileSync('public/marketing.html','utf8');
 const login=readFileSync('public/index.html','utf8');
 assert.ok(server.includes("app.get('/',"));
 assert.ok(server.includes("'public','marketing.html'"));
 assert.ok(server.includes("app.get(['/admin','/gym'],"));
 assert.ok(marketing.includes('href="/gym#login"'));
 assert.ok(marketing.includes('href="/signup"'));
 assert.ok(marketing.includes('src="/theme.js"'));
 assert.ok(marketing.includes('href="/theme.css"'));
 assert.ok(login.includes('id="loginFooter"'));
 assert.ok(login.includes('One workspace. A gym that runs better.'));
 const script=marketing.match(/<script>([\s\S]*?)<\/script>/);
 assert.ok(script);
 new Function(script[1]);
});

// Keep visual headings and interface copy free from decorative dash separators.
test('public marketing and workspace text have no decorative dash separators',()=>{
 const marketing=readFileSync('public/marketing.html','utf8');
 const workspace=readFileSync('public/workspace.js','utf8');
 assert.doesNotMatch(marketing,/\.kicker::?before\s*\{/);
 assert.doesNotMatch(marketing,/[\u2013\u2014\u2212]/);
 assert.doesNotMatch(workspace,/[\u2013\u2014]/);
});
