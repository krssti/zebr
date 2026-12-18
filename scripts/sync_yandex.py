#!/usr/bin/env python3
"""Download the public Yandex Disk workbook and publish the website data."""
# Manual refresh trigger: keep this workflow eligible for push-based reruns.
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
DATA_FILE = ROOT / "data.js"
STATUS_FILE = ROOT / "sync-status.json"
PUBLIC_URL = "https://disk.yandex.ru/d/ptTBhsfZMhVHBg"
FILE_PATH = "/Zebryata_site.xlsx"
API_URL = "https://cloud-api.yandex.net/v1/disk/public/resources/download"
META_URL = "https://cloud-api.yandex.net/v1/disk/public/resources"


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def norm(value):
    return re.sub(r"\s+", " ", str(value or "").strip().lower().replace("ё", "е"))


def number(value):
    if value is None or value == "":
        return 0
    if isinstance(value, (int, float)):
        return value
    raw = str(value).replace("\u00a0", "").replace(" ", "")
    raw = re.sub(r"[^\d,.\-]", "", raw)
    if not raw:
        return 0
    if "," in raw and "." not in raw:
        # In Russian workbooks, comma may be a decimal separator; a three-digit
        # suffix is treated as a thousands separator (e.g. 11,000 -> 11000).
        tail = raw.rsplit(",", 1)[1]
        raw = raw.replace(",", "") if len(tail) == 3 else raw.replace(",", ".")
    elif "," in raw and "." in raw:
        raw = raw.replace(",", "")
    result = float(raw)
    return int(result) if result.is_integer() else result


def sheet_required(wb, name):
    if name not in wb.sheetnames:
        raise ValueError(f"В книге отсутствует лист «{name}». Найдены: {', '.join(wb.sheetnames)}")
    return wb[name]


def get_source_metadata():
    response = requests.get(
        META_URL,
        params={"public_key": PUBLIC_URL, "path": FILE_PATH},
        timeout=30,
    )
    response.raise_for_status()
    payload = response.json()
    modified = payload.get("modified")
    if not modified:
        raise ValueError("Яндекс Диск не вернул дату изменения исходного файла (modified).")
    return {
        "sourceModifiedAt": modified,
        "sourceFileName": payload.get("name", "Zebryata_site.xlsx"),
        "sourceFileSize": payload.get("size"),
    }


def download_workbook():
    response = requests.get(
        API_URL,
        params={"public_key": PUBLIC_URL, "path": FILE_PATH},
        timeout=30,
    )
    response.raise_for_status()
    payload = response.json()
    href = payload.get("href")
    if not href:
        raise ValueError("Яндекс Диск не вернул ссылку на скачивание файла.")
    file_response = requests.get(href, timeout=90)
    file_response.raise_for_status()
    if not file_response.content.startswith(b"PK"):
        raise ValueError("По ссылке получен не XLSX-файл. Проверьте файл и публичную ссылку на Яндекс Диске.")
    return file_response.content


def parse_finances(ws):
    found = {}
    aliases = {
        "collected": {"collected", "собрано", "собрано всего", "всего собрано"},
        "spent": {"spent", "потрачено", "расходы", "всего потрачено"},
        "fee": {"fee", "общий сбор", "сбор", "взнос", "взносы"},
    }
    for row in ws.iter_rows(min_row=1, max_col=2, values_only=True):
        key = norm(row[0] if row else None)
        value = row[1] if len(row) > 1 else None
        for target, names in aliases.items():
            if key in names and value is not None:
                found[target] = number(value)
    missing = [key for key in ("collected", "spent") if key not in found]
    if missing:
        raise ValueError("На листе «Финансы» не найдены показатели: " + ", ".join(missing))
    found.setdefault("fee", 0)
    return found


def parse_two_column(ws, skip_words=()):
    rows = []
    for row in ws.iter_rows(min_row=1, max_col=2, values_only=True):
        if len(row) < 2:
            continue
        name, amount = row[0], row[1]
        key = str(name).strip() if name is not None else ""
        if not key or norm(key) in skip_words:
            continue
        if amount is None or str(amount).strip() == "":
            continue
        rows.append([key, number(amount)])
    return rows


