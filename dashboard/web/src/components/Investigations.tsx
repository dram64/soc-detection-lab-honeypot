import { INVESTIGATIONS } from '../data/content';
import { External, Section } from './ui';

export function Investigations() {
  return (
    <Section
      id="investigations"
      title="Four investigations"
      lede="Each write-up covers the evidence, how serious it is, what an analyst should do next, and how the rule could be better."
    >
      <ul className="grid gap-x-10 gap-y-10 md:grid-cols-2">
        {INVESTIGATIONS.map((i) => (
          <li key={i.id}>
            <h3 className="text-balance font-display text-xl font-extrabold leading-snug">
              {i.title}
            </h3>
            <p className="mt-3 leading-relaxed text-muted">{i.finding}</p>
            <p className="mt-3 text-sm">
              <External href={i.url}>Read {i.id}</External>
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
