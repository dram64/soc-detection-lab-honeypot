/** The analysis: what the numbers in run.json mean. Sources are in docs/investigations. */
import type { GroupId, ReplayKey, Step } from './run';

export const REPO = 'https://github.com/dram64/soc-detection-lab-honeypot';
const DOCS = `${REPO}/blob/main/docs/investigations`;
const RULES = `${REPO}/blob/main/sigma/rules`;

export const INVESTIGATIONS = [
  {
    id: 'INV-01',
    figure: '430 of 438',
    figureText: 'IPs behind the odd login also planted the key',
    title: 'The “345gs5662d34” login was not a separate botnet',
    finding:
      '430 of the 438 IPs that tried this odd username also planted the same SSH key. It is a follow-up step of the key botnet, so I withdrew the “Mirai” label I had first given it.',
    url: `${DOCS}/01-botnet-credential-marker.md`,
  },
  {
    id: 'INV-02',
    figure: '443 IPs',
    figureText: 'planted one identical SSH key',
    title: 'One SSH key, planted from 443 IPs',
    finding:
      'The same command planted the same key across cloud and home networks. No IP ran it more than 24 times, so blocking IPs would not have stopped it. The key itself is the thing to hunt for.',
    url: `${DOCS}/02-ssh-authorized-keys-implant.md`,
  },
  {
    id: 'INV-03',
    figure: '2 machines',
    figureText: 'delivered nearly every miner upload',
    title: 'A cryptominer kit, almost all from two machines',
    finding:
      'Two hosts uploaded the same miner files for two weeks, then locked their own SSH key in place. Here, blocking two IPs would have stopped nearly all of it.',
    url: `${DOCS}/03-crypto-mining-redtail.md`,
  },
  {
    id: 'INV-04',
    figure: '1 IP',
    figureText: 'made Uzbekistan look like the top attacker',
    title: 'Brute-forcers, credential checkers and proxy abuse',
    finding:
      'Most of the volume splits into a few behaviors that need different responses. It also shows why “top country” charts mislead.',
    url: `${DOCS}/04-automated-scanners.md`,
  },
] as const;

type InvestigationId = (typeof INVESTIGATIONS)[number]['id'];
export const investigation = (id: InvestigationId) => INVESTIGATIONS.find((i) => i.id === id)!;

export interface GroupContent {
  name: string;
  /** The finding, as a headline. */
  finding?: string;
  /** The hour that shows this group best, counted from May 6, 00:00 UTC. */
  moment?: number;
  what: string;
  so: string;
  investigation?: InvestigationId;
}

export const GROUPS: Record<GroupId, GroupContent> = {
  implant: {
    name: 'SSH key botnet',
    finding: 'One SSH key, planted from 443 IPs',
    moment: 200,
    what: 'Logs in as root, wipes the existing SSH keys and plants its own, so it can come back even after the password changes. It then usually opens a second connection with a login no real server should accept, possibly to spot honeypots.',
    so: 'Hunt for the key, not the IPs. The traffic comes from hundreds of machines, many of them probably victims too.',
    investigation: 'INV-02',
  },
  validator: {
    name: 'Credential checkers',
    finding: 'The loudest attackers changed nothing',
    moment: 210,
    what: 'Two machines logged in more than 8,000 times, printed “ok” and left. They were checking which root passwords work.',
    so: 'Very loud, but they changed nothing. On a real server, a successful login like this means that password is on somebody’s list.',
    investigation: 'INV-04',
  },
  pfcloud: {
    name: 'Username sprayers',
    finding: 'One hosting company looked like three countries',
    moment: 292,
    what: 'Machines on one hosting provider (Pfcloud) run the same list of about 315 usernames in bursts of around 40 minutes. When a login works, they record the system version and move on.',
    so: 'One provider appears as three countries. Rate-limiting the network makes more sense than blocking a country.',
    investigation: 'INV-04',
  },
  unmanaged: {
    name: 'Slow brute-forcers',
    finding: 'Slow guessing set off the most brute-force alerts',
    moment: 30,
    what: 'Machines on one network (Unmanaged Ltd), mainly three of them, try a short list of usernames, slowly, for the whole two weeks. Many connections claim to be PuTTY, a program people use by hand, which is almost certainly fake.',
    so: 'Only 6% of sessions, but 43% of brute-force alerts, because being slow and steady keeps tripping the rule.',
    investigation: 'INV-04',
  },
  redtail: {
    name: 'Cryptominer crew',
    finding: 'The smallest group was the most dangerous',
    moment: 346,
    what: 'Two machines upload a miner built for four processor types, run a script that appears to clear out rivals, then plant an SSH key and lock the file so nobody else can change it.',
    so: 'The smallest group and the most dangerous. The name RedTail comes from the file names; I did not analyze the files.',
    investigation: 'INV-03',
  },
  other: {
    name: 'Everyone else',
    what: 'Hundreds of unrelated scanners and guessers. Most try a few logins or read the system version, then leave.',
    so: 'Background noise that any server on the internet receives.',
  },
  unattributed: {
    name: 'Source IP not recovered',
    what: 'Sessions where the proxy log could not be matched to one connection, including about the first seven hours, before proxy logging started.',
    so: 'These are left unlabeled instead of guessed.',
  },
};

