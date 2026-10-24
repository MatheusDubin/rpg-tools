/* Motor de regras da ficha, portado de shared/sheet.js. Sem UI: só dados e cálculos. */
export type Abil = 'str'|'dex'|'con'|'int'|'wis'|'cha';
export const ABILS: Abil[] = ['str','dex','con','int','wis','cha'];
export const ABIL_PT: Record<Abil,string> = {str:'For',dex:'Des',con:'Con',int:'Int',wis:'Sab',cha:'Car'};
export const ABIL_FULL: Record<Abil,string> = {str:'Força',dex:'Destreza',con:'Constituição',int:'Inteligência',wis:'Sabedoria',cha:'Carisma'};
export const SKILLS: [string, Abil][] = [
  ['Acrobacia','dex'],['Adestrar Animais','wis'],['Arcanismo','int'],['Atletismo','str'],['Atuação','cha'],
  ['Enganação','cha'],['Furtividade','dex'],['História','int'],['Intimidação','cha'],
  ['Intuição','wis'],['Investigação','int'],['Medicina','wis'],['Natureza','int'],
  ['Percepção','wis'],['Persuasão','cha'],['Prestidigitação','dex'],['Religião','int'],['Sobrevivência','wis'],
];
export const ARMOR: Record<string,{n:string;base:number;cap:number;stealth:boolean}> = {
  none:       {n:'Nenhuma (10 + Des)',                          base:0, cap:99, stealth:false},
  padded:     {n:'Acolchoada (11 + Des) · leve',                base:1, cap:99, stealth:true },
  leather:    {n:'Couro (11 + Des) · leve',                     base:1, cap:99, stealth:false},
  studded:    {n:'Couro Batido (12 + Des) · leve',              base:2, cap:99, stealth:false},
  hide:       {n:'Gibão de Peles (12 + Des, máx 2) · média',    base:2, cap:2,  stealth:false},
  chain:      {n:'Camisão de Malha (13 + Des, máx 2) · média',  base:3, cap:2,  stealth:false},
  scale:      {n:'Brunea (14 + Des, máx 2) · média',            base:4, cap:2,  stealth:true },
  breastplate:{n:'Peitoral (14 + Des, máx 2) · média',          base:4, cap:2,  stealth:false},
  halfplate:  {n:'Meia Armadura (15 + Des, máx 2) · média',     base:5, cap:2,  stealth:true },
};
export const USE: Record<string,string> = { action:'Ação', bonus:'Ação bônus', reaction:'Reação', free:'Sem ação', passive:'Passiva', ritual:'Ritual', rest:'Descanso', social:'Fora de combate' };
export const USE_ORDER = ['action','bonus','reaction','free','ritual','rest','social','passive'];
export const USE_HINT: Record<string,string> = {
  action:'Gasta a sua ação do turno. Só uma por turno.',
  bonus:'Gasta a ação bônus. Só uma por turno, e só se algo conceder.',
  reaction:'Gasta a reação (uma por rodada), fora do seu turno ou dentro dele.',
  free:'Não gasta ação: acontece junto com outra coisa ou é comunicação.',
  ritual:'Fora de combate: leva 10 minutos a mais e não gasta espaço de magia.',
  rest:'Acontece durante ou no fim de um descanso.',
  social:'Uso narrativo, fora do combate.',
  passive:'Sempre ativa — já está somada nos números da ficha ou vale o tempo todo.',
};

export const mod = (v: number) => Math.floor((v-10)/2);
export const sg = (n: number) => (n>=0?'+':'−')+Math.abs(n);
export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export const useList = (u: any): string[] => (Array.isArray(u) ? u : [u]).filter(Boolean);
export function inferSpellUse(sp: any): string[] {
  if (sp.use) return useList(sp.use);
  const t = (sp.time||'').toLowerCase(), sub = (sp.sub||'').toLowerCase(); const out: string[] = [];
  if (t.includes('ação bônus')) out.push('bonus'); else if (t.includes('reação')) out.push('reaction'); else out.push('action');
  if (sub.includes('ritual')) out.push('ritual');
  return out;
}

