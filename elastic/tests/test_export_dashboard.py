from __future__ import annotations

import json
from typing import Any

from soc_elastic.export_dashboard import build, public_command

DAY1, DAY2 = "2026-05-14", "2026-05-15"


def doc(
    session: str,
    action: str,
    ts: str,
    ip: str | None = None,
    asn: int = 1,
    cc: str = "NL",
    **extra: Any,
) -> dict[str, Any]:
    d: dict[str, Any] = {
        "@timestamp": ts,
        "event": {"action": f"cowrie.{action}"},
        "cowrie": {"session": session, **extra.pop("cowrie", {})},
        **extra,
    }
    if ip:
        d["source"] = {
            "ip": ip,
            "geo": {"country_iso_code": cc, "country_name": f"Name {cc}"},
            "as": {"number": asn, "organization": {"name": f"AS{asn}"}},
        }
    return d


IMPLANT_CMD = 'echo "ssh-rsa AAAAB3NzaC1yc2EAAAABJQ== mdrfckr">>.ssh/authorized_keys'


def dataset() -> list[dict[str, Any]]:
    bot = {"ip": "203.0.113.1"}
    kit = {"ip": "130.12.180.51"}
    return [
        # Implant session, with every line type a replay can show.
        doc("s1", "session.connect", f"{DAY1}T23:59:59.000Z", **bot),
        doc(
            "s1",
            "client.version",
            f"{DAY1}T23:59:59.100Z",
            **bot,
            cowrie={"client": {"version": "SSH-2.0-Go"}},
        ),
        doc("s1", "client.kex", f"{DAY1}T23:59:59.150Z", **bot),
        doc(
            "s1",
            "login.failed",
            f"{DAY1}T23:59:59.200Z",
            **bot,
            user={"name": "root"},
            cowrie={"password": "<filtered:len=9>"},
        ),
        doc(
            "s1",
            "login.success",
            f"{DAY1}T23:59:59.300Z",
            **bot,
            user={"name": "root"},
            cowrie={"password": "123456"},
        ),
        doc(
            "s1",
            "command.input",
            f"{DAY2}T00:00:00.500Z",
            **bot,
            process={"command_line": IMPLANT_CMD},
        ),
        doc("s1", "command.input", f"{DAY2}T00:00:00.600Z", **bot),
        doc(
            "s1",
            "session.file_download",
            f"{DAY2}T00:00:00.700Z",
            **bot,
            file={"path": "/root/.ssh/authorized_keys"},
        ),
        doc(
            "s1",
            "direct-tcpip.request",
            f"{DAY2}T00:00:00.800Z",
            **bot,
            destination={"address": "192.0.2.9", "port": 80},
        ),
        doc("s1", "session.closed", f"{DAY2}T00:00:01.000Z", **bot),
        # Same IP with nothing distinctive: grouped by its IP's other session.
        doc("s2", "session.connect", f"{DAY2}T01:00:00.000Z", **bot),
        doc("s3", "session.connect", f"{DAY2}T01:00:00.000Z", ip="93.188.83.96", cc="UZ"),
        doc("s4", "session.connect", f"{DAY2}T01:00:00.000Z", ip="203.0.113.4", asn=51396),
        doc("s5", "session.connect", f"{DAY2}T01:00:00.000Z", ip="203.0.113.5", asn=47890),
        doc(
            "s6",
            "session.file_upload",
            f"{DAY2}T01:00:00.000Z",
            **kit,
            file={"name": "redtail.arm7", "hash": {"sha256": "ab" * 32}},
        ),
        doc("s7", "session.connect", f"{DAY2}T01:00:00.000Z", ip="203.0.113.7"),
        # No recovered IP: the marker still identifies s8; s9 stays unknown.
        doc(
            "s8",
            "login.failed",
            f"{DAY2}T01:00:00.000Z",
            user={"name": "345gs5662d34"},
            cowrie={"password": "<filtered:len=12>"},
        ),
        doc("s9", "session.connect", f"{DAY2}T01:00:00.000Z"),
    ]


def alert(rule: str, **extra: Any) -> dict[str, Any]:
    return {
        "rule_id": rule,
        "rule": f"[Sigma] {rule}",
        "severity": "high",
        "attack": ["T1110"],
        "event_time": None,
        "timebucket": f"{DAY2}T00:00:00Z",
        **extra,
    }


