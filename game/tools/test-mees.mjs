// The Mee data: six different Mees, codes that survive saving, bad codes refused, and closed parts that go back to the Mee's own.
import assert from 'node:assert/strict'
import {MEES,PARTS,KEYS,EDITOR,START,pack,unpack,stock,readSeats} from '../mees.js'
assert.equal(MEES.length,6);assert.equal(new Set(MEES.map(m=>m.id)).size,6)
for(const [k,m] of MEES.entries()){assert.deepEqual(unpack(stock(k)),{base:k,look:m.look});for(const n of MEES)if(n!==m)assert(KEYS.filter(p=>n.look[p]!==m.look[p]).length>=8,m.name+' is too close to '+n.name)}
assert.equal(new Set(MEES.map(m=>m.look.hair)).size,6);assert.equal(new Set(MEES.map(m=>m.look.topTone)).size,6)
for(const p of KEYS)for(let i=0;i<PARTS[p].list.length;i++){const look={...MEES[0].look,[p]:i};assert.deepEqual(unpack(pack(0,look)).look,look)}
for(const bad of [null,1,{},'','m1','m19'+stock(0).slice(3),stock(0)+'0','m2'+stock(0).slice(2),stock(0).slice(0,-1)+'z',stock(0).slice(0,-1)+'<'])assert.equal(unpack(bad),null,String(bad))
assert.deepEqual(readSeats(null),START);assert.deepEqual(readSeats(['x',stock(5)]),[START[0],stock(5)])
const was=EDITOR.parts,mine=pack(2,{...MEES[2].look,hat:4,skin:7});EDITOR.parts=['hat'];assert.deepEqual(unpack(readSeats([mine])[0]).look,{...MEES[2].look,hat:4});EDITOR.parts=was;EDITOR.on=false;assert.equal(readSeats([mine])[0],stock(2))
console.log('PASS six Mees, '+KEYS.length+' parts, codes, bad data and closed parts')
