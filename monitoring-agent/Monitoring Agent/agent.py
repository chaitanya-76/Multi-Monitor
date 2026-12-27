import argparse
import json
import os
import platform
import socket
import sys
import time
from pathlib import Path

import psutil
import requests

DEFAULT_SERVER = os.environ.get('MONITOR_SERVER', 'http://localhost:8000')
DEFAULT_CONFIG_PATH = Path.home() / '.multi_monitor' / 'agent.json'


def parse_args():
    parser = argparse.ArgumentParser(description='Monitoring Agent')
    parser.add_argument('--server', default=None, help='Backend server URL (default: saved value or http://localhost:8000)')
    parser.add_argument('--config', default=str(DEFAULT_CONFIG_PATH), help='Path to the saved agent config file')
    parser.add_argument('--reset', action='store_true', help='Forget the saved pairing and ask for a new one-time code')
    parser.add_argument('--interval', type=int, default=30, help='Telemetry interval in seconds')
    parser.add_argument('--heartbeat-interval', type=int, default=5, help='Heartbeat interval in seconds')
    return parser.parse_args()


def disk_root():
    # Windows uses drive roots (e.g. C:\), POSIX uses /
    drive, _ = os.path.splitdrive(os.path.abspath(os.sep))
    return drive + os.sep


def collect_telementry():
    return {
        'cpu_percent': psutil.cpu_percent(interval=1),
        'memory_percent': psutil.virtual_memory().percent,
        'disk_percent': psutil.disk_usage(disk_root()).percent,
    }


def load_config(path):
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):
        return {}


def save_config(path, config):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(config, f, indent=2)
    if os.name != 'nt':
        try:
            os.chmod(path, 0o600)
        except OSError:
            pass


def enroll(server, code):
    payload = {
        'code': code,
        'name': socket.gethostname(),
        'os_type': platform.system().lower() or 'unknown',
    }
    response = requests.post(f'{server}/api/agent/enroll/', json=payload, timeout=10)
    if response.status_code == 201:
        return response.json()
    try:
        detail = response.json().get('detail')
    except ValueError:
        detail = None
    raise ValueError(detail or f'Enrollment failed (HTTP {response.status_code})')


def ensure_config(args):
    config = {} if args.reset else load_config(args.config)
    server = (args.server or config.get('server') or DEFAULT_SERVER).rstrip('/')

    if config.get('token') and not args.reset:
        if config.get('server') != server:
            config['server'] = server
            save_config(args.config, config)
        return {**config, 'server': server}

    print(f'Server: {server}')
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
        except requests.exceptions.RequestException as exc:
            print(f'Could not reach server: {exc}')
            continue

        config = {
            'server': server,
            'token': data['token'],
            'device_id': data['device']['id'],
            'device_name': data['device']['name'],
        }
        save_config(args.config, config)
        print(f'Paired as "{config["device_name"]}" (device #{config["device_id"]}). Saved to {args.config}')
        return config


def check_auth(response):
    if response.status_code in (401, 403):
        print(
            '[auth] This machine is not paired with the server (the device may have been deleted).\n'
            '       Open the dashboard, click "Add device" to get a one-time code, then run the agent with --reset.'
        )
        raise SystemExit(1)


def send_telementry(server, token, data):
    try:
        response = requests.post(
            f'{server}/api/telementry/',
            headers={'Authorization': f'Token {token}'},
            json=data,
            timeout=10
        )
        check_auth(response)
        response.raise_for_status()
        print(f"[telemetry] sent: {data}")
    except requests.exceptions.RequestException as e:
        print(f"[telemetry] failed: {e}")


def send_heartbeat(server, token):
    try:
        response = requests.post(
            f'{server}/api/heartbeat/',
            headers={'Authorization': f'Token {token}'},
            timeout=10
        )
        check_auth(response)
        response.raise_for_status()
        print("[heartbeat] sent")
    except requests.exceptions.RequestException as e:
        print(f"[heartbeat] failed: {e}")


def main():
    args = parse_args()
    config = ensure_config(args)
    server = config['server']
    token = config['token']

    last_telementry = 0
    last_heartbeat = 0

    print(f'Agent started. Device "{config.get("device_name", "unknown")}" -> {server}')

    try:
        while True:
            now = time.time()

            if now - last_heartbeat >= args.heartbeat_interval:
                send_heartbeat(server, token)
                last_heartbeat = now

            if now - last_telementry >= args.interval:
                data = collect_telementry()
                send_telementry(server, token, data)
                last_telementry = now

            time.sleep(1)
    except KeyboardInterrupt:
        print('\nAgent stopped.')


if __name__ == '__main__':
    main()
