import { useCallback, useState } from 'react';
import { Credentials } from './components/Credentials';
import { Detections } from './components/Detections';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Findings } from './components/Findings';
import { Investigations } from './components/Investigations';
import { Method } from './components/Method';
import { Origins } from './components/Origins';
import { SessionReplay } from './components/SessionReplay';

export function App() {
  /** Set by a finding's button; the graphic jumps there. */
  const [jump, setJump] = useState<{ hour: number } | null>(null);
  const show = useCallback((hour: number) => {
    setJump({ hour });
    document.getElementById('top')?.scrollIntoView?.();
  }, []);
  return (
    <>
      <Header />
      <main>
        <Hero jump={jump} />
        <Findings onShow={show} />
        <SessionReplay />
        <Detections />
        <Investigations />
        <Origins />
        <Credentials />
        <Method />
      </main>
    </>
  );
}
