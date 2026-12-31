import csv, json, sys
# Installed capacity by country and source from Ember's yearly CSV, each country's latest complete year.
# A year is skipped as incomplete if it lacks a source that was over 2% of the country's capacity in any of the 3 years before.
SOURCES = ["Gas", "Coal", "Other fossil", "Solar", "Wind", "Nuclear", "Hydro", "Bioenergy", "Other renewables"]
FOSSIL = SOURCES[:3]
RENAME = {"The Philippines": "Philippines"}
cap, names, ember = {}, {}, {}
with open(sys.argv[1], encoding="utf-8-sig") as f:
    for r in csv.DictReader(f):
        if r["Area type"] != "Country or economy" or r["Capacity (GW)"] == "":
            continue
        iso, year, src, gw = r["ISO 3 code"], int(r["Year"]), r["Electricity source"], float(r["Capacity (GW)"])
        names[iso] = RENAME.get(r["Area"], r["Area"].split(" (the")[0])
        (cap if src in SOURCES else ember).setdefault(iso, {}).setdefault(year, {})[src] = gw
rows, skipped = [], []
for iso, years in cap.items():
    for year in sorted(years, reverse=True):
        now, before = years[year], [years[y] for y in range(year - 3, year) if y in years]
        lost = [s for s in SOURCES if s not in now and any(b.get(s, 0) > 0.02 * max(sum(b.values()), 0.01) for b in before)]
        if not lost and sum(now.values()) > 0:
            break
        skipped.append([names[iso], year, lost])
    for g in ("Fossil", "Clean"):
        if g in ember.get(iso, {}).get(year, {}):
            mine = sum(v for s, v in now.items() if (s in FOSSIL) == (g == "Fossil"))
            assert abs(mine - ember[iso][year][g]) < 0.05, (iso, year, g, mine)
    for s in SOURCES:
        if s in now:
            rows.append({"iso3": iso, "country": names[iso], "year": year, "source": s,
                         "group": "Fossil" if s in FOSSIL else "Clean", "capacity_gw": now[s]})
rank = {}
for r in rows: rank.setdefault(r["iso3"], []).append(r)
rows = [r for iso in sorted(rank, key=lambda i: names[i]) for r in sorted(rank[iso], key=lambda r: (r["group"] != "Fossil", -r["capacity_gw"]))]
print(len(rank), "countries; stepped back:", skipped)
json.dump({"rows": rows}, open(sys.argv[2], "w"), ensure_ascii=False, separators=(",", ":"))
