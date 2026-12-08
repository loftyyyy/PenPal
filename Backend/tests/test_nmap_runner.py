from __future__ import annotations

import pytest
from app.db.enums import NmapProfile
from app.services.nmap_runner import (
    NMAP_PROFILE_ARGS,
    NMAP_PROFILE_PORT_ARGS,
    NmapRunError,
    build_nmap_argv,
)


def test_quick_profile_with_explicit_ports_drops_fast_scan_flag() -> None:
    argv = build_nmap_argv(NmapProfile.QUICK, "127.0.0.1", [80, 443])
    assert argv[0] == "nmap"
    assert argv[1:3] == ["-sT", "-T3"]
    assert "-F" not in argv
    assert argv[argv.index("-p") + 1] == "80,443"
    assert argv[-1] == "127.0.0.1"
    assert "--host-timeout" in argv
    assert argv[argv.index("-oX") + 1] == "-"


def test_profile_argument_sets_are_fixed() -> None:
    assert NMAP_PROFILE_ARGS[NmapProfile.STANDARD] == ["-sT", "-T3", "-sV"]
    assert NMAP_PROFILE_ARGS[NmapProfile.FULL_TCP] == ["-sT", "-T3", "-sV"]
    assert NMAP_PROFILE_PORT_ARGS[NmapProfile.QUICK] == ["-F"]
    assert NMAP_PROFILE_PORT_ARGS[NmapProfile.STANDARD] == ["--top-ports", "1000"]
    assert NMAP_PROFILE_PORT_ARGS[NmapProfile.FULL_TCP] == ["-p-"]


def test_profile_port_selector_used_only_when_ports_empty() -> None:
    quick = build_nmap_argv(NmapProfile.QUICK, "127.0.0.1", [])
    assert "-F" in quick
    assert "-p" not in quick

    standard = build_nmap_argv(NmapProfile.STANDARD, "127.0.0.1", [])
    assert standard[standard.index("--top-ports") + 1] == "1000"
    assert "-p" not in standard

    full = build_nmap_argv(NmapProfile.FULL_TCP, "127.0.0.1", [])
    assert "-p-" in full

    explicit = build_nmap_argv(NmapProfile.FULL_TCP, "127.0.0.1", [443])
    assert "-p-" not in explicit
    assert explicit[explicit.index("-p") + 1] == "443"


@pytest.mark.parametrize("host", ["", "127.0.0.1 -sV", "host\nname"])
def test_rejects_unsafe_hosts(host: str) -> None:
    with pytest.raises(NmapRunError):
        build_nmap_argv(NmapProfile.QUICK, host, [])


@pytest.mark.parametrize("port", [0, 65536, -1])
def test_rejects_invalid_ports(port: int) -> None:
    with pytest.raises(NmapRunError):
        build_nmap_argv(NmapProfile.QUICK, "127.0.0.1", [port])
