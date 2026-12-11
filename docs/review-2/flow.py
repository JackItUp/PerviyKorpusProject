"""Проверка реестра ревью № 2. Запуск: python docs/review-2/flow.py"""
import csv
from datetime import date
from math import ceil
from pathlib import Path
from statistics import median

durations = []
seen = set()
with Path(__file__).with_name("transitions.csv").open(encoding="utf-8", newline="") as stream:
    for row in csv.DictReader(stream):
        key = row["id"]
        dates = [date.fromisoformat(row[k]) for k in ("request", "started", "qa", "ready", "accepted")]
        if key in seen or dates != sorted(dates):
            raise ValueError(f"{key}: повтор ID или нарушен порядок дат")
        seen.add(key)
        request, start, _, ready, accepted = dates
        lt = (ready - start).days + 1
        clt = (accepted - request).days + 1
        wait = (accepted - ready).days
        durations.append((lt, clt, wait))
        print(f"{key}: LT {lt}, CLT {clt}, ожидание PO {wait} дн.")
if not durations:
    raise ValueError("Реестр пуст")
lt_values, clt_values, waits = zip(*durations)
rank = ceil(0.85 * len(durations)) - 1
print(f"P85 LT / CLT: {sorted(lt_values)[rank]} / {sorted(clt_values)[rank]} дн.")
print(f"Медиана ожидания PO: {median(waits):g} дн.")