export interface SheetState {
  scores: Record<Abil, number>;
  hp: {cur:string; max:string; temp:string};
  comp: {cur:string; max:string};
  slots: {used:number[]};
  res: Record<string, number>;
  hd: {used:number};
  death: {succ:number; fail:number};
  armor: string; shield: boolean;
  coins: {cp:string; sp:string; ep:string; gp:string};
  items: string; personality: string; notes: string;
  rev: number;
  savedAt: string;
}

export const storageKey = (C: any) => C.id + '-sheet-v1';
export const levelOf = (C: any): number => C.level;
export const profOf = (C: any): number => C.prof || (Math.ceil(C.level/4) + 1);
export const slotsOf = (C: any): number[] => C.spellcasting ? C.spellcasting.slots : [];
export const resOf = (C: any): any[] => C.resources || [];
export const armorKeys = (C: any): string[] => C.armorOptions || Object.keys(ARMOR);

export function baseState(C: any): SheetState {
  return {
    scores: Object.assign({}, C.scores),
    hp: {cur:'', max: C.hpMax ? String(C.hpMax) : '', temp:''},
    comp: {cur: C.companion ? String(C.companion.hp) : '', max: C.companion ? String(C.companion.hp) : ''},
    slots: {used: slotsOf(C).map(()=>0)},
    res: Object.fromEntries(resOf(C).map((r:any)=>[r.id,0])),
    hd: {used:0},
    death: {succ:0, fail:0},
    armor: C.armorDefault || 'none', shield: !!C.shieldDefault,
    coins: Object.assign({cp:'0',sp:'0',ep:'0',gp:'0'}, C.coins || {}),
    items: C.items || '',
    personality: C.personality || '',
    notes: '',
    rev: C.rev || 0,
    savedAt: '',
  };
}

export const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
export function merge(base: SheetState, extra: any): SheetState {
  const out: any = clone(base);
  if (!extra || typeof extra !== 'object') return out;
  for (const k of Object.keys(out)) {
    if (!(k in extra)) continue;
    const b = out[k], e = extra[k];
    if (b && typeof b === 'object' && !Array.isArray(b)) {
      if (e && typeof e === 'object') out[k] = Object.assign({}, b, e);
    } else if (e !== undefined && e !== null) {
      out[k] = e;
    }
  }
  if (out.hp && !out.hp.max && base.hp.max) out.hp.max = base.hp.max;   // máximo vazio salvo → usa o padrão da ficha
  if ((extra.rev || 0) < (base.rev || 0)) {   // a ficha subiu de nível/mudou: atributos, PV máximo, moedas e itens voltam ao novo padrão
    out.scores = clone(base.scores); out.hp.max = base.hp.max; out.coins = clone(base.coins); out.items = base.items; out.rev = base.rev;
  }
  return out;
}
export function migrate(C: any, p: any) {
  if (!p || typeof p !== 'object') return p;
  const SLOTS = slotsOf(C);
  const legacyArmor: Record<string,string> = {'0|0':'none','1|0':'leather','2|0':'studded','2|2':'hide','3|2':'chain'};
  if (typeof p.armor === 'string' && legacyArmor[p.armor]) p.armor = legacyArmor[p.armor];
  if (p.slots && typeof p.slots.used === 'number') {
    const used = SLOTS.map(()=>0); const lvl = SLOTS.findIndex(n=>n>0);
    if (lvl>=0) used[lvl] = p.slots.used; p.slots = {used};
  }
  if (p.slots && Array.isArray(p.slots.used)) p.slots.used = SLOTS.map((n,i)=>Math.min(n, p.slots.used[i]||0));
  if (p.curse && typeof p.curse.used === 'number') p.res = Object.assign({}, p.res, {curse:p.curse.used});
  if (p.fam && !p.comp) p.comp = p.fam;
  return p;
}

