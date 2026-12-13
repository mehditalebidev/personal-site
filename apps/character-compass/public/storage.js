const KEY='character-compass.v1';
export function createStorage(rules, storage=globalThis.localStorage) {
 function validateCharacter(input) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid character record.');
  const out=rules.newCharacter();
  for(const key of Object.keys(out)){
   if(!(key in input))continue;
   const value=input[key], def=out[key];
   if(def===null){if(value!==null&&(!Number.isFinite(value)||value<0||value>9999))throw new Error(`Invalid ${key}.`);}
   else if(Array.isArray(def)){if(!Array.isArray(value)||value.length>2000)throw new Error(`Invalid ${key}.`);}
   else if(typeof def==='object'){if(!value||typeof value!=='object'||Array.isArray(value))throw new Error(`Invalid ${key}.`);}
   else if(typeof value!==typeof def||(typeof value==='number'&&!Number.isFinite(value))||(typeof value==='string'&&value.length>100000))throw new Error(`Invalid ${key}.`);
   out[key]=structuredClone(value);
  }
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(out.id))throw new Error('Invalid character identifier.');
  if(!rules.get('classes',out.classId)||!rules.get('races',out.raceId))throw new Error('Unknown class or ancestry.');
  for(const k of ['level','xp','hp','tempHp','hitDiceUsed','deathSuccess','deathFailure','exhaustion'])if(!Number.isSafeInteger(out[k])||out[k]<0)throw new Error(`Invalid ${k}.`);
  if(out.level<1||out.level>20||out.hitDiceUsed>out.level||out.deathSuccess>3||out.deathFailure>3||out.exhaustion>6||out.gold<0)throw new Error('Character values are out of range.');
  for(const a of ['str','dex','con','int','wis','cha'])if(!Number.isInteger(out.abilities[a])||out.abilities[a]<-5||out.abilities[a]>30||!Number.isInteger(out.improvements[a]||0)||(out.improvements[a]||0)<0||(out.improvements[a]||0)>20)throw new Error('Invalid ability score.');
  for(const k of ['halfElfBonuses','racialSkills','classSkills','backgroundSkills','extraSkills','languages','expertise','cantrips','spells','prepared','conditions'])if(out[k].some(v=>typeof v!=='string')||new Set(out[k]).size!==out[k].length)throw new Error(`Invalid ${k}.`);
  for(const k of ['racialSkills','classSkills','backgroundSkills','extraSkills','expertise'])if(out[k].some(s=>!rules.get('skills',s)))throw new Error('Unknown skill.');
  for(const n of Object.values(rules.scores(out)))if(n<3||n>30)throw new Error('Total abilities must be from 3 to 30.');
  for(const k of ['cantrips','spells','prepared'])if(out[k].some(s=>!rules.get('spells',s)))throw new Error('Unknown spell.');
  if(out.halfElfBonuses.length!==2||out.halfElfBonuses.some(a=>!['str','dex','con','int','wis'].includes(a)))throw new Error('Invalid ancestry bonus.');
  if(out.conditions.some(id=>!rules.get('conditions',id)))throw new Error('Unknown condition.');
  if(out.armorId&& !rules.get('equipment',out.armorId)?.armor_class)throw new Error('Invalid armor.');
  if(!rules.get('spells',out.racialCantrip)||rules.get('spells',out.racialCantrip).level!==0)throw new Error('Invalid ancestry cantrip.');
  if(out.hpRolls.some(n=>!Number.isInteger(n)||n<1||n>rules.cls(out).hit_die))throw new Error('Invalid hit dice.');
  for(const [k,v]of Object.entries(out.slotsUsed))if(!/^[1-9]$/.test(k)||!Number.isInteger(v)||v<0||v>100)throw new Error('Invalid spell slot.');
  for(const item of out.inventory)if(!item||typeof item.name!=='string'||typeof item.id!=='string'||!Number.isInteger(item.quantity)||item.quantity<0||item.quantity>99999)throw new Error('Invalid inventory item.');
  for(const r of out.resources)if(!r||typeof r.name!=='string'||!Number.isInteger(r.max)||r.max<1||r.max>999||!Number.isInteger(r.used)||r.used<0||r.used>r.max||!['short','long','manual'].includes(r.reset))throw new Error('Invalid resource.');
  return out;
 }
 function parse(text){const raw=JSON.parse(text);if(raw.version!==1||!Array.isArray(raw.characters)||raw.characters.length>1000)throw new Error('Choose a Character Compass backup (version 1).');return {version:1,characters:raw.characters.map(validateCharacter),draft:raw.draft?validateCharacter(raw.draft):null};}
 function read(){const text=storage.getItem(KEY);return text?parse(text):{version:1,characters:[],draft:null};}
 function write(state){storage.setItem(KEY,JSON.stringify({version:1,characters:state.characters,draft:state.draft}));}
 return {read,write,parse,validateCharacter,key:KEY};
}
