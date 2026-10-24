import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Modal, TextInput, KeyboardAvoidingView, Platform, Switch, Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from './theme';
import { Rich } from './Rich';
import { Box, H2, H3, Note, Stat, Grid, Btn, Field, Pips, Track, Card, Chip, Row, UseTags, confirmAsync, alertMsg } from './ui';
import * as E from './engine';
import type { SheetState } from './engine';

const TABS = [
  { id: 'combate', label: 'Combate', ico: '⚔' },
  { id: 'magias', label: 'Magias', ico: '✦' },
  { id: 'atributos', label: 'Atributos', ico: '◈' },
  { id: 'tracos', label: 'Traços', ico: '❖' },
  { id: 'mais', label: 'Mais', ico: '☰' },
];

export function Sheet({ C, onBack }: { C: any; onBack: () => void }) {
  const T = useTheme();
  const insets = useSafeAreaInsets();
  const BASE = useMemo(() => E.baseState(C), [C]);
  const [S, setS] = useState<SheetState>(BASE);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('combate');
  const [toast, setToast] = useState('');
  const [dataOpen, setDataOpen] = useState(false);
  const [dataText, setDataText] = useState('');
  const [hpAmt, setHpAmt] = useState('1');
  const [jump, setJump] = useState<string | null>(null);
  const scrollRefs = useRef<Record<string, any>>({});
  const cardY = useRef<Record<string, number>>({});
  const KEY = E.storageKey(C);
  const TAB_KEY = C.id + '-tab';

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) setS(E.merge(BASE, E.migrate(C, JSON.parse(raw))));
        const t = await AsyncStorage.getItem(TAB_KEY); if (t && TABS.some(x => x.id === t)) setTab(t);
      } catch {}
      setLoaded(true);
    })();
  }, [KEY]);

  const saveTimer = useRef<any>(null);
  const update = useCallback((fn: (s: SheetState) => SheetState) => {
    setS(prev => {
      const next = { ...fn(prev), savedAt: new Date().toISOString() };
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}), 150);
      return next;
    });
  }, [KEY]);

  const toastTimer = useRef<any>(null);
  const showToast = (m: string) => { setToast(m); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 1800); };
  const goTab = (id: string) => { setTab(id); AsyncStorage.setItem(TAB_KEY, id).catch(() => {}); };

  const c = useMemo(() => E.computed(C, S), [C, S]);
  const f = (s: any) => E.fill(s, c);
  const LEVEL = E.levelOf(C), PROF = E.profOf(C), SLOTS = E.slotsOf(C), RES = E.resOf(C);
  const sc = C.spellcasting;

  const doJump = (id: string, tabId: string) => {
    goTab(tabId); setJump(id);
    setTimeout(() => { const y = cardY.current[id]; const sv = scrollRefs.current[tabId]; if (y !== undefined && sv) sv.scrollTo({ y: Math.max(0, y - 8), animated: true }); }, 250);
  };

  const hp = (sign: number) => {
    const amt = Math.abs(E.num(hpAmt) ?? 1); if (!amt) return;
    const r = E.adjustHp(S, sign, amt);
    if ('error' in r) { showToast(r.error); return; }
    update(() => r.S); showToast(r.msg);
  };
  const shortRest = () => { update(s => E.shortRest(C, s)); showToast(C.shortRestMsg || 'Descanso curto concluído.'); };
  const longRest = async () => {
    if (!(await confirmAsync('Descanso longo: recuperar PV, espaços de magia, recursos e metade dos dados de vida?'))) return;
    update(s => E.longRest(C, s)); showToast('Descanso longo concluído.');
  };
  const openData = () => { setDataText(JSON.stringify(S, null, 2)); setDataOpen(true); };
  const copyData = async () => { await Clipboard.setStringAsync(JSON.stringify(S)); showToast('Código copiado.'); };
  const shareData = async () => { try { await Share.share({ message: JSON.stringify(S), title: C.id + '.json' }); } catch {} };
  const loadData = () => {
    try { const p = JSON.parse(dataText); if (!p || typeof p !== 'object') throw 0; update(() => E.merge(BASE, E.migrate(C, p))); setDataOpen(false); showToast('Ficha carregada.'); }
    catch { alertMsg('JSON inválido.'); }
  };
  const resetSheet = async () => {
    if (!(await confirmAsync('Restaurar a ficha para os valores iniciais? As anotações e PV atuais serão perdidos.'))) return;
    update(() => E.clone(BASE)); setDataOpen(false); showToast('Ficha restaurada.');
  };

  const slotTracks = () => SLOTS.map((n, i) => n > 0 ? (
    <Track key={i} label={`Espaços — ${i + 1}º nível`} sub={f(sc.slotNote || (sc.slotRecharge === 'short' ? 'recupera em descanso curto' : 'recupera em descanso longo'))}>
      <Pips total={n} used={S.slots.used[i]} onToggle={j => update(s => { const used = [...s.slots.used]; used[i] = E.toggleTo(used[i], j); return { ...s, slots: { used } }; })} />
    </Track>) : null);

  const armor = E.ARMOR[S.armor] || E.ARMOR.none;
  const acNote = armor.n.split(' ·')[0] + (S.shield ? ' + escudo' : '') + (armor.stealth ? ' · desvantagem em Furtividade' : '') + (C.acNoteExtra ? ' · ' + C.acNoteExtra.replace('{acShield}', c.acShield) : '');

  const cardLayout = (id: string) => (y: number) => { cardY.current[id] = y; };
  const spellCard = (sp: any) => {
    const id = 's-' + E.slug(sp.name);
    return (
      <Card key={id} title={sp.name} sub={f(sp.sub)} use={E.inferSpellUse(sp)} tag={sp.tag} open={jump === id} onLayout={cardLayout(id)}>
        <Rich html={f(`<dl><dt>Tempo</dt><dd>${sp.time}</dd><dt>Alcance</dt><dd>${sp.range}</dd><dt>Componentes</dt><dd>${sp.comp}</dd><dt>Duração</dt><dd>${sp.dur}</dd></dl>`)} />
        <View style={{ height: 6 }} />
        <Rich html={f(sp.desc.map((p: string) => '<p>' + p + '</p>').join('') + (sp.mine ? '<div class="mine">' + sp.mine + '</div>' : ''))} />
      </Card>
    );
  };
  const featCard = (ft: any) => {
    const id = 'f-' + E.slug(ft.name);
    return (
      <Card key={id} title={ft.name} sub={f(ft.sub)} use={ft.use} tag={ft.tag} open={jump === id} onLayout={cardLayout(id)}>
        <Rich html={f(ft.desc.map((p: string) => '<p>' + p + '</p>').join('') + (ft.mine ? '<div class="mine">' + ft.mine + '</div>' : ''))} />
      </Card>
    );
  };
  const useIndex = () => {
    const entries: any[] = [];
    (C.features || []).forEach((g: any) => g.items.forEach((ft: any) => E.useList(ft.use).forEach(k => entries.push({ k, name: ft.name, id: 'f-' + E.slug(ft.name), tab: 'tracos' }))));
    (C.spells || []).forEach((sp: any) => E.inferSpellUse(sp).forEach(k => entries.push({ k, name: sp.name, id: 's-' + E.slug(sp.name), tab: 'magias', spell: true })));
    const groups = E.USE_ORDER.filter(k => entries.some(e => e.k === k));
    if (!groups.length) return null;
    return (
      <Box>
        <H2>Como usar</H2>
        <Note>Toque num nome para abrir a descrição. Magias aparecem em itálico.</Note>
        {groups.map(k => (
          <View key={k}>
            <H3>{E.USE[k]}</H3>
            <Note style={{ marginTop: 0, marginBottom: 6 }}>{E.USE_HINT[k]}</Note>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {entries.filter(e => e.k === k).map((e, i) => <Chip key={i} text={e.name} italic={e.spell} onPress={() => doJump(e.id, e.tab)} />)}
            </View>
          </View>
        ))}
      </Box>
    );
  };

  const setScore = (a: E.Abil, v: string) => { const n = parseInt(v, 10); if (Number.isNaN(n)) return; update(s => ({ ...s, scores: { ...s.scores, [a]: Math.max(1, Math.min(30, n)) } })); };

  const renderTab = (id: string) => {
    switch (id) {
      case 'combate': return (<>
        <Box>
          <Grid cols={4}>
            <Stat v={c.ac} l="CA" /><Stat v={c.ini} l="Iniciativa" /><Stat v={C.speed || '9m'} l="Desloc." /><Stat v={c.profS} l="Prof." />
          </Grid>
          <Note>{acNote}</Note>
        </Box>
        <Box>
          <H2>Pontos de Vida</H2>
          <Row>
            <Field label="Atual" value={S.hp.cur} numeric placeholder="—" onChange={v => update(s => ({ ...s, hp: { ...s.hp, cur: v.trim() } }))} />
            <Field label="Máximo" value={S.hp.max} numeric placeholder="—" onChange={v => update(s => ({ ...s, hp: { ...s.hp, max: v.trim() } }))} />
            <Field label="Temporário" value={S.hp.temp} numeric placeholder="—" onChange={v => update(s => ({ ...s, hp: { ...s.hp, temp: v.trim() } }))} />
          </Row>
          <Row style={{ marginTop: 10, justifyContent: 'center' }}>
            <Btn title="−" onPress={() => hp(-1)} style={{ width: 64 }} />
            <TextInput value={hpAmt} onChangeText={setHpAmt} keyboardType="number-pad" style={[st.amt, { color: T.text, backgroundColor: T.input, borderColor: T.border }]} />
            <Btn title="+" onPress={() => hp(1)} style={{ width: 64 }} />
          </Row>
          <Note html={f(C.hpNote || 'Dano consome PV temporários primeiro. PV temporários não se somam — fica o maior.')} style={{ marginTop: 8 }} />
        </Box>
        <Box><Grid cols={2}><Btn title="Descanso Curto" onPress={shortRest} /><Btn title="Descanso Longo" onPress={longRest} /></Grid></Box>
        <Box>
          <H2>Recursos</H2>
          {sc ? slotTracks() : null}
          {RES.map((r: any) => { const total = typeof r.total === 'function' ? r.total(c, S) : r.total; return (
            <Track key={r.id} label={f(r.name)} sub={f(r.sub)}>
              <Pips total={total} used={Math.min(total, S.res[r.id] || 0)} onToggle={i => update(s => ({ ...s, res: { ...s.res, [r.id]: E.toggleTo(s.res[r.id] || 0, i) } }))} />
            </Track>); })}
          <Track label="Dados de Vida" sub={f(`d${C.hitDie} · gastos · descanso curto: cada dado cura 1d${C.hitDie} {conS}`)}>
            <Pips total={LEVEL} used={S.hd.used} onToggle={i => update(s => ({ ...s, hd: { used: E.toggleTo(s.hd.used, i) } }))} />
          </Track>
          <Track label="Morte — Sucessos"><Pips total={3} used={S.death.succ} onToggle={i => update(s => ({ ...s, death: { ...s.death, succ: E.toggleTo(s.death.succ, i) } }))} /></Track>
          <Track label="Morte — Falhas"><Pips fail total={3} used={S.death.fail} onToggle={i => update(s => ({ ...s, death: { ...s.death, fail: E.toggleTo(s.death.fail, i) } }))} /></Track>
        </Box>
        <Box>
          <H2>Ataques</H2>
          <View style={[st.tr, { borderColor: T.border }]}>
            {['Nome', 'Bônus', 'Dano / Tipo', 'Alcance'].map((h, i) => <Text key={i} style={[st.th, { color: T.muted, flex: i === 2 ? 1.4 : 1 }]}>{h}</Text>)}
          </View>
          {(C.attacks || []).map((a: any) => (
            <View key={a.id} style={[st.tr, { borderColor: T.border }]}>
              <Text style={[st.td, { color: T.text }]}>{a.name}</Text>
              <Text style={[st.td, { color: T.text, fontWeight: '700' }]}>{c['atk_' + a.id]}</Text>
              <Text style={[st.td, { color: T.text, flex: 1.4 }]}>{c['dmg_' + a.id]} {f(a.type)}</Text>
              <Text style={[st.td, { color: T.muted }]}>{a.range || ''}</Text>
            </View>))}
          {C.attackNote ? <Note html={f(C.attackNote)} /> : null}
          {(C.attackCards || []).map((k: any, i: number) => <Card key={i} title={k.title} sub={f(k.sub)} use={k.use || 'action'}><Rich html={f(k.body)} /></Card>)}
        </Box>
        {C.companion ? (
          <Box>
            <H2>{C.companion.title}</H2>
            {C.companion.note ? <Note>{C.companion.note}</Note> : null}
            <Row style={{ marginVertical: 6 }}>
              <Field label="PV atuais" value={S.comp.cur} numeric onChange={v => update(s => ({ ...s, comp: { ...s.comp, cur: v.trim() } }))} />
              <Field label="PV máximos" value={S.comp.max} numeric onChange={v => update(s => ({ ...s, comp: { ...s.comp, max: v.trim() } }))} />
            </Row>
            <Card title="Bloco de estatísticas" sub={C.companion.sub}><Rich html={f(C.companion.body)} /></Card>
          </Box>) : null}
        {C.turnCards && C.turnCards.length ? (
          <Box><H2>O que fazer no turno</H2>{C.turnCards.map((k: any, i: number) => <Card key={i} title={k.title} sub={f(k.sub)}><Rich html={f(k.body)} /></Card>)}</Box>) : null}
      </>);
      case 'magias': return (<>
        {sc ? (
          <Box>
            <H2>{sc.title || 'Conjuração'}</H2>
            <Grid cols={3}><Stat v={c.dc} l="CD Magia" /><Stat v={c.spellAtk} l="Atq. Magia" /><Stat v={E.ABIL_PT[sc.ability as E.Abil]} l="Atributo" /></Grid>
            <View style={{ marginTop: 8 }}>{slotTracks()}</View>
            <Note>{f(`CD = 8 + {prof} + {${sc.ability}} · Ataque = {prof} + {${sc.ability}}. `)}{f(sc.note || '')}</Note>
          </Box>) : null}
        {(C.spellSections || []).map((sec: any) => (
          <Box key={sec.id}>
            <H2>{sec.title}</H2>
            {sec.note ? <Note html={f(sec.note)} /> : null}
            {(C.spells || []).filter((s: any) => s.list === sec.id).map(spellCard)}
          </Box>))}
      </>);
      case 'atributos': return (<>
        <Box>
          <H2>Atributos</H2>
          <Grid cols={3}>
            {E.ABILS.map(a => (
              <View key={a} style={[st.abil, { borderColor: T.border, backgroundColor: T.chip }]}>
                <Text style={{ color: T.muted, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>{E.ABIL_PT[a]}</Text>
                <TextInput value={String(S.scores[a])} onChangeText={v => setScore(a, v)} keyboardType="number-pad" selectTextOnFocus
                  style={[st.abilIn, { color: T.text, backgroundColor: T.input, borderColor: T.border }]} />
                <Text style={{ color: T.text, fontWeight: '800', fontSize: 18 }}>{E.sg(E.mod(S.scores[a]))}</Text>
              </View>))}
          </Grid>
          <Note>{C.scoresNote || ''} Modificador = (valor − 10) ÷ 2, arredondado para baixo.</Note>
        </Box>
        <Box>
          <H2>Testes de Resistência</H2>
          {E.ABILS.map(a => { const p = (C.saves || []).includes(a); return (
            <View key={a} style={[st.skill, { borderColor: T.border }]}>
              <Row><View style={[st.dot, { borderColor: T.accent, backgroundColor: p ? T.accent : 'transparent' }]} /><Text style={{ color: T.text, fontWeight: p ? '700' : '400' }}>{E.ABIL_FULL[a]}</Text></Row>
              <Text style={{ color: T.text, fontWeight: '700' }}>{c['save_' + a]}</Text>
            </View>); })}
          <Note>{C.savesNote || 'Rola-se 1d20 + modificador contra a CD do efeito.'}</Note>
        </Box>
        <Box>
          <H2>Perícias</H2>
          {E.SKILLS.map(([name, ab]) => { const lv = E.skillLevel(C, name); return (
            <View key={name} style={[st.skill, { borderColor: T.border }]}>
              <Row>
                <View style={[st.dot, { borderColor: T.accent, backgroundColor: lv ? T.accent : 'transparent' }]} />
                {lv === 'expert' ? <View style={[st.dot, { borderColor: T.accent, backgroundColor: T.accent, marginLeft: -9 }]} /> : null}
                <Text style={{ color: T.text, fontWeight: lv ? '700' : '400' }}>{name} <Text style={{ color: T.muted, fontSize: 12 }}>({E.ABIL_PT[ab]})</Text></Text>
              </Row>
              <Text style={{ color: T.text, fontWeight: '700' }}>{E.sg(E.skillBonus(C, S, name))}</Text>
            </View>); })}
          <Note style={{ marginTop: 8 }}>Percepção passiva: {c.pp_percepcao} · Intuição passiva: {c.pp_intuicao} · Investigação passiva: {c.pp_investigacao}</Note>
          {C.skillsNote ? <Note html={f(C.skillsNote)} /> : null}
        </Box>
        <Box>
          <H2>Proficiências & Idiomas</H2>
          <Rich html={(C.proficiencies || []).map(([k, v]: string[]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')} />
          {C.proficienciesNote ? <Note html={f(C.proficienciesNote)} /> : null}
        </Box>
      </>);
      case 'tracos': return (<>
        {useIndex()}
        {(C.features || []).map((g: any, i: number) => (
          <Box key={i}>
            <H2>{g.group}</H2>
            {g.src ? <Note style={{ marginTop: -4, marginBottom: 4 }}>{f(g.src)}</Note> : null}
            {g.items.map(featCard)}
          </Box>))}
      </>);
      case 'mais': return (<>
        <Box>
          <H2>Equipamento</H2>
          <Text style={{ color: T.muted, fontSize: 12, marginBottom: 4 }}>Armadura</Text>
          {E.armorKeys(C).map(k => (
            <Pressable key={k} onPress={() => update(s => ({ ...s, armor: k }))} style={[st.skill, { borderColor: T.border }]}>
              <Row><View style={[st.dot, { borderColor: T.accent, backgroundColor: S.armor === k ? T.accent : 'transparent' }]} /><Text style={{ color: T.text, flex: 1 }}>{E.ARMOR[k].n}</Text></Row>
            </Pressable>))}
          <Row style={{ marginTop: 10, justifyContent: 'space-between' }}>
            <Text style={{ color: T.text }}>Escudo (+2 CA)</Text>
            <Switch value={S.shield} onValueChange={v => update(s => ({ ...s, shield: v }))} trackColor={{ true: T.accent }} />
          </Row>
          <Row style={{ marginTop: 8 }}>
            {(['cp', 'sp', 'ep', 'gp'] as const).map(k => <Field key={k} label={{ cp: 'PC', sp: 'PP', ep: 'PE', gp: 'PO' }[k]} numeric value={S.coins[k]} onChange={v => update(s => ({ ...s, coins: { ...s.coins, [k]: v } }))} />)}
          </Row>
          <Field label="Itens" multiline value={S.items} onChange={v => update(s => ({ ...s, items: v }))} />
        </Box>
        <Box>
          <H2>Personalidade</H2>
          <Field multiline minHeight={120} value={S.personality} placeholder="Traços, ideais, vínculos, defeitos…" onChange={v => update(s => ({ ...s, personality: v }))} />
        </Box>
        <Box>
          <H2>Anotações</H2>
          <Field multiline minHeight={160} value={S.notes} onChange={v => update(s => ({ ...s, notes: v }))} />
          <Note>{S.savedAt ? 'Salvo automaticamente · ' + new Date(S.savedAt).toLocaleString('pt-BR') : ''}</Note>
        </Box>
        <Box>
          <H2>Dados da ficha</H2>
          <Note style={{ marginTop: 0, marginBottom: 8 }}>A ficha é salva automaticamente neste aparelho. Use os botões para levar os dados a outro aparelho ou guardar uma cópia.</Note>
          <Grid cols={2}>
            <Btn title="Copiar código" onPress={copyData} />
            <Btn title="Compartilhar" onPress={shareData} />
            <Btn title="Ver / carregar" onPress={openData} />
            <Btn title="Restaurar padrão" onPress={resetSheet} />
          </Grid>
        </Box>
      </>);
    }
  };

  if (!loaded) return <View style={{ flex: 1, backgroundColor: T.bg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={[st.header, { paddingTop: insets.top + 6, backgroundColor: T.card, borderColor: T.border }]}>
        <Pressable onPress={onBack} hitSlop={10} style={{ paddingRight: 10 }}><Text style={{ color: T.accent, fontSize: 17 }}>‹ Fichas</Text></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: T.text, fontSize: 19, fontWeight: '800' }} numberOfLines={1}>{C.name}</Text>
          <Text style={{ color: T.muted, fontSize: 12 }} numberOfLines={1}>{f(C.subtitle)}</Text>
        </View>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {TABS.map(t => (
          <ScrollView key={t.id} ref={r => { scrollRefs.current[t.id] = r; }} style={{ flex: 1, display: tab === t.id ? 'flex' : 'none' }}
            contentContainerStyle={{ padding: 10, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
            {tab === t.id || true ? renderTab(t.id) : null}
          </ScrollView>))}
      </KeyboardAvoidingView>
      <View style={[st.tabbar, { paddingBottom: Math.max(insets.bottom, 6), backgroundColor: T.tabBg, borderColor: T.border }]}>
        {TABS.map(t => (
          <Pressable key={t.id} onPress={() => goTab(t.id)} style={st.tabBtn}>
            <Text style={{ fontSize: 18, color: tab === t.id ? T.accent : T.muted }}>{t.ico}</Text>
            <Text style={{ fontSize: 11, color: tab === t.id ? T.accent : T.muted, fontWeight: tab === t.id ? '700' : '500' }}>{t.label}</Text>
          </Pressable>))}
      </View>
      {toast ? <View style={[st.toast, { backgroundColor: T.text }]}><Text style={{ color: T.bg, fontWeight: '600' }}>{toast}</Text></View> : null}
      <Modal visible={dataOpen} animationType="slide" onRequestClose={() => setDataOpen(false)} presentationStyle="pageSheet">
        <View style={{ flex: 1, backgroundColor: T.bg, padding: 14, paddingTop: Platform.OS === 'web' ? insets.top + 14 : 14 }}>
          <H2>Dados da ficha</H2>
          <Note style={{ marginTop: 0, marginBottom: 8 }}>Cole aqui um código copiado de outro aparelho e toque em “Carregar do texto”.</Note>
          <TextInput value={dataText} onChangeText={setDataText} multiline autoCapitalize="none" autoCorrect={false}
            style={[st.json, { color: T.text, backgroundColor: T.input, borderColor: T.border }]} />
          <Grid cols={2}>
            <Btn title="Copiar código" onPress={copyData} />
            <Btn title="Carregar do texto" onPress={loadData} />
          </Grid>
          <Btn title="Fechar" primary onPress={() => setDataOpen(false)} style={{ marginTop: 6 }} />
        </View>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 1 },
  tabbar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 6 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  amt: { width: 70, textAlign: 'center', borderWidth: 1, borderRadius: 8, paddingVertical: 9, fontSize: 18 },
  tr: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  th: { flex: 1, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4 },
  td: { flex: 1, fontSize: 13.5 },
  abil: { borderWidth: 1, borderRadius: 10, padding: 8, alignItems: 'center' },
  abilIn: { width: 54, textAlign: 'center', borderWidth: 1, borderRadius: 8, paddingVertical: 4, fontSize: 18, marginVertical: 4 },
  skill: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, marginRight: 4 },
  toast: { position: 'absolute', bottom: 90, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  json: { flex: 1, borderWidth: 1, borderRadius: 8, padding: 10, fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginBottom: 10, textAlignVertical: 'top' },
});
