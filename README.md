# SOC detection lab

I ran a Cowrie SSH honeypot on the open internet for 14 days, May 6 to 21, 2026. It recorded 36,440 sessions. In September 2026 I replayed the saved logs in Elastic, where eight Sigma rules raised 4,905 alerts, and wrote four investigations from them. The collection servers have since been shut down.

**Results:** [desiramirez.com/#soc](https://desiramirez.com/#soc)

| Start here | |
|---|---|
| [Investigations](docs/investigations/) | Four write-ups with evidence, ATT&CK mapping and next steps |
| [Sigma rules](sigma/) | The eight rules, and the pipeline that converts them for Elastic |
| [Source IP matching](elastic/soc_elastic/correlate.py) | Matches honeypot sessions to source IPs |
| [Replay evidence](elastic/evidence/) | Alert counts and screenshots from Elastic |
| [Infrastructure](dashboard/infrastructure/terraform/) | Terraform for the AWS pipeline |

## How it works

```mermaid
flowchart LR
  net["Internet"] --> ha["HAProxy<br/>DigitalOcean, port 22"]
  ha <-->|reverse SSH tunnel| pi["Cowrie<br/>Raspberry Pi 5"]
  ha -->|fluent-bit| s3[("S3")]
  pi -->|fluent-bit| s3
  s3 --> ingest["Ingest Lambda<br/>source IP matching, GeoLite2"]
  ingest --> db[("DynamoDB")]
  db --> agg["Aggregator Lambda"] --> db
  db --> api["API Gateway and Lambda"] --> web["React dashboard<br/>CloudFront, Cloudflare"]
  s3 -.->|archive, replayed offline| es["Elasticsearch and Kibana<br/>8 Sigma rules"]
```

- **Honeypot.** Cowrie ran on a Raspberry Pi. The Pi opened the tunnel itself, so no port was forwarded on the home network.
- **Source IPs.** The tunnel made every session look like it came from `127.0.0.1`. The ingest Lambda matches each Cowrie session to the HAProxy log line within 500 ms of it. If more than one address fits, the session is marked ambiguous and left without an IP.
- **Storage and API.** Events and running totals share one DynamoDB table. A Lambda API serves the React dashboard.
- **Monitoring.** CloudWatch alarms fired if either server stopped sending logs for 15 minutes.
- **Deployment.** GitHub Actions deploys through short-lived AWS credentials, with a role that cannot create access keys.

## Collection results

| Metric | Value |
|---|---|
| Events | 231,930 |
| Sessions | 36,440 |
| Login attempts | 36,405 |
| Commands run | 16,180 |
| Source IPs seen by HAProxy | 1,322, from 83 countries |
| Sessions matched to a source IP | 34,956 (95.9%), from 1,287 IPs in 80 countries |
| Distinct uploaded payloads | 16 |

The two country counts use different lookups: ip-api.com for all 1,322 addresses, and MaxMind GeoLite2 for the 1,287 tied to a session. Payloads are identified by file name and SHA-256 only. No binary was kept or analyzed, so family names such as RedTail come from file names.

<details>
<summary>Corrections to earlier versions of this README</summary>

- 84 countries was a miscount. The lookup returned two countries under two spellings each.
- 20 malware payloads is now 16 uploaded files. The other four hashes were text files written by shell commands, such as `authorized_keys`.
- The credential `345gs5662d34` was called a Mirai marker. The data does not support that. It belongs to the SSH key campaign described in [INV-01](docs/investigations/01-botnet-credential-marker.md).

</details>

## Detection and analysis

The replay runs in Docker on one computer, with every port bound to `127.0.0.1`.

| Step | What was done | Where |
|---|---|---|
| Ingest | Loaded all 231,930 archived events with an ECS-aligned mapping, and rebuilt source IPs with the same matching as the live pipeline | [elastic/soc_elastic/](elastic/soc_elastic/) |
| Rules | Converted eight Sigma rules to ES\|QL with pySigma and loaded them into Kibana with ATT&CK mappings | [sigma/](sigma/), [elastic/detection-rules/](elastic/detection-rules/) |
| Replay | Ran each rule once over the archive. Every alert count matches the same query run directly on the index | [elastic/evidence/](elastic/evidence/) |
| Analysis | Wrote four investigations with evidence, severity and next steps | [docs/investigations/](docs/investigations/) |

| Rule | ATT&CK | Alerts |
|---|---|---|
| SSH authorized_keys implant | T1098.004, T1222.002 | 1,577 |
| Botnet credential marker `345gs5662d34` | T1110.001 | 1,523 |
| SSH brute force (correlation) | T1110.001 | 1,054 |
| High-rate automated SSH scanner (correlation) | T1595 | 219 |
| Crypto-miner payload upload (RedTail) | T1105, T1496.001 | 188 |
| Credential stuffing (correlation) | T1110.004 | 168 |
| SSH port-forward (direct-tcpip) request | T1090 | 130 |
| Crypto-mining host recon | T1057, T1082 | 46 |

Three more rules need Suricata, MISP or Zeek data that this lab did not collect. They are kept in [sigma/rules/not-deployed/](sigma/rules/not-deployed/).

![Alerts over the 14 days, by rule](elastic/evidence/screenshots/dash-alerts.png)

## Privacy

- Attempted passwords are stored only if they appear on a known attack list. For the rest, only the length is kept.
- Uploaded files are not kept, only their names and SHA-256 hashes.
- Test data in this repo is sanitized. My own address is replaced with a documentation address.

## Tests and deployment

- 262 tests for the pipeline and dashboard API, and 75 for the replay tools, run with pytest on GitHub Actions.
- Every pull request also runs ruff, `terraform validate`, tflint, tfsec, gitleaks and `sigma check`.
- Pull requests that touch infrastructure get a `terraform plan`. Applying it is a manual step.

## Design decisions

| ADR | Decision |
|---|---|
| [001](dashboard/docs/adr/001-data-schema.md) | Cowrie event schema as the canonical data model |
| [002](dashboard/docs/adr/002-log-shipping.md) | Pi → S3 PutObject → Lambda for log shipping |
| [003](dashboard/docs/adr/003-single-table-design.md) | DynamoDB single-table design |
| [004](dashboard/docs/adr/004-frontend-stack.md) | Frontend stack: React 18 + Vite + TS + TanStack Query + Tailwind |
| [005](dashboard/docs/adr/005-password-filtering.md) | Attempted-password dictionary filtering (`<filtered:len=N>` for non-dictionary values) |
| [007](dashboard/docs/adr/007-cloudflare-waf-over-aws-waf.md) | Cloudflare proxied DNS as edge WAF (no AWS WAF) |
| [009](dashboard/docs/adr/009-captured-malware-policy.md) | Captured-malware policy: SHA + URL only, no binary retention |
| [010](dashboard/docs/adr/010-fluent-bit-edge-shippers.md) | fluent-bit on Pi + droplet, timestamp-window correlation (supersedes part of ADR-002) |
| [011](dashboard/docs/adr/011-cicd-permission-boundary.md) | CI/CD permission boundary: human-managed credentials are separate from CI-managed infrastructure |

## Repository layout

| Folder | What is in it |
|---|---|
| `dashboard/` | Collection pipeline and dashboard: Lambda code, Terraform, React app, tests and runbooks |
| `elastic/` | Local Elasticsearch and Kibana, the replay loader, dashboards and evidence |
| `sigma/` | Sigma rules and the Cowrie to ECS pipeline |
| `docs/investigations/` | The four investigations |
| `.github/workflows/` | Tests, scans and deployment |

## License

MIT. More of my work: [desiramirez.com](https://desiramirez.com)
