#!/usr/bin/env python3
"""Cross-platform monitoring agent (Windows, Linux, macOS).

Single-file, standard-library only: no pip installs are required.
Requires Python 3.8+ on any CPU architecture.

Usage:
    python agent.py --server http://192.168.1.50
    python agent.py --server http://192.168.1.50 --code ABC123
"""

import argparse
import ctypes
import json
import os
import platform
import shutil
import socket
import subprocess
import time
from pathlib import Path
from urllib import error, request

DEFAULT_SERVER = os.environ.get('MONITOR_SERVER', 'http://localhost:8000')
DEFAULT_CONFIG_PATH = Path.home() / '.multi_monitor' / 'agent.json'
USER_AGENT = 'Multi-Monitor-Agent/2.0'


def parse_args():
    parser = argparse.ArgumentParser(
        description='Multi-Monitor Agent (works on Windows, Linux and macOS with Python 3.8+)'
    )
    parser.add_argument(
        '--server',
        default=None,
        help='Backend server URL (default: saved value or http://localhost:8000)',
    )
    parser.add_argument(
        '--config',
        default=str(DEFAULT_CONFIG_PATH),
        help='Path to the saved agent config file',
    )
    parser.add_argument(
        '--reset',
        action='store_true',
        help='Forget the saved pairing and ask for a new one-time code',
    )
    parser.add_argument(
        '--code',
        default=None,
        help='One-time enrollment code (skips the interactive prompt)',
    )
    parser.add_argument(
        '--interval',
        type=int,
        default=30,
        help='Telemetry interval in seconds',
    )
    parser.add_argument(
        '--heartbeat-interval',
        type=int,
        default=5,
        help='Heartbeat interval in seconds',
    )
    return parser.parse_args()


def normalize_server(value):
    server = str(value or '').strip()
    if server and not server.startswith(('http://', 'https://')):
        server = 'http://' + server
    return server.rstrip('/')


def clamp(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, min(100.0, number))


# ---------------------------------------------------------------------------
# Cross-platform metrics (standard library only)
# ---------------------------------------------------------------------------

def disk_root():
    # Windows uses drive roots (e.g. C:\), POSIX uses /
    drive, _ = os.path.splitdrive(os.path.abspath(os.sep))
    if drive:
        return drive + os.sep
    return os.sep


def _windows_cpu_times():
    class FILETIME(ctypes.Structure):
        _fields_ = [
            ('dwLowDateTime', ctypes.c_uint32),
            ('dwHighDateTime', ctypes.c_uint32),
        ]

    idle = FILETIME()
    kernel = FILETIME()
    user = FILETIME()
    ok = ctypes.windll.kernel32.GetSystemTimes(
        ctypes.byref(idle), ctypes.byref(kernel), ctypes.byref(user)
    )
    if not ok:
        return None

    def to_int(ft):
        return (ft.dwHighDateTime << 32) | ft.dwLowDateTime

    idle_time = to_int(idle)
    total_time = to_int(kernel) + to_int(user)
    return idle_time, total_time


def _linux_cpu_times():
    try:
        with open('/proc/stat', 'r', encoding='utf-8') as source:
            parts = source.readline().split()
        if not parts or parts[0] != 'cpu':
            return None
        values = [int(part) for part in parts[1:]]
        if len(values) < 4:
            return None
        idle = values[3] + (values[4] if len(values) > 4 else 0)
        return idle, sum(values)
    except (OSError, ValueError):
        return None


def _cpu_times():
    system = platform.system().lower()
    if system == 'windows':
        return _windows_cpu_times()
    if system == 'linux':
        return _linux_cpu_times()
    return None


def _ps_cpu_percent():
    """Fallback for macOS/BSD: sum per-process CPU% from ps."""
    try:
        output = subprocess.check_output(
            ['ps', '-A', '-o', '%cpu='], text=True, timeout=5
        )
        total = 0.0
        for line in output.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                total += float(line)
            except ValueError:
                continue
        cores = os.cpu_count() or 1
        if total > 0:
            return clamp(total / cores)
    except Exception:
        pass
    try:
        load = os.getloadavg()[0]
        return clamp(load / (os.cpu_count() or 1) * 100)
    except Exception:
        return 0.0


class CpuSampler:
    def __init__(self):
        self._has_times = _cpu_times() is not None

    def percent(self, interval=1.0):
        if self._has_times:
            first = _cpu_times()
            if first is not None:
                time.sleep(interval)
                second = _cpu_times()
                if second is not None:
                    idle_delta = second[0] - first[0]
                    total_delta = second[1] - first[1]
                    if total_delta > 0:
                        return round(clamp(100.0 * (1.0 - idle_delta / total_delta)), 1)
                    return 0.0
            self._has_times = False
        return round(_ps_cpu_percent(), 1)


