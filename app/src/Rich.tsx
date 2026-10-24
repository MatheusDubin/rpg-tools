/* Renderiza o HTML simples das fichas (<p>, <ul><li>, <dl><dt><dd>, <div>, <b>) como Text/View. */
import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useTheme } from './theme';

type Seg = { t: string; b: boolean };
type Block = { kind: 'p'|'li'|'dt'|'dd'|'div'|'mine'|'statline'; segs: Seg[] };

function decode(s: string) {
  return s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');
}
export function parse(html: string): Block[] {
  const blocks: Block[] = [];
  let cur: Seg[] = []; let kind: Block['kind'] = 'p'; let bold = false; let inStatline = false;
  const flush = () => {
    const segs = cur.filter(s => s.t.trim().length);
    if (segs.length) { segs[0].t = segs[0].t.replace(/^\s+/, ''); segs[segs.length-1].t = segs[segs.length-1].t.replace(/\s+$/, ''); blocks.push({kind, segs}); }
    cur = [];
  };
  const re = /<\/?([a-zA-Z]+)([^>]*)>/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const text = html.slice(last, m.index); last = re.lastIndex;
    if (text) cur.push({ t: decode(text), b: bold });
    const tag = m[1].toLowerCase(); const closing = m[0].startsWith('</'); const attrs = m[2] || '';
    if (tag === 'b' || tag === 'strong') { bold = !closing; continue; }
    if (tag === 'br') { cur.push({ t: '\n', b: bold }); continue; }
    if (tag === 'i' || tag === 'em' || tag === 'span' || tag === 'small' || tag === 'ul' || tag === 'ol' || tag === 'dl') continue;
    if (['p','li','dt','dd','div','h3','h4'].includes(tag)) {
      flush();
      if (!closing) {
        if (tag === 'div' && /statline/.test(attrs)) { inStatline = true; kind = 'div'; continue; }
        if (tag === 'div' && inStatline) { kind = 'statline'; continue; }
        kind = (tag === 'div' && /mine/.test(attrs)) ? 'mine' : (tag === 'h3' || tag === 'h4') ? 'dt' : (tag as Block['kind']);
      } else {
        if (tag === 'div' && inStatline && kind !== 'statline') inStatline = false;
        if (tag === 'div' && kind === 'statline') { kind = 'div'; }
        else kind = 'p';
      }
    }
  }
  const tail = html.slice(last); if (tail) cur.push({ t: decode(tail), b: bold });
  flush();
  return blocks;
}

export function Rich({ html, style }: { html: string; style?: any }) {
  const T = useTheme();
  const blocks = React.useMemo(() => parse(html), [html]);
  const render = (segs: Seg[], base?: any) => (
    <Text style={[{ color: T.text, fontSize: 15, lineHeight: 21 }, base]}>
      {segs.map((s, i) => <Text key={i} style={s.b ? { fontWeight: '700' } : undefined}>{s.t}</Text>)}
    </Text>
  );
  const out: React.ReactNode[] = [];
  let statline: Seg[][] = [];
  const flushStat = (key: number) => {
    if (!statline.length) return;
    out.push(
      <View key={'st'+key} style={st.statline}>
        {statline.map((segs, i) => (
          <View key={i} style={[st.statCell, { borderColor: T.border, backgroundColor: T.chip }]}>
            {render(segs, { fontSize: 13, textAlign: 'center' })}
          </View>
        ))}
      </View>
    );
    statline = [];
  };
  blocks.forEach((b, i) => {
    if (b.kind === 'statline') { statline.push(b.segs); return; }
    flushStat(i);
    if (b.kind === 'li') out.push(<View key={i} style={st.li}><Text style={{ color: T.muted, marginRight: 6, lineHeight: 21 }}>•</Text><View style={{ flex: 1 }}>{render(b.segs)}</View></View>);
    else if (b.kind === 'dt') out.push(<View key={i} style={{ marginTop: 6 }}>{render(b.segs, { fontWeight: '700', fontSize: 13, color: T.muted, textTransform: 'uppercase', letterSpacing: 0.4 })}</View>);
    else if (b.kind === 'dd') out.push(<View key={i} style={{ marginBottom: 2 }}>{render(b.segs)}</View>);
    else if (b.kind === 'mine') out.push(<View key={i} style={[st.mine, { backgroundColor: T.mine, borderLeftColor: T.accent }]}>{render(b.segs)}</View>);
    else out.push(<View key={i} style={{ marginBottom: 6 }}>{render(b.segs)}</View>);
  });
  flushStat(blocks.length);
  return <View style={style}>{out}</View>;
}

const st = StyleSheet.create({
  li: { flexDirection: 'row', marginBottom: 4, paddingLeft: 4 },
  mine: { padding: 10, borderRadius: 8, borderLeftWidth: 3, marginTop: 4, marginBottom: 6 },
  statline: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginVertical: 6 },
  statCell: { flexGrow: 1, flexBasis: '30%', borderWidth: 1, borderRadius: 6, paddingVertical: 4, paddingHorizontal: 6 },
});
