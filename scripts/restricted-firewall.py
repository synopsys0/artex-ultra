#!/usr/bin/env python3
"""Set a fail-closed egress policy before the ARTEX container starts."""

import ipaddress
import os
import pathlib
import re
import subprocess
import sys
import time


def command(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL)


def networks(raw, required=True):
    values = [v for v in re.split(r"[\s,]+", raw.strip()) if v]
    if not values and not required:
        return []
    if not values or len(values) > 128:
        raise ValueError("ARTEX_TARGET_CIDRS requires 1 to 128 target ranges")
    result = []
    for value in values:
        network = ipaddress.ip_network(value, strict=False)
        if network.prefixlen == 0 or network.is_loopback or network.is_multicast or network.is_link_local:
            raise ValueError(f"unsafe target range {network}")
        if network.version == 4 and network.overlaps(ipaddress.ip_network("127.0.0.0/8")):
            raise ValueError(f"target range overlaps loopback {network}")
        if network.version == 4 and network.overlaps(ipaddress.ip_network("169.254.0.0/16")):
            raise ValueError(f"target range overlaps link-local addresses {network}")
        result.append(network)
    return list(dict.fromkeys(result))


def docker_host_address():
    for line in pathlib.Path("/etc/hosts").read_text().splitlines():
        parts = line.split("#", 1)[0].split()
        if len(parts) > 1 and "host.docker.internal" in parts[1:]:
            address = ipaddress.ip_address(parts[0])
            if not address.is_private:
                raise ValueError("Docker host bridge must be a private address")
            return address
    raise ValueError("host.docker.internal must be provided through Docker extra_hosts")


def add_destination(address, port=None):
    executable = "iptables" if address.version == 4 else "ip6tables"
    args = [executable, "-A", "OUTPUT", "-d", str(address)]
    if port is not None:
        args += ["-p", "tcp", "--dport", str(port)]
    command(*(args + ["-j", "ACCEPT"]))


def configure():
    allowed = networks(os.environ.get("ARTEX_TARGET_CIDRS", ""))
    services = networks(os.environ.get("ARTEX_SERVICE_CIDRS", ""), required=False)
    database = ipaddress.ip_address(os.environ.get("ARTEX_DB_IP", ""))
    if not database.is_private:
        raise ValueError("the database must have a private address")
    model = docker_host_address()
    model_port = int(os.environ.get("ARTEX_MODEL_PORT", "11434"))
    if not 1 <= model_port <= 65535:
        raise ValueError("invalid local model port")
    resolver_raw = os.environ.get("ARTEX_TARGET_DNS_IP", "").strip()
    resolver = ipaddress.ip_address(resolver_raw) if resolver_raw else None
    if resolver is not None and (not resolver.is_private or resolver.is_loopback or resolver.is_link_local):
        raise ValueError("target DNS resolver must be a private address")

    command("iptables", "-P", "OUTPUT", "DROP")
    command("iptables", "-F", "OUTPUT")
    command("iptables", "-A", "OUTPUT", "-m", "conntrack", "--ctstate", "ESTABLISHED,RELATED", "-j", "ACCEPT")
    add_destination(ipaddress.ip_address("127.0.0.1"))
    add_destination(database, 5432)
    if model.version == 4:
        add_destination(model, model_port)
    for target in [*allowed, *services]:
        if target.version == 4:
            add_destination(target)
    if resolver is not None:
        for destination in [ipaddress.ip_address("127.0.0.11"), resolver]:
            if destination.version != 4:
                continue
            executable = "iptables"
            for protocol in ["udp", "tcp"]:
                command(executable, "-A", "OUTPUT", "-d", str(destination), "-p", protocol, "--dport", "53", "-j", "ACCEPT")

    ipv6_available = subprocess.run(["ip6tables", "-S", "OUTPUT"], capture_output=True).returncode == 0
    if ipv6_available:
        command("ip6tables", "-P", "OUTPUT", "DROP")
        command("ip6tables", "-F", "OUTPUT")
        command("ip6tables", "-A", "OUTPUT", "-m", "conntrack", "--ctstate", "ESTABLISHED,RELATED", "-j", "ACCEPT")
        add_destination(ipaddress.ip_address("::1"))
        if model.version == 6:
            add_destination(model, model_port)
        for target in [*allowed, *services]:
            if target.version == 6:
                add_destination(target)
        if resolver is not None and resolver.version == 6:
            for protocol in ["udp", "tcp"]:
                command("ip6tables", "-A", "OUTPUT", "-d", str(resolver), "-p", protocol, "--dport", "53", "-j", "ACCEPT")
    elif pathlib.Path("/proc/net/if_inet6").exists():
        if any(target.version == 6 for target in [*allowed, *services]):
            raise RuntimeError("IPv6 target ranges require ip6tables support")
        interfaces = pathlib.Path("/proc/net/if_inet6").read_text().splitlines()
        if any(line.split()[-1] != "lo" for line in interfaces):
            raise RuntimeError("IPv6 is available but ip6tables cannot enforce a policy")


def healthy():
    status = subprocess.run(["iptables", "-S", "OUTPUT"], capture_output=True, text=True)
    if status.returncode != 0 or "-P OUTPUT DROP" not in status.stdout:
        return False
    ipv6 = subprocess.run(["ip6tables", "-S", "OUTPUT"], capture_output=True, text=True)
    if ipv6.returncode == 0 and "-P OUTPUT DROP" not in ipv6.stdout:
        return False
    return True


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:
        sys.exit(0 if healthy() else 1)
    try:
        configure()
        if not healthy():
            raise RuntimeError("egress policy did not become active")
    except (ValueError, RuntimeError, subprocess.CalledProcessError) as error:
        print(f"Restricted network setup failed: {error}", file=sys.stderr)
        sys.exit(1)
    print("Restricted egress policy is active", flush=True)
    while True:
        time.sleep(3600)
