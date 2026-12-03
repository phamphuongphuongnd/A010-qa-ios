"""Print the zoneinfo name (Etc/GMT±N) whose local time is closest to the target local time right now.

A010's sample data is fixed on Wed Dec 2, 2026 10:00 AM (product.md §8): Needs closing, Overdue days and the
set-aside window only read as expected on that day. Usage: pick_tz.py 2026-12-02T10:30
"""
import sys
from datetime import datetime, timezone

target = datetime.strptime(sys.argv[1], '%Y-%m-%dT%H:%M').replace(tzinfo=timezone.utc)
now = datetime.now(timezone.utc)
hours = round((target - now).total_seconds() / 3600)
hours = max(-12, min(14, hours))
local = now.timestamp() + hours * 3600
day = datetime.fromtimestamp(local, timezone.utc).strftime('%Y-%m-%d')
if day != sys.argv[1][:10]:
    print(f'warning: no zone puts local time on {sys.argv[1][:10]} (best {day})', file=sys.stderr)
# Etc/GMT signs are inverted: Etc/GMT-3 is UTC+3.
print('Etc/GMT' if hours == 0 else f'Etc/GMT{-hours:+d}')
