"""Build the public dashboard's dataset from the archived run.

    python -m soc_elastic.export_dashboard \
        --cowrie C:/tmp/cowrie-archive --haproxy C:/tmp/haproxy-archive \
        --geoip-dir ../dashboard/functions/layers/geolite2 \
        --alerts evidence/alerts.ndjson --out ../dashboard/web/src/data/run.json

Every number on the dashboard comes from this file, so the page can be
regenerated and checked instead of trusted. It reads the same archive as
`load.py`, through the same `to_ecs` transform, so source IPs are recovered the
same way and ADR-005 has already been applied before anything is counted.

Sessions are sorted into activity groups. A group is this project's own label
for traffic that shares tooling or a network, not a confirmed actor. The rules
are in `classify`, first match wins, and the reasoning is in docs/investigations.
"""

from __future__ import annotations

import argparse
import json
import re
from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any

IMPLANT_KEY = "mdrfckr"
MARKER_USER = "345gs5662d34"
REDTAIL_IPS = frozenset({"130.12.180.51", "213.209.159.158"})
VALIDATOR_IPS = frozenset({"93.188.83.96", "102.113.248.95"})
PFCLOUD_ASN = 51396
UNMANAGED_ASN = 47890

GROUPS = ("implant", "validator", "pfcloud", "unmanaged", "redtail", "other", "unattributed")

# One representative session per behaviour, from the investigations.
REPLAY_SESSIONS = {
    "implant": "00e8e903862a",
    "takeover": "0a25cbecc891",
    "miner": "446af9f83595",
    "validator": "3dcbc701b3e9",
    "bruteforce": "07693523b310",
    "proxy": "c6b44a9c28f2",
}

_CHPASSWD = re.compile(r'(echo\s+"?[\w-]+:)[^"|]+("?\s*\|\s*chpasswd)')
_SSH_KEY = re.compile(r"(ssh-rsa\s+[A-Za-z0-9+/]{12})[A-Za-z0-9+/=]+")


def public_command(cmd: str) -> str:
    """A command as the dashboard shows it: passwords the attacker set are
    redacted (ADR-005's intent) and public keys shortened to stay readable."""
    return _SSH_KEY.sub(r"\1…", _CHPASSWD.sub(r"\1<redacted>\2", cmd))


@dataclass
class Session:
    start: str
    ip: str | None = None
    country: str | None = None
    country_name: str | None = None
    asn: int | None = None
    org: str | None = None
    events: Counter[str] = field(default_factory=Counter)  # per UTC day
    actions: Counter[str] = field(default_factory=Counter)
    commands: list[str] = field(default_factory=list)
    users: list[str] = field(default_factory=list)
    uploads: list[str] = field(default_factory=list)
    group: str = "other"


def collect(docs: Iterable[dict[str, Any]]) -> tuple[dict[str, Session], Counter[str]]:
    """Fold ECS documents into sessions, and count public password values."""
    sessions: dict[str, Session] = {}
    passwords: Counter[str] = Counter()
    for d in docs:
        ts, action, c = d["@timestamp"], d["event"]["action"], d["cowrie"]
        s = sessions.setdefault(c["session"], Session(start=ts))
        s.start = min(s.start, ts)
        s.events[ts[:10]] += 1
        s.actions[action] += 1
        src = d.get("source", {})
        if "ip" in src:
            s.ip = src["ip"]
            s.country = src.get("geo", {}).get("country_iso_code")
            s.country_name = src.get("geo", {}).get("country_name")
            s.asn = src.get("as", {}).get("number")
            s.org = src.get("as", {}).get("organization", {}).get("name")
        if action == "cowrie.command.input" and (cmd := d.get("process", {}).get("command_line")):
            s.commands.append(cmd)
        if action.startswith("cowrie.login.") and (user := d.get("user", {}).get("name")):
            s.users.append(user)
        if action == "cowrie.session.file_upload" and (name := d.get("file", {}).get("name")):
            s.uploads.append(name)
        if "password" in c:
            passwords[c["password"]] += 1
    return sessions, passwords


