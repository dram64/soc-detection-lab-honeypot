import { INVESTIGATIONS } from '../data/content';
import { External, Section } from './ui';

export function Investigations() {
  return (
    <Section
      id="investigations"
      title="Four investigations"
      visual={
        <ul className="grid gap-x-12 gap-y-16 md:grid-cols-2">
          {INVESTIGATIONS.map((i) => (
            <li key={i.id} className="border-t-2 border-ink pt-5">
              <p>
                <span className="block font-display text-5xl font-extrabold leading-none tracking-tight sm:text-6xl">
                  {i.figure}
                </span>
                <span className="mt-2 block text-lg">{i.figureText}</span>
              </p>
              <h3 className="mt-8 text-balance font-display text-xl font-extrabold leading-snug">
                {i.title}
              </h3>
              <p className="mt-2 leading-relaxed text-muted">{i.finding}</p>
              <p className="mt-3">
                <External href={i.url}>Read {i.id}</External>
              </p>
            </li>
          ))}
        </ul>
      }
    >
      <p className="max-w-3xl leading-relaxed text-muted">
        Each write-up covers the evidence, how serious it is, what an analyst should do next, and
        how the rule could be better.
      </p>
    </Section>
  );
}