/** Captions while the 14 days play. Hours count from May 6, 00:00 UTC. */
export const MOMENTS: { from: number; to: number; text: string }[] = [
  { from: 19, to: 44, text: 'The first attacks arrive the evening the server starts recording.' },
  {
    from: 128,
    to: 152,
    text: 'One hosting company tries a list of usernames: 1,219 visits in an hour.',
  },
  { from: 186, to: 206, text: 'The SSH key botnet arrives. It will use 451 IPs in 63 countries.' },
  { from: 206, to: 246, text: 'Two computers test root passwords: 8,369 visits in 20 hours.' },
  { from: 288, to: 314, text: 'The hosting company is back: 3,440 visits in one day.' },
  {
    from: 340,
    to: 362,
    text: 'The cryptominer crew’s busiest day: only 77 visits, but the most dangerous.',
  },
  { from: 374, to: 999, text: 'Five groups made 74% of these attacks.' },
];

export const RULE_CONTENT: Record<
  string,
  {
    short: string;
    looksFor: string;
    weakness: string;
    file: string;
    investigation: InvestigationId;
  }
> = {
  'bc1c826e-f397-48e2-8288-fe41a92f3d70': {
    short: 'SSH key planted',
    looksFor: 'A command that contains both “authorized_keys” and “ssh-rsa”.',
    weakness:
      'Misses newer key types such as ed25519, and keys that are downloaded instead of typed.',
    file: `${RULES}/cowrie_ssh_authorized_keys_implant.yml`,
    investigation: 'INV-02',
  },
  'e235dc7b-3dbe-43c4-88c3-38e33a85b080': {
    short: 'Known botnet login',
    looksFor: 'Any login attempt with the username 345gs5662d34.',
    weakness: 'Very precise, but it stops working the day the botnet picks another string.',
    file: `${RULES}/cowrie_botnet_credential_marker.yml`,
    investigation: 'INV-01',
  },
  'a8f47e1c-9b22-4d3e-8c5a-2f9d8e1b6c47': {
    short: 'Brute force',
    looksFor: 'Five or more failed logins from one IP within 5 minutes.',
    weakness:
      'Fixed 5-minute buckets can split a burst in two and miss it. It also re-alerts on the same IP.',
    file: `${RULES}/ssh_brute_force.yml`,
    investigation: 'INV-04',
  },
  '517341d6-4488-4f38-a08e-c5b24aa30496': {
    short: 'High-rate scanner',
    looksFor: 'Twenty or more connections an hour from one IP using a known automation library.',
    weakness: 'Trusts the name the client gives itself, which is easy to fake.',
    file: `${RULES}/cowrie_automated_ssh_client.yml`,
    investigation: 'INV-04',
  },
  '365b73e5-7b21-43a9-ae6b-d69deab771a6': {
    short: 'Cryptominer upload',
    looksFor: 'Uploaded files named redtail.*, setup.sh or clean.sh.',
    weakness: 'Depends on file names. Renaming the files would get past it.',
    file: `${RULES}/cowrie_miner_payload_upload.yml`,
    investigation: 'INV-03',
  },
  'b3e91f4d-7a55-4c1b-9e22-8f3d1e5a7b4c': {
    short: 'Username spraying',
    looksFor: 'Ten or more different usernames from one IP within 10 minutes.',
    weakness: 'Slow attackers with a short list stay under it. The brute-force rule covers them.',
    file: `${RULES}/credential_stuffing.yml`,
    investigation: 'INV-04',
  },
  '91f0e1bb-037a-4fdf-87e1-9f0a4747fa13': {
    short: 'Proxy attempt',
    looksFor: 'Any request to forward a connection through the server.',
    weakness: 'Administrators do this too, so real servers would need an allow list.',
    file: `${RULES}/cowrie_direct_tcpip_proxy.yml`,
    investigation: 'INV-04',
  },
  'b5eec7ec-aa02-4c81-aebc-bc11577761e7': {
    short: 'Miner reconnaissance',
    looksFor: 'Commands that count CPU cores or look for a miner that is already running.',
    weakness: 'Administrators count CPU cores too. Pair it with an unusual login before alerting.',
    file: `${RULES}/cowrie_miner_recon.yml`,
    investigation: 'INV-03',
  },
};