export function skillLevel(C: any, name: string): string { return (C.skills||{})[name] || ''; }
export function skillBonus(C: any, S: SheetState, name: string): number {
  const PROF = profOf(C);
  const s = SKILLS.find(x=>x[0]===name)!; const lv = skillLevel(C, name);
  let b = mod(S.scores[s[1]]);
  if (lv==='expert') b += 2*PROF; else if (lv==='prof') b += PROF; else if (C.jackOfAllTrades) b += Math.floor(PROF/2);
  return b;
}
export type Computed = Record<string, any>;
export function computed(C: any, S: SheetState): Computed {
  const LEVEL = levelOf(C), PROF = profOf(C);
  const sc = S.scores;
  const armor = ARMOR[S.armor] || ARMOR.none;
  const ac = 10 + armor.base + Math.min(mod(sc.dex), armor.cap) + (S.shield?2:0);
  const c: Computed = { level:LEVEL, prof:PROF, profS:sg(PROF), ac, acShield:ac+5, ini:sg(mod(sc.dex) + (C.jackOfAllTrades?Math.floor(PROF/2):0)) };
  ABILS.forEach(a=>{ c[a] = mod(sc[a]); c[a+'S'] = sg(mod(sc[a])); c['save_'+a] = sg(mod(sc[a]) + ((C.saves||[]).includes(a)?PROF:0)); });
  SKILLS.forEach(([n])=>{ c['sk_'+slug(n)] = sg(skillBonus(C,S,n)); c['pp_'+slug(n)] = 10+skillBonus(C,S,n); });
  if (C.spellcasting) {
    const m = mod(sc[C.spellcasting.ability as Abil]);
    c.dc = 8+PROF+m; c.spellAtk = sg(PROF+m); c.spellMod = m; c.spellModS = sg(m);
  }
  (C.attacks||[]).forEach((a:any)=>{
    const m = a.ability ? mod(sc[a.ability as Abil]) : 0;
    c['atk_'+a.id] = a.save ? 'CD '+c.dc+' '+a.save : sg(m + (a.prof===false?0:PROF) + (a.bonus||0));
    const dm = (a.useMod===false ? 0 : m) + (a.dmgBonus||0);
    c['dmg_'+a.id] = a.dice + (dm ? ' '+sg(dm) : '');
  });
  if (C.extraVars) Object.assign(c, C.extraVars(c, S));
  return c;
}
/* Substitui {chave} pelos valores calculados. */
export const fill = (s: any, c: Computed) => String(s ?? '').replace(/\{([a-zA-Z0-9_]+)\}/g, (_,k)=> c[k]===undefined ? '?' : String(c[k]));

export const toggleTo = (cur: number, i: number) => (i+1===cur) ? i : i+1;
export const num = (v: any): number|null => { const n = parseInt(String(v).trim(),10); return Number.isNaN(n) ? null : n; };

export function adjustHp(S: SheetState, sign: number, amt: number): {S: SheetState; msg: string} | {error: string} {
  let cur = num(S.hp.cur); const max = num(S.hp.max); let temp = num(S.hp.temp) || 0;
  if (cur === null) return {error:'Preencha os PV atuais primeiro.'};
  let msg: string;
  if (sign < 0) {
    let dmg = amt;
    if (temp > 0) { const t = Math.min(temp, dmg); temp -= t; dmg -= t; }
    cur = Math.max(0, cur - dmg); msg = '−'+amt+' PV';
  } else {
    cur = (max !== null) ? Math.min(max, cur + amt) : cur + amt; msg = '+'+amt+' PV';
  }
  return {S: {...S, hp:{...S.hp, cur:String(cur), temp: temp>0 ? String(temp) : ''}}, msg};
}
export function shortRest(C: any, S: SheetState): SheetState {
  const res = {...S.res};
  resOf(C).forEach((r:any)=>{ if (r.recharge==='short') res[r.id] = 0; });
  const used = (C.spellcasting && C.spellcasting.slotRecharge==='short') ? slotsOf(C).map(()=>0) : S.slots.used;
  return {...S, res, slots:{used}};
}
export function longRest(C: any, S: SheetState): SheetState {
  const res = {...S.res}; resOf(C).forEach((r:any)=>{ res[r.id] = 0; });
  return {...S, res, slots:{used: slotsOf(C).map(()=>0)},
    hd:{used: Math.max(0, S.hd.used - Math.max(1, Math.floor(levelOf(C)/2)))},
    death:{succ:0, fail:0},
    hp:{...S.hp, cur: S.hp.max ? S.hp.max : S.hp.cur, temp:''}};
}
