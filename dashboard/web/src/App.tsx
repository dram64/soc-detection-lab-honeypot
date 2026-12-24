import { Credentials } from './components/Credentials';
import { Detections } from './components/Detections';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Attackers } from './components/Attackers';
import { Investigations } from './components/Investigations';
import { Method } from './components/Method';
import { Origins } from './components/Origins';
import { SessionReplay } from './components/SessionReplay';

export function App() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <Hero />
        <Attackers />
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
