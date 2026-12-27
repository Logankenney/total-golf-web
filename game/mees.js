// The Mees of Total Golf: six original golfers drawn in code, and everything a player may change on them. Data only, no drawing.
// A Mee here is a player character for this game. It is not one of the Jarvis Mee agents and it does not speak for a product.
// The six below come from the master copy (Jarvis, docs/total-golf/mees). What a player changes is kept apart, as a short code per player.
export const REV='1'
// To limit what players may change later: turn `on` off, or take parts out of `parts`. Nothing else has to change.
export const EDITOR={on:true,parts:['skin','size','build','hair','hairTone','hat','hatTone','eyes','lids','face','glasses','top','topTone','trim','legs','legTone','shoe','glove']}
const CLOTH=[['Pine',0x11705f],['Fairway',0x4f9a3f],['Lime',0xa9cf46],['Sky',0x4aa3df],['Navy',0x25406f],['Iris',0x7a5bd0],['Berry',0xb8396b],['Coral',0xef6f5e],['Flame',0xe8792b],['Sand',0xd9bd86],['Flag Gold',0xf2bd3d],['Cream',0xf6eed8],['White',0xffffff],['Slate',0x64727c],['Charcoal',0x2b343b],['Cocoa',0x6d4630]]
const names=s=>s.split(',').map(n=>[n])
// Order matters: a look is saved as one character per part, in this order. Only add at the end.
export const PARTS={
 skin:{label:'Skin',group:'Body',tones:true,list:[['Porcelain',0xf7d9c4],['Peach',0xf0c09c],['Honey',0xdfa577],['Amber',0xc98a58],['Bronze',0xa86b40],['Umber',0x86502f],['Espresso',0x633822],['Ebony',0x46281b]]},
 size:{label:'Height',group:'Body',list:names('Short,Medium,Tall')},
 build:{label:'Build',group:'Body',list:names('Slim,Regular,Sturdy')},
 hair:{label:'Hair',group:'Hair',list:names('Crop,Crest,Curls,High Tail,Flat Top,Swept,Bob,Locs,Bald')},
 hairTone:{label:'Hair Color',group:'Hair',tones:true,list:[['Black',0x1d1a1c],['Dark Brown',0x3f2a20],['Chestnut',0x74452a],['Copper',0xc25a2a],['Wheat',0xdcb161],['Silver',0xc9d0d3],['Teal',0x1fa79b],['Violet',0x7a5bd0],['Rose',0xe0708f],['Moss',0x6f9440]]},
 hat:{label:'Hat',group:'Hair',list:names('None,Ball Cap,Flat Cap,Visor,Boater,Sweatband,Beanie')},
 hatTone:{label:'Hat Color',group:'Hair',tones:true,list:CLOTH},
 eyes:{label:'Eye Color',group:'Face',tones:true,list:[['Teal',0x16a596],['Green',0x55a83c],['Blue',0x3b8fe0],['Violet',0x8a5fe0],['Amber',0xe09a22],['Brown',0x8a5630],['Rose',0xdf5c80],['Gray',0x7d8e99]]},
 lids:{label:'Eyes',group:'Face',list:names('Bright,Lashes,Sleepy,Happy')},
 face:{label:'Face',group:'Face',list:names('Clean,Freckles,Mustache,Beard,Goatee')},
 glasses:{label:'Glasses',group:'Face',list:names('None,Round,Shades')},
 top:{label:'Top',group:'Outfit',list:names('Polo,Argyle Vest,Hoodie,Stripes,Caddie Bib')},
 topTone:{label:'Top Color',group:'Outfit',tones:true,list:CLOTH},
 trim:{label:'Trim Color',group:'Outfit',tones:true,list:CLOTH},
 legs:{label:'Legs',group:'Outfit',list:names('Trousers,Shorts,Skirt,Plus Fours')},
 legTone:{label:'Leg Color',group:'Outfit',tones:true,list:CLOTH},
 shoe:{label:'Shoe Color',group:'Outfit',tones:true,list:CLOTH},
 glove:{label:'Glove Color',group:'Outfit',tones:true,list:CLOTH}
}
export const KEYS=Object.keys(PARTS)
const at=(part,name)=>{const i=PARTS[part].list.findIndex(o=>o[0]===name);if(i<0)throw Error('No '+part+' '+name);return i}
const mee=(id,name,line,look)=>({id,name,line,look:Object.fromEntries(KEYS.map(k=>[k,at(k,look[k])]))})
export const MEES=[
 mee('birdie','Birdie','Early tee times, big crest, never lays up',{skin:'Honey',size:'Medium',build:'Slim',hair:'Crest',hairTone:'Teal',hat:'None',hatTone:'Pine',eyes:'Teal',lids:'Bright',face:'Clean',glasses:'None',top:'Polo',topTone:'Pine',trim:'Flag Gold',legs:'Shorts',legTone:'Cream',shoe:'White',glove:'White'}),
 mee('divot','Divot','Replaces every one of them, eventually',{skin:'Peach',size:'Short',build:'Sturdy',hair:'Crop',hairTone:'Wheat',hat:'Flat Cap',hatTone:'Slate',eyes:'Green',lids:'Sleepy',face:'Freckles',glasses:'None',top:'Argyle Vest',topTone:'Flag Gold',trim:'Cream',legs:'Plus Fours',legTone:'Slate',shoe:'Cocoa',glove:'Cream'}),
 mee('mully','Mully','Always has one more ball in the pocket',{skin:'Porcelain',size:'Tall',build:'Sturdy',hair:'Curls',hairTone:'Copper',hat:'None',hatTone:'Flame',eyes:'Blue',lids:'Happy',face:'Beard',glasses:'None',top:'Stripes',topTone:'Flame',trim:'Cream',legs:'Trousers',legTone:'Navy',shoe:'White',glove:'White'}),
 mee('linka','Linka','Reads the wind before anyone feels it',{skin:'Espresso',size:'Tall',build:'Slim',hair:'High Tail',hairTone:'Black',hat:'Visor',hatTone:'White',eyes:'Amber',lids:'Lashes',face:'Clean',glasses:'None',top:'Polo',topTone:'Sky',trim:'White',legs:'Skirt',legTone:'Navy',shoe:'Sky',glove:'White'}),
 mee('bogey','Bogey','One over, zero worries',{skin:'Bronze',size:'Medium',build:'Regular',hair:'Flat Top',hairTone:'Violet',hat:'Sweatband',hatTone:'Lime',eyes:'Violet',lids:'Bright',face:'Clean',glasses:'Shades',top:'Hoodie',topTone:'Iris',trim:'Lime',legs:'Shorts',legTone:'Charcoal',shoe:'Lime',glove:'Charcoal'}),
 mee('ace','Ace','Has told the story of that shot since 1974',{skin:'Amber',size:'Medium',build:'Regular',hair:'Swept',hairTone:'Silver',hat:'Boater',hatTone:'Sand',eyes:'Brown',lids:'Bright',face:'Mustache',glasses:'Round',top:'Argyle Vest',topTone:'Berry',trim:'Sand',legs:'Trousers',legTone:'Cream',shoe:'Cocoa',glove:'White'})
]
// A saved look: "m1", the Mee it started from, then one character per part.
export const pack=(k,look)=>'m1'+k.toString(36)+KEYS.map(p=>look[p].toString(36)).join('')
// Anything that is not a clean code gives null, so a look from a file or from another device can be used safely.
export function unpack(code){
 if(typeof code!=='string'||code.length!==3+KEYS.length||!/^m1[0-9a-z]+$/.test(code))return null
 const base=parseInt(code[2],36),look={};if(!MEES[base])return null
 for(let i=0;i<KEYS.length;i++){const v=parseInt(code[3+i],36);if(!PARTS[KEYS[i]].list[v])return null;look[KEYS[i]]=v}
 return {base,look}
}
export const stock=k=>pack(k,MEES[k].look)
// Player 1 starts as Birdie, player 2 as Linka.
export const START=[stock(0),stock(3)]
// What was saved on this device, repaired where needed. A part that is closed in EDITOR goes back to the Mee's own.
export function readSeats(saved){
 return START.map((s,k)=>{const m=unpack(saved?.[k])??unpack(s),own=MEES[m.base].look;for(const p of KEYS)if(!EDITOR.on||!EDITOR.parts.includes(p))m.look[p]=own[p];return pack(m.base,m.look)})
}
export const tone=(look,part)=>PARTS[part].list[look[part]][1]
export const pickName=(look,part)=>PARTS[part].list[look[part]][0]
export const changed=code=>{const m=unpack(code);return !!m&&code!==stock(m.base)}
