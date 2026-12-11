"""Сводка анонимных наблюдений по первой сессии из observations.csv."""
import csv
from collections import Counter
from pathlib import Path
from statistics import median

finished_times = []
unassisted = 0
participants = set()
difficulties = Counter()
with Path(__file__).with_name("observations.csv").open(encoding="utf-8-sig", newline="") as stream:
    for row in csv.DictReader(stream):
        key = row["participant"].strip()
        if not key or key in participants:
            raise ValueError("Каждому участнику нужен отдельный анонимный код")
        participants.add(key)
        finished = row["finished"]
        seconds, hints = int(row["seconds"]), int(row["hints"])
        if finished not in ("0", "1") or seconds <= 0 or hints < 0:
            raise ValueError(f"{key}: проверьте finished, seconds и hints")
        if finished == "1":
            finished_times.append(seconds)
            unassisted += hints == 0
        if row["observation"].strip():
            difficulties[row["step"].strip() or "Этап не указан"] += 1
if participants:
    print(f"Завершили: {len(finished_times)} из {len(participants)}")
    print(f"Завершили без подсказок: {unassisted} из {len(participants)} ({unassisted/len(participants):.0%})")
    print(f"Завершили быстрее 5 минут: {sum(t < 300 for t in finished_times)} из {len(participants)}")
    if finished_times:
        print(f"Медиана времени завершивших: {median(finished_times):g} с")
    for step, count in difficulties.most_common():
        print(f"{step}: затруднения у {count} участников")
else:
    print("Наблюдения ещё не внесены. Для анализа нужны обезличенные записи сессий.")
