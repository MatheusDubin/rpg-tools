import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Home } from './src/Home';
import { Sheet } from './src/Sheet';
import { byId } from './src/characters';

const LAST = 'last-character';

export default function App() {
  const [id, setId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { AsyncStorage.getItem(LAST).then(v => { if (v && byId(v)) setId(v); }).finally(() => setReady(true)); }, []);
  const pick = (next: string | null) => { setId(next); if (next) AsyncStorage.setItem(LAST, next).catch(() => {}); else AsyncStorage.removeItem(LAST).catch(() => {}); };
  const C = id ? byId(id) : null;
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      {!ready ? null : C ? <Sheet key={C.id} C={C} onBack={() => pick(null)} /> : <Home onPick={pick} />}
    </SafeAreaProvider>
  );
}