def _windows_memory_percent():
    class MEMORYSTATUSEX(ctypes.Structure):
        _fields_ = [
            ('dwLength', ctypes.c_ulong),
            ('dwMemoryLoad', ctypes.c_ulong),
            ('ullTotalPhys', ctypes.c_ulonglong),
            ('ullAvailPhys', ctypes.c_ulonglong),
            ('ullTotalPageFile', ctypes.c_ulonglong),
            ('ullAvailPageFile', ctypes.c_ulonglong),
            ('ullTotalVirtual', ctypes.c_ulonglong),
            ('ullAvailVirtual', ctypes.c_ulonglong),
            ('ullAvailExtendedVirtual', ctypes.c_ulonglong),
        ]

    status = MEMORYSTATUSEX()
    status.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
    ok = ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status))
    if not ok:
        return 0.0
    return round(clamp(status.dwMemoryLoad), 1)


def _linux_memory_percent():
    info = {}
    with open('/proc/meminfo', 'r', encoding='utf-8') as source:
        for line in source:
            key, _, rest = line.partition(':')
            parts = rest.strip().split()
            if not parts:
                continue
            try:
                value = float(parts[0])
            except ValueError:
                continue
            if len(parts) > 1 and parts[1].lower() == 'kb':
                value *= 1024
            info[key.strip()] = value

    total = info.get('MemTotal', 0.0)
    if total <= 0:
        return 0.0
    available = info.get('MemAvailable')
    if available is None:
        available = (
            info.get('MemFree', 0.0)
            + info.get('Buffers', 0.0)
            + info.get('Cached', 0.0)
        )
    return round(clamp((total - available) / total * 100.0), 1)


def _macos_memory_percent():
    total = int(
        subprocess.check_output(
            ['sysctl', '-n', 'hw.memsize'], text=True, timeout=5
        ).strip()
    )
    page_size = int(
        subprocess.check_output(
            ['sysctl', '-n', 'hw.pagesize'], text=True, timeout=5
        ).strip()
        or '4096'
    )
    output = subprocess.check_output(['vm_stat'], text=True, timeout=5)
    counters = {}
    for line in output.splitlines():
        name, _, rest = line.partition(':')
        value = rest.strip().rstrip('.')
        if value.isdigit():
            counters[name.strip().lower()] = int(value)
    available_pages = (
        counters.get('pages free', 0)
        + counters.get('pages inactive', 0)
        + counters.get('pages speculative', 0)
    )
    available = available_pages * page_size
    if total <= 0:
        return 0.0
    return round(clamp((total - available) / total * 100.0), 1)


def memory_percent():
    system = platform.system().lower()
    try:
        if system == 'windows':
            return _windows_memory_percent()
        if system == 'linux':
            return _linux_memory_percent()
        if system == 'darwin':
            return _macos_memory_percent()
    except Exception:
        pass
    return 0.0


def disk_percent():
    try:
        usage = shutil.disk_usage(disk_root())
        if usage.total <= 0:
            return 0.0
        return round(clamp(usage.used / usage.total * 100.0), 1)
    except OSError:
        return 0.0


def collect_telementry(sampler=None):
    sampler = sampler or CpuSampler()
    return {
        'cpu_percent': sampler.percent(interval=1.0),
        'memory_percent': memory_percent(),
        'disk_percent': disk_percent(),
    }


# ---------------------------------------------------------------------------
# Config + API communication
# ---------------------------------------------------------------------------

def load_config(path):
    try:
        with open(path, 'r', encoding='utf-8') as source:
            data = json.load(source)
            return data if isinstance(data, dict) else {}
    except (FileNotFoundError, ValueError, OSError):
        return {}


def save_config(path, config):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8') as target:
        json.dump(config, target, indent=2)
    if os.name != 'nt':
        try:
            os.chmod(path, 0o600)
        except OSError:
            pass


def api_request(url, payload=None, token=None, timeout=10):
    """POST JSON to the server and return (status_code, parsed_body)."""
    headers = {
        'Accept': 'application/json',
        'User-Agent': USER_AGENT,
    }
    data = None
    if payload is not None:
        data = json.dumps(payload).encode('utf-8')
        headers['Content-Type'] = 'application/json'
    if token:
        headers['Authorization'] = f'Token {token}'

    req = request.Request(url, data=data, headers=headers, method='POST')
    try:
        with request.urlopen(req, timeout=timeout) as response:
            status_code = response.status
            raw = response.read().decode('utf-8', 'replace')
    except error.HTTPError as exc:
        status_code = exc.code
        raw = exc.read().decode('utf-8', 'replace')

    body = {}
    if raw:
        try:
            body = json.loads(raw)
        except ValueError:
            body = {}

    return status_code, body