def classify(s: Session, implant_ips: set[str]) -> str:
    if any(IMPLANT_KEY in c for c in s.commands) or MARKER_USER in s.users:
        return "implant"
    if s.ip in REDTAIL_IPS or any(u.startswith("redtail.") for u in s.uploads):
        return "redtail"
    if s.ip in VALIDATOR_IPS:
        return "validator"
    if s.asn == PFCLOUD_ASN:
        return "pfcloud"
    if s.asn == UNMANAGED_ASN:
        return "unmanaged"
    if s.ip in implant_ips:
        return "implant"
    return "other" if s.ip else "unattributed"


def assign_groups(sessions: dict[str, Session]) -> None:
    implant_ips = {
        s.ip for s in sessions.values() if s.ip and any(IMPLANT_KEY in c for c in s.commands)
    }
    for s in sessions.values():
        s.group = classify(s, implant_ips)


def _top(counter: Counter[Any], n: int) -> list[dict[str, Any]]:
    ranked = sorted(counter.items(), key=lambda kv: (-kv[1], str(kv[0])))
    return [{"value": k, "count": v} for k, v in ranked[:n]]


def group_profile(group: str, members: list[Session]) -> dict[str, Any]:
    actions: Counter[str] = sum((s.actions for s in members), Counter())
    ips_by_org: dict[str, set[str]] = defaultdict(set)
    for s in members:
        if s.org and s.ip:
            ips_by_org[s.org].add(s.ip)
    orgs = Counter(s.org for s in members if s.org)
    return {
        "id": group,
        "sessions": len(members),
        "events": sum(actions.values()),
        "ips": len({s.ip for s in members if s.ip}),
        "countries": len({s.country for s in members if s.country}),
        "loginFailed": actions["cowrie.login.failed"],
        "loginAccepted": actions["cowrie.login.success"],
        "commands": sum(len(s.commands) for s in members),
        "uploads": actions["cowrie.session.file_upload"],
        "first": min(s.start for s in members),
        "last": max(s.start for s in members),
        "networks": [{**row, "ips": len(ips_by_org[row["value"]])} for row in _top(orgs, 4)],
        "topCommands": _top(Counter(public_command(c) for s in members for c in s.commands), 4),
        "topUsernames": _top(Counter(u for s in members for u in s.users), 5),
    }


def daily(sessions: Iterable[Session]) -> list[dict[str, Any]]:
    days: dict[str, Counter[str]] = defaultdict(Counter)
    for s in sessions:
        for day, n in s.events.items():
            days[day][s.group] += n
    return [
        {"date": d, "total": sum(c.values()), "groups": {g: c[g] for g in GROUPS if c[g]}}
        for d, c in sorted(days.items())
    ]


