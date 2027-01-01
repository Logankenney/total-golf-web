// The Mee data: five different Mees, codes that survive saving, bad codes refused, and closed parts that go back to the Mee's own.
import assert from 'node:assert/strict'
import {MEES,PARTS,KEYS,EDITOR,START,pack,unpack,stock,readSeats} from '../mees.js'
assert.equal(MEES.length,5);assert.equal(new Set(MEES.map(m=>m.id)).size,5)
for(const [k,m] of MEES.entries()){assert.deepEqual(unpack(stock(k)),{base:k,look:m.look});for(const n of MEES)if(n!==m)assert(KEYS.filter(p=>n.look[p]!==m.look[p]).length>=8,m.name+' is too close to '+n.name)}
assert.equal(new Set(MEES.map(m=>m.look.hair)).size,5);assert.equal(new Set(MEES.map(m=>m.look.topTone)).size,5)
for(const p of KEYS)for(let i=0;i<PARTS[p].list.length;i++){const look={...MEES[0].look,[p]:i};assert.deepEqual(unpack(pack(0,look)).look,look)}
for(const bad of [null,1,{},'','m1','m19'+stock(0).slice(3),stock(0)+'0','m2'+stock(0).slice(2),stock(0).slice(0,-1)+'z',stock(0).slice(0,-1)+'<'])assert.equal(unpack(bad),null,String(bad))
assert.deepEqual(readSeats(null),START);assert.deepEqual(readSeats(['x',stock(4)]),[START[0],stock(4)])
assert.deepEqual(readSeats(['m13620303c410003c243c',stock(1)]),[stock(3),stock(1)])
for(const [old,k] of [['m11131b50553510gb0bcc',1],['m15102550953601690bfc',4],['m15101504950001690bfc',4],['m13020603c51000742ccc',3],['m10210966e020050e44ee',0],['m11131b505535105b0b6c',1],['m102101600000000a1bcc',0],['m11102042d12101ab3dfb',1],['m120222308233038b04cc',2],['m15311554950211690bfc',4]])assert.deepEqual(readSeats([old,null]),[stock(k),START[1]])
// Ace keeps the code he always had. A saved Bogey, edited or not, gives the seat its starting Mee.
assert.equal(stock(4)[2],'5');assert.equal(unpack('m14'+stock(4).slice(3)),null);assert.deepEqual(readSeats(['m14'+stock(4).slice(3),stock(4)]),[START[0],stock(4)])
const was=EDITOR.parts,mine=pack(2,{...MEES[2].look,hat:4,skin:7});EDITOR.parts=['hat'];assert.deepEqual(unpack(readSeats([mine])[0]).look,{...MEES[2].look,hat:4});EDITOR.parts=was;EDITOR.on=false;assert.equal(readSeats([mine])[0],stock(2))
console.log('PASS five Mees, '+KEYS.length+' parts, codes, bad data and closed parts')