/** ATT&CK v19.2 techniques covered by the eight rules, in tactic order. */
export const TACTICS: { tactic: string; techniques: { id: string; name: string }[] }[] = [
  { tactic: 'Reconnaissance', techniques: [{ id: 'T1595', name: 'Active scanning' }] },
  {
    tactic: 'Credential access',
    techniques: [
      { id: 'T1110.001', name: 'Password guessing' },
      { id: 'T1110.004', name: 'Credential stuffing' },
    ],
  },
  { tactic: 'Persistence', techniques: [{ id: 'T1098.004', name: 'SSH authorized keys' }] },
  {
    tactic: 'Defense impairment',
    techniques: [{ id: 'T1222.002', name: 'File permission changes' }],
  },
  {
    tactic: 'Discovery',
    techniques: [
      { id: 'T1057', name: 'Process discovery' },
      { id: 'T1082', name: 'System information' },
    ],
  },
  {
    tactic: 'Command and control',
    techniques: [
      { id: 'T1105', name: 'Tool transfer' },
      { id: 'T1090', name: 'Proxy' },
    ],
  },
  { tactic: 'Impact', techniques: [{ id: 'T1496.001', name: 'Compute hijacking' }] },
];

export const REPLAYS: Record<ReplayKey, { tab: string; summary: string }> = {
  implant: {
    tab: 'Planting a key',
    summary: 'The key botnet’s whole visit. It needs about one second after logging in.',
  },
  takeover: {
    tab: 'Full takeover',
    summary:
      'The same botnet staying longer: it locks out the owner, kills rival malware, then sizes up the machine.',
  },
  miner: {
    tab: 'Cryptominer drop',
    summary:
      'The first visit from the miner crew. One line runs its scripts, deletes them and locks its key in place.',
  },
  validator: {
    tab: 'Password check',
    summary: 'One of more than 5,900 near-identical visits from a single machine in Uzbekistan.',
  },
  bruteforce: {
    tab: 'Brute force',
    summary: 'Five guesses in seven seconds, which is exactly enough to trip the brute-force rule.',
  },
  proxy: {
    tab: 'Proxy test',
    summary: 'This visitor does not want the server. It wants to send its own traffic through it.',
  },
};

const COMMAND_NOTES: [RegExp, string][] = [
  [
    /clean\.sh/,
    'Runs both scripts, plants its own SSH key, then locks the key file. The code at the end prints “auth_ok”.',
  ],
  [/lockr -ia/, 'Removes the protection that stops the SSH folder being changed.'],
  [/mdrfckr/, 'Deletes every existing SSH key and adds its own. This is the way back in.'],
  [/chpasswd/, 'Changes the root password, locking out the owner. The value is redacted.'],
  [/pkill -9 secure\.sh/, 'Kills rival malware and empties the list of blocked hosts.'],
  [/\\x6F\\x6B/, 'Prints “ok”. That proves the password works and commands run.'],
  [/cpuinfo.*wc -l/, 'Counts CPU cores, which tells it how useful the machine is for mining.'],
  [/cpuinfo|lscpu/, 'Reads the processor model.'],
  [/^free/, 'Checks the memory.'],
  [/^df/, 'Checks the disk size.'],
  [/^crontab/, 'Looks for scheduled jobs.'],
  [/^w$/, 'Checks who else is logged in.'],
  [/^whoami/, 'Confirms which user it is.'],
  [/^top/, 'Looks at what is running.'],
  [/^uname/, 'Reads the system version.'],
  [/\bls\b/, 'Checks that basic tools look real.'],
];

/** Plain-language meaning of one replay line. */
export function explain(step: Step): string {
  switch (step.kind) {
    case 'connect':
      return 'Connects. The real IP was recovered from the proxy log.';
    case 'client':
      return 'The software the visitor says it is using.';
    case 'failed':
      return 'Login rejected.';
    case 'accepted':
      return 'Login accepted. The honeypot lets many guesses in on purpose.';
    case 'upload':
      return step.text.startsWith('redtail')
        ? 'Miner build for one processor type.'
        : 'Uploads a helper script.';
    case 'write':
      return 'File changed on the decoy system.';
    case 'proxy':
      return 'Asks to be connected onward to this address. The honeypot logs it but does not relay it.';
    case 'closed':
      return 'Disconnects.';
    case 'command':
      return COMMAND_NOTES.find(([re]) => re.test(step.text))?.[1] ?? '';
  }
}