def parse_statuses(ws):
    all_rows = list(ws.iter_rows(values_only=True))
    header_index = None
    headers = []
    for i, row in enumerate(all_rows[:12]):
        values = [norm(v) for v in row]
        if any(v in {"фамилия", "фамилия ребенка", "ребенок", "фио", "surname"} for v in values):
            header_index, headers = i, values
            break

    if header_index is None:
        # Legacy layout: column A = surname, column B = remaining debt.
        output = {}
        for row in all_rows:
            if len(row) < 2 or row[0] is None:
                continue
            surname = norm(row[0])
            if surname in {"фамилия", "фамилия ребенка", "фио", "surname"}:
                continue
            if row[1] is not None and surname:
                output[surname] = max(0, number(row[1]))
        if not output:
            raise ValueError("На листе «Статусы» не найдены фамилии и суммы.")
        return output

    surname_col = next(i for i, h in enumerate(headers) if h in {"фамилия", "фамилия ребенка", "ребенок", "фио", "surname"})
    due_col = next((i for i, h in enumerate(headers) if h in {"должен", "должно", "начислено", "к оплате", "сумма взноса"}), None)
    paid_col = next((i for i, h in enumerate(headers) if h in {"сдано", "оплачено", "внесено", "уплачено", "оплата"}), None)
    debt_col = next((i for i, h in enumerate(headers) if h in {"долг", "остаток", "остаток долга", "задолженность", "статус", "осталось внести", "осталось внести, ₽", "осталось внести ₽", "остаток к оплате"}), None)

    output = {}
    for row in all_rows[header_index + 1:]:
        if surname_col >= len(row) or row[surname_col] is None:
            continue
        surname = norm(row[surname_col])
        if not surname:
            continue
        if due_col is not None and paid_col is not None:
            due = number(row[due_col] if due_col < len(row) else 0)
            paid = number(row[paid_col] if paid_col < len(row) else 0)
            debt = max(0, due - paid)
        elif debt_col is not None:
            debt = max(0, number(row[debt_col] if debt_col < len(row) else 0))
        else:
            preview = [str(v) if v is not None else "" for v in all_rows[header_index][:15]]
            raise ValueError("На листе «Статусы» не распознаны столбцы оплаты. Заголовки строки: " + repr(preview) + ".")
        output[surname] = debt
    if not output:
        raise ValueError("На листе «Статусы» нет строк с фамилиями.")
    return output


def parse_rows(ws, width):
    result = []
    for row in ws.iter_rows(min_row=1, max_col=width, values_only=True):
        values = list(row)
        if not values or values[0] is None or str(values[0]).strip() == "":
            continue
        first = norm(values[0])
        if first in {"дата", "название", "название праздника", "месяц", "категория", "наименование"}:
            continue
        result.append([("" if v is None else v) for v in values])
    return result


def json_safe(value):
    if hasattr(value, "isoformat"):
        return value.strftime("%d.%m.%Y")
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def main():
    source_meta = get_source_metadata()
    content = download_workbook()
    tmp = ROOT / "Zebryata_site.xlsx"
    tmp.write_bytes(content)
    try:
        wb = load_workbook(tmp, data_only=True, read_only=True)
        finances = parse_finances(sheet_required(wb, "Финансы"))
        categories = parse_two_column(sheet_required(wb, "Категории"), {"категория", "название"})
        statuses = parse_statuses(sheet_required(wb, "Статусы"))
        holidays = parse_rows(sheet_required(wb, "Праздники"), 4)
        months = parse_two_column(sheet_required(wb, "Именинники"), {"месяц", "имя месяца"})
        wb.close()
    finally:
        if tmp.exists():
            tmp.unlink()

    if not categories:
        raise ValueError("Лист «Категории» пуст или не содержит сумм.")
    if not months:
        raise ValueError("Лист «Именинники» пуст.")

    updated = now_iso()
    data = {
        **finances,
        "cats": categories,
        "status": statuses,
        "holidays": [[json_safe(v) for v in row] for row in holidays],
        "months": months,
        "updatedAt": updated,
        **source_meta,
    }
    DATA_FILE.write_text(
        "window.BUDGET_DATA = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    STATUS_FILE.write_text(
        json.dumps({"status": "ok", "updatedAt": updated, "source": "Yandex Disk", "file": "Zebryata_site.xlsx", **source_meta}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"OK: обновлены финансы, {len(categories)} категорий, {len(statuses)} фамилий, {len(holidays)} праздников, {len(months)} месяцев.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        previous = {}
        if STATUS_FILE.exists():
            try:
                previous = json.loads(STATUS_FILE.read_text(encoding="utf-8"))
            except Exception:
                pass
        status = {
            "status": "error",
            "updatedAt": previous.get("updatedAt"),
            "lastAttemptAt": now_iso(),
            "lastError": str(exc),
            "source": "Yandex Disk",
        }
        STATUS_FILE.write_text(json.dumps(status, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"SYNC ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
