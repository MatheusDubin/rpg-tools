import { useColorScheme } from 'react-native';

export const palettes = {
  light: {
    bg:'#f3efe6', card:'#fffdf8', text:'#1d1a16', muted:'#6b6459', border:'#e1d9c9',
    accent:'#8a3b2a', accentText:'#ffffff', pipOff:'#e5dccb', pipOn:'#8a3b2a', fail:'#b3261e',
    chip:'#ece5d6', mine:'#f6ecd9', tabBg:'#fffdf8', input:'#ffffff',
  },
  dark: {
    bg:'#15130f', card:'#1f1c17', text:'#efe8db', muted:'#a39a8a', border:'#332e26',
    accent:'#d97b5c', accentText:'#1a0f0a', pipOff:'#3a342b', pipOn:'#d97b5c', fail:'#e5534b',
    chip:'#2b2620', mine:'#2a2419', tabBg:'#1f1c17', input:'#262219',
  },
};
export type Palette = typeof palettes.light;
export function useTheme(): Palette {
  const s = useColorScheme();
  return s === 'dark' ? palettes.dark : palettes.light;
}
