#!/usr/bin/env python3
"""Synchronizes US / USD equity quotes in a Finance Manager portfolio JSON via TradingView Global Scanner.

Updates all US / USD positions in `equities` and `equitiesConfig.officialQuotes`,
recomputes today's net worth snapshot (`meta.pre2027RefWorth` before 2027 or `wealthHistory` >= 2027),
and bumps `meta.updatedAt` so connected browsers automatically pull the fresh prices from Google Drive.

Usage:
  python3 scripts/sync_us_quotes.py --portfolio /path/to/finance_manager_data.json
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import urllib.request
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

EUROPEAN_SUFFIXES = (".PA", ".AS", ".BR", ".LS", ".MI", ".MC", ".DE", ".F", ".SW", ".L")
EUROPEAN_BARE_ALIASES = {"MC", "LVMH", "RMS", "HERMES", "PLX"}
US_TICKER_ALIASES = {"TSMC": "TSM"}
TV_SCANNER_URL = "https://scanner.tradingview.com/global/scan"
BENCHMARK_START_FLOOR = "2027-01-01"


def normalize_ticker(raw: Any) -> str:
    return str(raw or "").strip().upper()


def is_european_equity(ticker: str, currency: str | None = None) -> bool:
    tk = normalize_ticker(ticker)
    if not tk:
        return False
    if any(tk.endswith(sfx) for sfx in EUROPEAN_SUFFIXES):
        return True
    if tk in EUROPEAN_BARE_ALIASES:
        return True
    cur = str(currency or "").strip().upper()
    return cur in {"EUR", "CHF", "GBP"}


def get_us_session_date_iso(now_utc: dt.datetime | None = None) -> str:
    now = now_utc or dt.datetime.now(dt.timezone.utc)
    ny = now.astimezone(ZoneInfo("America/New_York"))
    wd = ny.weekday()  # Mon=0 .. Sun=6
    d = ny.date()
    if wd == 5:
        d -= dt.timedelta(days=1)
    elif wd == 6:
        d -= dt.timedelta(days=2)
    elif (ny.hour, ny.minute) < (9, 30):
        d -= dt.timedelta(days=3 if wd == 0 else 1)
    return d.isoformat()


def get_spain_date_iso(now_utc: dt.datetime | None = None) -> str:
    now = now_utc or dt.datetime.now(dt.timezone.utc)
    return now.astimezone(ZoneInfo("Europe/Madrid")).date().isoformat()


def get_us_tv_candidates(ticker: str) -> list[tuple[str, str]]:
    tk = normalize_ticker(ticker)
    if not tk:
        return []
    variants = [tk]
    alias = US_TICKER_ALIASES.get(tk)
    if alias and alias not in variants:
        variants.append(alias)
    if "-" in tk:
        dotted = tk.replace("-", ".")
        if dotted not in variants:
            variants.append(dotted)

    cands: list[tuple[str, str]] = []
    for sym in variants:
        cands.append((f"NASDAQ:{sym}", "NASDAQ"))
        cands.append((f"NYSE:{sym}", "NYSE"))
        cands.append((f"AMEX:{sym}", "NYSE American"))
    return cands


def fetch_us_quotes_tradingview(tickers: list[str]) -> dict[str, dict[str, Any]]:
    seen: set[str] = set()
    tv_symbols: list[str] = []
    for tk in tickers:
        for tv_sym, _ in get_us_tv_candidates(tk):
            if tv_sym not in seen:
                seen.add(tv_sym)
                tv_symbols.append(tv_sym)

    if not tv_symbols:
        return {}

    payload = json.dumps(
        {
            "symbols": {"tickers": tv_symbols},
            "columns": ["name", "close", "change", "change_abs", "currency", "exchange", "description"],
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        TV_SCANNER_URL,
        data=payload,
        headers={
            "Content-Type": "text/plain;charset=UTF-8",
            "User-Agent": "Mozilla/5.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    by_tv_sym: dict[str, dict[str, Any]] = {}
    for row in raw.get("data", []) or []:
        sym = row.get("s")
        cols = row.get("d")
        if not sym or not isinstance(cols, list) or len(cols) < 6:
            continue
        try:
            price = float(cols[1])
        except (TypeError, ValueError):
            continue
        if price <= 0:
            continue
        by_tv_sym[sym] = {
            "price": price,
            "currency": str(cols[4] or "").strip().upper(),
            "exchange": str(cols[5] or "").strip(),
        }

    us_date = get_us_session_date_iso()
    out: dict[str, dict[str, Any]] = {}
    for raw_tk in tickers:
        tk = normalize_ticker(raw_tk)
        if not tk or tk in out:
            continue
        for tv_sym, exch_label in get_us_tv_candidates(tk):
            hit = by_tv_sym.get(tv_sym)
            if not hit:
                continue
            cur = hit["currency"] or "USD"
            if cur != "USD":
                continue
            exch = exch_label or hit["exchange"] or "EE. UU."
            out[tk] = {
                "price": round(hit["price"], 4),
                "currency": "USD",
                "date": us_date,
                "exchange": exch,
                "source": f"TradingView EE. UU. ({exch})",
            }
            break
    return out


def recompute_wealth_snapshot(data: dict[str, Any], today_spain: str) -> None:
    meta = data.setdefault("meta", {})
    usd_to_eur = float(meta.get("usdToEur") or 0.92421)

    eq_eur = 0.0
    for pos in data.get("equities", []) or []:
        shares = float(pos.get("shares") or 0)
        has_official = (
            pos.get("currentPrice") is not None
            and float(pos.get("currentPrice") or 0) > 0
            and pos.get("quoteStatus") != "PENDING"
        )
        price = float(pos["currentPrice"]) if has_official else float(pos.get("avgPrice") or 0)
        cur = str(pos.get("currency") or "EUR").strip().upper()
        val_local = shares * price
        eq_eur += val_local * usd_to_eur if cur == "USD" else val_local

    btc_state = data.get("bitcoin") or {}
    spot_eur = float(btc_state.get("spotEur") or 44945.77)
    txs = sorted(
        btc_state.get("transactions", []) or [],
        key=lambda t: "2026-00-00" if (t.get("pre2027") or not t.get("date")) else str(t.get("date")),
    )
    running_btc = 0.0
    for tx in txs:
        qty = max(0.0, float(tx.get("amountBtc") or 0))
        if str(tx.get("type") or "BUY").upper() == "SELL":
            running_btc = max(0.0, running_btc - min(qty, running_btc))
        else:
            running_btc += qty
    btc_eur = running_btc * spot_eur

    liq_eur = 0.0
    for acc in data.get("liquidity", []) or []:
        bal = float(acc.get("balance") or 0)
        cur = str(acc.get("currency") or "EUR").strip().upper()
        liq_eur += bal * usd_to_eur if cur == "USD" else bal

    total_eur = round(eq_eur + btc_eur + liq_eur, 2)

    if today_spain < BENCHMARK_START_FLOOR:
        meta["pre2027RefWorth"] = {"date": today_spain, "totalEur": total_eur}
        return

    wh = data.setdefault("wealthHistory", [])
    if not wh and today_spain > BENCHMARK_START_FLOOR:
        base_total = float((meta.get("pre2027RefWorth") or {}).get("totalEur") or 0)
        wh.append({"date": BENCHMARK_START_FLOOR, "totalEur": base_total if base_total > 0 else total_eur})

    snap = {
        "date": today_spain,
        "totalEur": total_eur,
        "equitiesEur": round(eq_eur, 2),
        "bitcoinEur": round(btc_eur, 2),
        "liquidityEur": round(liq_eur, 2),
    }
    for idx, item in enumerate(wh):
        if item and item.get("date") == today_spain:
            wh[idx] = {**item, **snap}
            break
    else:
        wh.append(snap)
        wh.sort(key=lambda p: str((p or {}).get("date") or ""))


def sync_portfolio_us_quotes(portfolio_path: Path, out_path: Path | None = None) -> dict[str, Any]:
    with portfolio_path.open("r", encoding="utf-8") as f:
        data = json.load(f)

    equities = data.get("equities", []) or []
    eq_cfg = data.setdefault("equitiesConfig", {})
    official_quotes = eq_cfg.setdefault("officialQuotes", {})

    us_tickers: list[str] = []
    for pos in equities:
        tk = normalize_ticker(pos.get("ticker"))
        cur = str(pos.get("currency") or "").strip().upper()
        if tk and not is_european_equity(tk, cur) and tk not in us_tickers:
            us_tickers.append(tk)

    for cached_tk, cached_val in list(official_quotes.items()):
        tk = normalize_ticker(cached_tk)
        cur = str((cached_val or {}).get("currency") or "").strip().upper()
        if tk and cur == "USD" and not is_european_equity(tk, cur) and tk not in us_tickers:
            us_tickers.append(tk)

    quotes = fetch_us_quotes_tradingview(us_tickers)

    updated: list[dict[str, Any]] = []
    missing: list[str] = []

    for pos in equities:
        tk = normalize_ticker(pos.get("ticker"))
        cur = str(pos.get("currency") or "").strip().upper()
        if not tk or is_european_equity(tk, cur):
            continue
        q = quotes.get(tk)
        if not q:
            missing.append(tk)
            continue
        prev_price = pos.get("currentPrice")
        prev_date = pos.get("prevCloseDate")
        pos["currentPrice"] = q["price"]
        pos["prevCloseDate"] = q["date"]
        pos["quoteExchange"] = q["exchange"]
        pos["quoteSource"] = q["source"]
        pos["quoteStatus"] = "OFFICIAL"
        official_quotes[tk] = q
        updated.append(
            {
                "ticker": tk,
                "old_price": prev_price,
                "old_date": prev_date,
                "new_price": q["price"],
                "new_date": q["date"],
                "exchange": q["exchange"],
            }
        )

    for tk, q in quotes.items():
        if tk in official_quotes:
            official_quotes[tk] = q

    now_utc = dt.datetime.now(dt.timezone.utc)
    today_spain = get_spain_date_iso(now_utc)
    recompute_wealth_snapshot(data, today_spain)

    meta = data.setdefault("meta", {})
    meta["updatedAt"] = now_utc.strftime("%Y-%m-%dT%H:%M:%S.") + f"{now_utc.microsecond // 1000:03d}Z"
    meta["hasUserChanges"] = True

    dest = out_path or portfolio_path
    with dest.open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")

    return {
        "updated_at": meta["updatedAt"],
        "us_session_date": get_us_session_date_iso(now_utc),
        "updated_count": len(updated),
        "updated": updated,
        "missing": missing,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync US/USD equity quotes in Finance Manager JSON")
    parser.add_argument("--portfolio", required=True, help="Path to finance_manager_data.json")
    parser.add_argument("--out", default=None, help="Optional output path (defaults to overwriting --portfolio)")
    args = parser.parse_args()

    result = sync_portfolio_us_quotes(Path(args.portfolio), Path(args.out) if args.out else None)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