def enroll(server, code):
    payload = {
        'code': code,
        'name': socket.gethostname(),
        'os_type': platform.system().lower() or 'unknown',
    }
    status_code, data = api_request(f'{server}/api/agent/enroll/', payload=payload)
    if status_code == 201 and isinstance(data, dict) and data.get('token'):
        return data
    detail = data.get('detail') if isinstance(data, dict) else None
    raise ValueError(detail or f'Enrollment failed (HTTP {status_code})')


def _save_pairing(config_path, server, data):
    device = data.get('device') if isinstance(data.get('device'), dict) else {}
    config = {
        'server': server,
        'token': data.get('token'),
        'device_id': device.get('id'),
        'device_name': device.get('name') or socket.gethostname(),
    }
    save_config(config_path, config)
    print(
        f'Paired as "{config["device_name"]}" (device #{config["device_id"]}). '
        f'Saved to {config_path}',
        flush=True,
    )
    return config


def ensure_config(args):
    config = {} if args.reset else load_config(args.config)
    configured = args.server or config.get('server') or DEFAULT_SERVER
    server = normalize_server(configured)

    if config.get('token') and not args.reset:
        if config.get('server') != server:
            config['server'] = server
            save_config(args.config, config)
        return {**config, 'server': server}

    print(f'Server: {server}', flush=True)

    if args.code:
        try:
            data = enroll(server, args.code.strip())
        except (ValueError, error.URLError, OSError) as exc:
            raise SystemExit(f'Pairing failed: {exc}')
        return _save_pairing(args.config, server, data)

    print('This machine is not paired yet. Open the dashboard, click "Add device",')
    print('and enter the one-time code below (valid for 10 minutes).')

    while True:
        try:
            code = input('One-time code: ').strip()
        except EOFError:
            raise SystemExit('No one-time code provided.')
        if not code:
            continue
        try:
            data = enroll(server, code)
        except ValueError as exc:
            print(f'Pairing failed: {exc}')
            continue
        except (error.URLError, OSError) as exc:
            print(f'Could not reach server at {server}: {exc}')
            continue
        return _save_pairing(args.config, server, data)


def check_auth(status_code):
    if status_code in (401, 403):
        print(
            '[auth] This machine is not paired with the server (the device may have been deleted).\n'
            '       Open the dashboard, click "Add device" to get a one-time code, then run the agent with --reset.',
            flush=True,
        )
        raise SystemExit(1)


def send_telementry(server, token, data):
    try:
        status_code, body = api_request(
            f'{server}/api/telementry/', payload=data, token=token
        )
    except (error.URLError, OSError) as exc:
        print(f'[telemetry] failed: {exc}', flush=True)
        return
    check_auth(status_code)
    if status_code >= 400:
        print(f'[telemetry] failed: HTTP {status_code} {body}', flush=True)
        return
    print(f'[telemetry] sent: {data}', flush=True)


def send_heartbeat(server, token):
    try:
        status_code, body = api_request(
            f'{server}/api/heartbeat/', payload={}, token=token
        )
    except (error.URLError, OSError) as exc:
        print(f'[heartbeat] failed: {exc}', flush=True)
        return
    check_auth(status_code)
    if status_code >= 400:
        print(f'[heartbeat] failed: HTTP {status_code} {body}', flush=True)
        return
    print('[heartbeat] sent', flush=True)


def main():
    args = parse_args()
    if args.interval <= 0 or args.heartbeat_interval <= 0:
        raise SystemExit('Intervals must be positive integers.')

    config = ensure_config(args)
    server = config['server']
    token = config['token']
    sampler = CpuSampler()

    print(
        f'Agent started on {platform.system()} ({platform.machine()}). '
        f'Device "{config.get("device_name", "unknown")}" -> {server}',
        flush=True,
    )

    last_telementry = 0.0
    last_heartbeat = 0.0

    try:
        while True:
            now = time.time()

            if now - last_heartbeat >= args.heartbeat_interval:
                send_heartbeat(server, token)
                last_heartbeat = now

            if now - last_telementry >= args.interval:
                data = collect_telementry(sampler)
                send_telementry(server, token, data)
                last_telementry = time.time()

            time.sleep(1)
    except KeyboardInterrupt:
        print('\nAgent stopped.')


if __name__ == '__main__':
    main()
