#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.join(__dirname,'assets/models');
const manifests=fs.readdirSync(root).filter(x=>/^import-\d+\.json$/.test(x)).flatMap(x=>JSON.parse(fs.readFileSync(path.join(root,x))).manifest);
const expected=new Map(manifests.map(x=>[x.dest+'.glb',x]));
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const files=walk(root).filter(x=>x.endsWith('.glb'));assert.equal(expected.size,55);assert.equal(files.length,55);
function validateGLB(file,rel,meta){const b=fs.readFileSync(file);assert(meta,'unexpected '+rel);assert(b.length>=20,rel);assert.equal(b.toString('ascii',0,4),'glTF',rel);assert.equal(b.readUInt32LE(4),2,rel);assert.equal(b.readUInt32LE(8),b.length,rel);assert.equal(b.length,meta.bytes,rel);assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),meta.sha,rel);let json,bin=0;
for(let off=12;off<b.length;){assert(off+8<=b.length,rel);const n=b.readUInt32LE(off),t=b.readUInt32LE(off+4);off+=8;assert(n%4===0&&off+n<=b.length,rel);if(t===0x4e4f534a)json=JSON.parse(b.toString('utf8',off,off+n));else if(t===0x004e4942)bin=n;off+=n;}
assert(json?.asset?.version==='2.0'&&json.meshes?.length,rel);assert((json.buffers?.[0]?.byteLength||0)<=bin,rel);for(const a of [...(json.buffers||[]),...(json.images||[])])assert(!a.uri||a.uri.startsWith('data:'),rel+' external resource');assert.deepEqual((json.animations||[]).map(x=>x.name||''),meta.clips,rel);}
for(const file of files){
 const rel=path.relative(root,file).split(path.sep).join('/');
 validateGLB(file,rel,expected.get(rel));
}
const generatedRoot=path.join(__dirname,'asset-studio/generated');
const generated=JSON.parse(fs.readFileSync(path.join(generatedRoot,'manifest.json'))).assets;
const generatedPaths=new Set();
for(const entry of generated){
 assert(/^asset-studio\/generated\/[a-z0-9_-]+\/[a-z0-9_-]+\.glb$/.test(entry.path),entry.path);
 assert(!generatedPaths.has(entry.path),entry.path);
 generatedPaths.add(entry.path);
 const file=path.join(__dirname,entry.path);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),entry.sha256,entry.path);
 validateGLB(file,entry.path,entry);
}
assert.deepEqual(walk(generatedRoot).filter(x=>x.endsWith('.glb')).map(x=>path.relative(__dirname,x).split(path.sep).join('/')).sort(),[...generatedPaths].sort());
console.log('PASS: '+files.length+' legacy and '+generated.length+' generated GLBs, headers, provenance, embedded resources and animation names.');