ALERTS = [
    alert(
        "r1",
        **{"cowrie.session": "s1", "source.ip": "203.0.113.1", "event_time": f"{DAY1}T01:00:00Z"},
    ),
    alert("r2", **{"source.ip": "203.0.113.4"}),
    alert("r2", **{"source.ip": "203.0.113.5"}),
    alert("r2"),
]


def built() -> dict[str, Any]:
    return build(dataset(), ALERTS, 12, {"implant": "s1", "miner": "s6", "gone": "nope"})


def test_every_session_lands_in_exactly_one_group() -> None:
    data = built()
    groups = {g["id"]: g["sessions"] for g in data["groups"]}
    assert groups == {
        "implant": 3,
        "validator": 1,
        "pfcloud": 1,
        "unmanaged": 1,
        "redtail": 1,
        "other": 1,
        "unattributed": 1,
    }
    assert sum(groups.values()) == data["totals"]["sessions"]


def test_events_are_counted_on_the_day_they_happened() -> None:
    data = built()
    assert [(d["date"], d["total"]) for d in data["days"]] == [(DAY1, 5), (DAY2, 13)]
    assert sum(g["events"] for g in data["groups"]) == data["totals"]["events"] == 18


def test_totals_and_countries() -> None:
    data = built()
    assert data["totals"]["logins"] == 3
    assert data["totals"]["commands"] == 1  # the empty command line is not counted
    assert data["totals"]["ingressIps"] == 12
    assert data["totals"]["attributedSessions"] == 7
    uz = next(c for c in data["countries"] if c["code"] == "UZ")
    assert uz == {
        "code": "UZ",
        "name": "Name UZ",
        "sessions": 1,
        "ips": 1,
        "groups": {"validator": 1},
    }


def test_hours_place_each_session_start() -> None:
    hours = built()["hours"]
    assert all(len(h) == 48 for h in hours.values())
    assert (hours["implant"][23], hours["implant"][25]) == (1, 2)
    assert sum(sum(h) for h in hours.values()) == 9


def test_only_dictionary_passwords_are_listed() -> None:
    pw = built()["passwords"]
    assert pw == {"attempts": 3, "redacted": 2, "top": [{"value": "123456", "count": 1}]}


def test_alerts_are_tied_to_groups_by_session_then_ip() -> None:
    alerts = built()["alerts"]
    assert alerts["total"] == 4
    assert alerts["groups"] == {"implant": 1, "pfcloud": 1, "unmanaged": 1, "unattributed": 1}
    r2, r1 = alerts["rules"]
    assert (r2["name"], r2["alerts"], r2["ips"], r2["days"]) == ("r2", 3, 2, {DAY2: 3})
    assert r1["days"] == {DAY1: 1}


def test_replay_keeps_real_timing_and_drops_protocol_noise() -> None:
    implant, miner = built()["replays"]
    assert [(s["ms"], s["kind"]) for s in implant["steps"]] == [
        (0, "connect"),
        (100, "client"),
        (200, "failed"),
        (300, "accepted"),
        (1500, "command"),
        (1700, "write"),
        (1800, "proxy"),
        (2000, "closed"),
    ]
    assert miner["steps"][0]["text"] == "redtail.arm7  sha256 abababababab…"


def test_commands_hide_passwords_and_shorten_keys() -> None:
    shown = public_command('echo "root:Sup3rSecret"|chpasswd|bash')
    assert shown == 'echo "root:<redacted>"|chpasswd|bash'
    assert public_command(IMPLANT_CMD).startswith('echo "ssh-rsa AAAAB3NzaC1y… mdrfckr"')
    assert "yc2EAAAABJQ" not in json.dumps(built(), ensure_ascii=False)


def test_timeline_counts_each_session_once_by_hour_country_and_group() -> None:
    t = built()["timeline"]
    assert t["countries"] == ["NL", "UZ"]
    assert sum(row[3] for row in t["rows"]) == 9
    group = t["groups"].index
    assert [23, 0, group("implant"), 1] in t["rows"]
    assert [25, 1, group("validator"), 1] in t["rows"]
    assert [25, -1, group("unattributed"), 1] in t["rows"]
