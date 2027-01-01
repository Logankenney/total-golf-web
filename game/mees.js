// The Mees of Total Golf: five original golfers with real-life proportions, drawn in code, and everything a player may change on them. Data only, no drawing.
// A Mee here is a player character for this game. It is not one of the Jarvis Mee agents and it does not speak for a product.
// The five below come from the master copy (Jarvis, docs/total-golf/mees). What a player changes is kept apart, as a short code per player.
export const REV='10'
// To limit what players may change later: turn `on` off, or take parts out of `parts`. Nothing else has to change.
export const EDITOR={on:true,parts:['skin','size','build','hair','hairTone','hat','hatTone','eyes','lids','face','glasses','top','topTone','trim','legs','legTone','shoe','glove']}
const CLOTH=[['Pine',0x11705f],['Fairway',0x4f9a3f],['Lime',0xa9cf46],['Sky',0x4aa3df],['Navy',0x25406f],['Iris',0x7a5bd0],['Berry',0xb8396b],['Coral',0xef6f5e],['Flame',0xe8792b],['Sand',0xd9bd86],['Flag Gold',0xf2bd3d],['Cream',0xf6eed8],['White',0xffffff],['Slate',0x64727c],['Charcoal',0x2b343b],['Cocoa',0x6d4630],['Red',0xd3302f]]
const names=s=>s.split(',').map(n=>[n])
// Order matters: a look is saved as one character per part, in this order. Only add at the end.
export const PARTS={
 skin:{label:'Skin',group:'Body',tones:true,list:[['Porcelain',0xf7d9c4],['Peach',0xf0c09c],['Honey',0xdfa577],['Amber',0xc98a58],['Bronze',0xa86b40],['Umber',0x86502f],['Espresso',0x633822],['Ebony',0x46281b]]},
 size:{label:'Height',group:'Body',list:names('Short,Medium,Tall,Very Short,Very Tall,Tiny')},
 build:{label:'Build',group:'Body',list:names('Slim,Regular,Sturdy')},
 hair:{label:'Hair',group:'Hair',list:names('Crop,Crest,Curls,High Tail,Flat Top,Swept,Bob,Locs,Bald,Shaggy,Short Curls,Bun,Messy,Long')},
 hairTone:{label:'Hair Color',group:'Hair',tones:true,list:[['Black',0x1d1a1c],['Dark Brown',0x3f2a20],['Chestnut',0x74452a],['Copper',0xc25a2a],['Wheat',0xdcb161],['Silver',0xc9d0d3],['Teal',0x1fa79b],['Violet',0x7a5bd0],['Rose',0xe0708f],['Moss',0x6f9440]]},
 hat:{label:'Hat',group:'Hair',list:names('None,Ball Cap,Flat Cap,Visor,Boater,Sweatband,Beanie')},
 hatTone:{label:'Hat Color',group:'Hair',tones:true,list:CLOTH},
 eyes:{label:'Eye Color',group:'Face',tones:true,list:[['Teal',0x16a596],['Green',0x55a83c],['Blue',0x3b8fe0],['Violet',0x8a5fe0],['Amber',0xe09a22],['Brown',0x8a5630],['Rose',0xdf5c80],['Gray',0x7d8e99]]},
 lids:{label:'Eyes',group:'Face',list:names('Bright,Lashes,Sleepy,Happy')},
 face:{label:'Face',group:'Face',list:names('Clean,Freckles,Mustache,Beard,Goatee,Laugh Lines,Grandpa')},
 glasses:{label:'Glasses',group:'Face',list:names('None,Round,Shades')},
 top:{label:'Top',group:'Outfit',list:names('Polo,Argyle Vest,Hoodie,Stripes,Caddie Bib,Flannel')},
 topTone:{label:'Top Color',group:'Outfit',tones:true,list:CLOTH},
 trim:{label:'Trim Color',group:'Outfit',tones:true,list:CLOTH},
 legs:{label:'Legs',group:'Outfit',list:names('Trousers,Shorts,Skirt,Plus Fours,Ripped Jeans')},
 legTone:{label:'Leg Color',group:'Outfit',tones:true,list:CLOTH},
 shoe:{label:'Shoe Color',group:'Outfit',tones:true,list:CLOTH},
 glove:{label:'Glove Color',group:'Outfit',tones:true,list:CLOTH}
}
export const KEYS=Object.keys(PARTS)
const at=(part,name)=>{const i=PARTS[part].list.findIndex(o=>o[0]===name);if(i<0)throw Error('No '+part+' '+name);return i}
const mee=(id,name,line,look)=>({id,name,line,look:Object.fromEntries(KEYS.map(k=>[k,at(k,look[k])]))})
export const MEES=[
 mee('duff','Duff','Up too late, still never lays up',{skin:'Honey',size:'Medium',build:'Regular',hair:'Messy',hairTone:'Chestnut',hat:'None',hatTone:'Charcoal',eyes:'Green',lids:'Sleepy',face:'Clean',glasses:'None',top:'Flannel',topTone:'Pine',trim:'Charcoal',legs:'Ripped Jeans',legTone:'Navy',shoe:'Charcoal',glove:'Charcoal'}),
 mee('dot','Dot','Never long, never in trouble',{skin:'Peach',size:'Tiny',build:'Regular',hair:'Bun',hairTone:'Silver',hat:'None',hatTone:'Iris',eyes:'Brown',lids:'Happy',face:'Laugh Lines',glasses:'Round',top:'Polo',topTone:'Red',trim:'Cream',legs:'Trousers',legTone:'Cream',shoe:'White',glove:'White'}),
 mee('chip','Chip','Three hundred down the middle, then a grin',{skin:'Porcelain',size:'Tall',build:'Regular',hair:'Short Curls',hairTone:'Dark Brown',hat:'None',hatTone:'Navy',eyes:'Blue',lids:'Bright',face:'Freckles',glasses:'None',top:'Polo',topTone:'Sky',trim:'White',legs:'Trousers',legTone:'Charcoal',shoe:'White',glove:'White'}),
 mee('hana','Hana','Splits the fairway, then does it again',{skin:'Porcelain',size:'Very Tall',build:'Slim',hair:'Long',hairTone:'Black',hat:'Visor',hatTone:'White',eyes:'Brown',lids:'Lashes',face:'Clean',glasses:'None',top:'Polo',topTone:'Coral',trim:'Navy',legs:'Skirt',legTone:'White',shoe:'White',glove:'White'}),
 mee('ace','Ace','Has told the story of that shot a thousand times',{skin:'Peach',size:'Very Short',build:'Sturdy',hair:'Swept',hairTone:'Silver',hat:'None',hatTone:'Sand',eyes:'Brown',lids:'Happy',face:'Grandpa',glasses:'None',top:'Argyle Vest',topTone:'Berry',trim:'Sand',legs:'Trousers',legTone:'Cream',shoe:'Cocoa',glove:'White'})
]
// A saved look: "m1", the Mee it started from, then one character per part.
// SLOT is the character each Mee is saved under. It never changes, so saved looks survive when a Mee is removed. 4 was Bogey: do not reuse it.
const SLOT=['0','1','2','3','5']
export const pack=(k,look)=>'m1'+SLOT[k]+KEYS.map(p=>look[p].toString(36)).join('')
// Anything that is not a clean code gives null, so a look from a file or from another device can be used safely.
export function unpack(code){
 if(typeof code!=='string'||code.length!==3+KEYS.length||!/^m1[0-9a-z]+$/.test(code))return null
 const base=SLOT.indexOf(code[2]),look={};if(base<0)return null
 for(let i=0;i<KEYS.length;i++){const v=parseInt(code[3+i],36);if(!PARTS[KEYS[i]].list[v])return null;look[KEYS[i]]=v}
 return {base,look}
}
export const stock=k=>pack(k,MEES[k].look)
// Player 1 starts as Duff, player 2 as Hana.
export const START=[stock(0),stock(3)]
// Looks the game used to ship, by Mee. A seat saved with one of them unchanged gets today's look of that Mee; an edited look is kept.
const RETIRED={m11131b50553510gb0bcc:1,m15102550953601690bfc:4,m15101504950001690bfc:4,m13020603c51000742ccc:3,m10210966e020050e44ee:0,m11131b505535105b0b6c:1,m102101600000000a1bcc:0,m11102042d12101ab3dfb:1,m120222308233038b04cc:2,m13620303c410003c243c:3,m15311554950211690bfc:4}
// What was saved on this device, repaired where needed. A part that is closed in EDITOR goes back to the Mee's own.
export function readSeats(saved){
 return START.map((s,k)=>{const c=saved?.[k],m=unpack(Object.hasOwn(RETIRED,c)?stock(RETIRED[c]):c)??unpack(s),own=MEES[m.base].look;for(const p of KEYS)if(!EDITOR.on||!EDITOR.parts.includes(p))m.look[p]=own[p];return pack(m.base,m.look)})
}
export const tone=(look,part)=>PARTS[part].list[look[part]][1]
export const pickName=(look,part)=>PARTS[part].list[look[part]][0]
export const changed=code=>{const m=unpack(code);return !!m&&code!==stock(m.base)}