def hourly(sessions: Iterable[Session], first_day: str, days: int) -> dict[str, list[int]]:
    """Sessions started in each UTC hour of the run, per group, as one flat list."""
    day0 = datetime.fromisoformat(f"{first_day}T00:00:00+00:00")
    out: dict[str, list[int]] = {}
    for s in sessions:
        hour = int((datetime.fromisoformat(s.start) - day0).total_seconds() // 3600)
        out.setdefault(s.group, [0] * (days * 24))[hour] += 1
    return {g: out[g] for g in GROUPS if g in out}


def timeline(sessions: Iterable[Session], first_day: str) -> dict[str, Any]:
    """Sessions per UTC hour, country and group, for the animated globe. Rows are
    [hour, country index or -1, group index, sessions]; -1 means no known country."""
    day0 = datetime.fromisoformat(f"{first_day}T00:00:00+00:00")
    count: Counter[tuple[int, str, int]] = Counter()
    for s in sessions:
        hour = int((datetime.fromisoformat(s.start) - day0).total_seconds() // 3600)
        count[hour, s.country or "", GROUPS.index(s.group)] += 1
    codes = sorted({cc for _, cc, _ in count if cc})
    index = {"": -1, **{cc: i for i, cc in enumerate(codes)}}
    return {
        "groups": list(GROUPS),
        "countries": codes,
        "rows": [[h, index[cc], g, n] for (h, cc, g), n in sorted(count.items())],
    }


def countries(sessions: Iterable[Session]) -> list[dict[str, Any]]:
    count: Counter[str] = Counter()
    names: dict[str, str] = {}
    ips: dict[str, Counter[str]] = defaultdict(Counter)
    groups: dict[str, Counter[str]] = defaultdict(Counter)
    for s in sessions:
        if s.country and s.ip:
            count[s.country] += 1
            names[s.country] = s.country_name or s.country
            ips[s.country][s.ip] += 1
            groups[s.country][s.group] += 1
    return [
        {
            "code": row["value"],
            "name": names[row["value"]],
            "sessions": row["count"],
            "ips": len(ips[row["value"]]),
            "groups": {g: n for g in GROUPS if (n := groups[row["value"]][g])},
        }
        for row in _top(count, len(count))
    ]


def alert_summary(alerts: list[dict[str, Any]], sessions: dict[str, Session]) -> dict[str, Any]:
    """Alerts per rule and day, and per activity group. Event rules carry a
    session id. Correlation rules only carry a source IP, so they take the group
    that IP's sessions mostly belong to."""
    by_ip: dict[str, Counter[str]] = defaultdict(Counter)
    for s in sessions.values():
        if s.ip:
            by_ip[s.ip][s.group] += 1
    per_rule: dict[str, dict[str, Any]] = {}
    groups: Counter[str] = Counter()
    for a in alerts:
        session = sessions.get(a.get("cowrie.session", ""))
        ip = a.get("source.ip")
        if session:
            group = session.group
        elif ip in by_ip:
            group = by_ip[ip].most_common(1)[0][0]
        else:
            group = "unattributed"
        groups[group] += 1
        r = per_rule.setdefault(
            a["rule_id"],
            {
                "id": a["rule_id"],
                "name": a["rule"].removeprefix("[Sigma] "),
                "severity": a["severity"],
                "attack": a["attack"],
                "alerts": 0,
                "ips": set(),
                "days": Counter(),
                "groups": Counter(),
            },
        )
        r["alerts"] += 1
        r["days"][(a.get("event_time") or a["timebucket"])[:10]] += 1
        r["groups"][group] += 1
        if ip:
            r["ips"].add(ip)
    rules = sorted(per_rule.values(), key=lambda r: -r["alerts"])
    return {
        "total": len(alerts),
        "groups": {g: groups[g] for g in GROUPS if groups[g]},
        "rules": [
            {
                **r,
                "ips": len(r["ips"]),
                "days": dict(sorted(r["days"].items())),
                "groups": {g: r["groups"][g] for g in GROUPS if r["groups"][g]},
            }
            for r in rules
        ],
    }


def _step(d: dict[str, Any]) -> tuple[str, str] | None:
    """(kind, text) for a replay line, or None for protocol bookkeeping."""
    action, c = d["event"]["action"], d["cowrie"]
    if action == "cowrie.session.connect":
        return "connect", d["source"]["ip"]
    if action == "cowrie.client.version":
        return "client", c["client"]["version"]
    if action in ("cowrie.login.success", "cowrie.login.failed"):
        kind = "accepted" if action.endswith("success") else "failed"
        return kind, f"{d['user']['name']} / {c['password']}"
    if action == "cowrie.command.input" and "process" in d:
        return "command", public_command(d["process"]["command_line"])
    if action == "cowrie.session.file_upload":
        return "upload", f"{d['file']['name']}  sha256 {d['file']['hash']['sha256'][:12]}…"
    if action == "cowrie.session.file_download":
        return "write", d["file"]["path"]
    if action == "cowrie.direct-tcpip.request":
        return "proxy", f"{d['destination']['address']}:{d['destination']['port']}"
    if action == "cowrie.session.closed":
        return "closed", ""
    return None


def replay(key: str, docs: list[dict[str, Any]], session: Session) -> dict[str, Any]:
    docs = sorted(docs, key=lambda d: d["@timestamp"])
    t0 = datetime.fromisoformat(docs[0]["@timestamp"])
    steps = []
    for d in docs:
        if step := _step(d):
            ms = (datetime.fromisoformat(d["@timestamp"]) - t0).total_seconds() * 1000
            steps.append({"ms": round(ms), "kind": step[0], "text": step[1]})
    return {
        "key": key,
        "session": docs[0]["cowrie"]["session"],
        "start": docs[0]["@timestamp"],
        "ip": session.ip,
        "org": session.org,
        "country": session.country_name,
        "steps": steps,
    }


def build(
    docs: list[dict[str, Any]],
    alerts: list[dict[str, Any]],
    ingress_ips: int,
    replay_sessions: dict[str, str] = REPLAY_SESSIONS,
) -> dict[str, Any]:
    sessions, passwords = collect(docs)
    assign_groups(sessions)
    by_group: dict[str, list[Session]] = defaultdict(list)
    for s in sessions.values():
        by_group[s.group].append(s)
    wanted = {sid: key for key, sid in replay_sessions.items()}
    replay_docs: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for d in docs:
        if (sid := d["cowrie"]["session"]) in wanted:
            replay_docs[sid].append(d)
    redacted = sum(n for p, n in passwords.items() if p.startswith("<filtered:"))
    dictionary_hits = Counter(
        {p: n for p, n in passwords.items() if not p.startswith("<filtered:")}
    )
    actions: Counter[str] = sum((s.actions for s in sessions.values()), Counter())
    all_commands = Counter(public_command(c) for s in sessions.values() for c in s.commands)
    days = daily(sessions.values())
    return {
        "totals": {
            "events": len(docs),
            "sessions": len(sessions),
            "logins": actions["cowrie.login.failed"] + actions["cowrie.login.success"],
            "loginsAccepted": actions["cowrie.login.success"],
            "commands": sum(all_commands.values()),
            "ingressIps": ingress_ips,
            "sessionIps": len({s.ip for s in sessions.values() if s.ip}),
            "attributedSessions": sum(1 for s in sessions.values() if s.ip),
        },
        "days": days,
        "hours": hourly(sessions.values(), days[0]["date"], len(days)),
        "timeline": timeline(sessions.values(), days[0]["date"]),
        "groups": [group_profile(g, by_group[g]) for g in GROUPS if by_group[g]],
        "countries": countries(sessions.values()),
        "usernames": _top(Counter(u for s in sessions.values() for u in s.users), 10),
        "passwords": {
            "attempts": sum(passwords.values()),
            "redacted": redacted,
            "top": _top(dictionary_hits, 10),
        },
        "commands": _top(all_commands, 8),
        "alerts": alert_summary(alerts, sessions),
        "replays": [
            replay(wanted[sid], replay_docs[sid], sessions[sid])
            for sid in replay_sessions.values()
            if sid in replay_docs
        ],
    }


def main(argv: list[str] | None = None) -> int:  # pragma: no cover - CLI glue
    from functions.shared.password_classifier import load_dictionary

    from .archive import ReadStats
    from .correlate import attribute_sessions
    from .geo import GeoLookup
    from .load import build_haproxy_index, connect_times, iter_actions

    p = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    p.add_argument("--cowrie", type=Path, required=True)
    p.add_argument("--haproxy", type=Path, required=True)
    p.add_argument("--geoip-dir", type=Path, required=True)
    p.add_argument("--alerts", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    args = p.parse_args(argv)

    index, _ = build_haproxy_index(args.haproxy, ReadStats())
    attributions = attribute_sessions(connect_times(args.cowrie), index)
    actions = iter_actions(
        args.cowrie,
        attributions,
        GeoLookup.from_dir(args.geoip_dir),
        load_dictionary(),
        ReadStats(),
        Counter(),
    )
    docs = [doc for _, _, doc in actions]
    alerts = [json.loads(x) for x in args.alerts.read_text("utf-8").splitlines() if x.strip()]
    data = build(docs, alerts, len(index.unique_client_ips()))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    # Kept apart and compact: it is only loaded for the globe.
    args.out.with_name("timeline.json").write_text(
        json.dumps(data.pop("timeline"), separators=(",", ":")) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    args.out.write_text(
        json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n"
    )
    print(json.dumps(data["totals"], indent=2))
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
