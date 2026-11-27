# rfdata build report

Generated 2026-11-27 by `rfdata validate` (data v1). This file is regenerated on every run.

**Result: all invariants pass**, 1 warning(s).

## Counts

- RATEL allocation rows: **583** (decade chunks: {'vlf': 7, 'lf': 18, 'mf': 32, 'hf': 132, 'vhf': 74, 'uhf': 101, 'shf': 122, 'ehf': 103, 'thf': 1})
- Rows duplicated into two decade chunks (straddlers): 7: 20050-70000, 273000000-312000000, 275000000000-3000000000000, 283500-315000, 2850000-3025000, 2900000000-3100000000, 29700000-30005000
- Footnotes: {'itu': 301, 'eca': 23, 'srb': 97}; with text {'itu': {'sr': 296, 'en': 298, 'retired': 3}, 'eca': {'sr': 22, 'en': 22, 'retired': 0}, 'srb': {'sr': 96, 'en': 0, 'retired': 16}}
- Ham bands: 26; channels: {'2m': 55, '70cm': 801, '23cm': 170, '10m': 10, '6m': 38}
- Total data size: 1429 KiB raw (budget 1.5 MB)

| file | bytes |
|---|---:|
| alloc/ehf.json | 85912 |
| alloc/hf.json | 118098 |
| alloc/lf.json | 18931 |
| alloc/mf.json | 31284 |
| alloc/shf.json | 183380 |
| alloc/thf.json | 312 |
| alloc/uhf.json | 137570 |
| alloc/vhf.json | 93898 |
| alloc/vlf.json | 5645 |
| footnotes/eca.json | 12823 |
| footnotes/itu.json | 302086 |
| footnotes/srb.json | 34681 |
| ham/bands.json | 72065 |
| ham/channels/10m.json | 3352 |
| ham/channels/23cm.json | 63975 |
| ham/channels/2m.json | 23252 |
| ham/channels/6m.json | 11686 |
| ham/channels/70cm.json | 168746 |
| manifest.json | 16156 |
| overview.json | 24743 |
| search.json | 54445 |

## Source precedence conflicts resolved

Precedence: RATEL regulations > SRS Prilog 7 > SRS repeater rules > SRS band plans (HF 2016, V/U/SHF 2020) > IARU R1 (gap filler).

- 70 cm segment 430-432 MHz (all) from the SRS UHF band plan is superseded by 7 SRS Prilog 7 segment(s) (DIGI, DIGI RPT -7,6 MHz (ulaz), RPT +1,6 MHz (izlaz), RPT +1,6 MHz (ulaz)...)
- 70 cm segment 432-432.1 MHz (mgm,cw) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (CW - 1500W...)
- 70 cm segment 432.1-432.4 MHz (mgm,cw,ssb) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (CW, DIGI, SSB - 1500W...)
- 70 cm segment 432.4-432.49 MHz (mgm,cw,beacon) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (RADIO-FAROVI...)
- 70 cm segment 432.491-432.493 MHz (mgm) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (RADIO-FAROVI...)
- 70 cm segment 432.5-433 MHz (all) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (CW, DIGI, FM, TV, SSB - 300W...)
- 70 cm segment 433-433.375 MHz (fm,dv,repeater_input) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (REPETITORI (ulazne frekvencije) - 30W...)
- 70 cm segment 433.4-433.575 MHz (fm,dv,simplex) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (FM - 30W...)
- 70 cm segment 433.6-434 MHz (all,digital) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (CW, DIGI, FM, TV, SSB - 300W...)
- 70 cm segment 434-434.594 MHz (all,atv,digital) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (DIGI, ATV - 50W...)
- 70 cm segment 434.594-434.981 MHz (all,repeater_output) from the SRS UHF band plan is superseded by 2 SRS Prilog 7 segment(s) (DIGI, ATV - 50W, REPETITORI (izlazne frekvencije)...)
- 70 cm segment 435-436 MHz (satellite) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (SATELITI ! - CW, DIGI, FM, TV, SSB - 75W - 435-438 MHz...)
- 70 cm segment 436-438 MHz (satellite,datv) from the SRS UHF band plan is superseded by 1 SRS Prilog 7 segment(s) (SATELITI ! - CW, DIGI, FM, TV, SSB - 75W - 435-438 MHz...)
- 70 cm segment 438-440 MHz (all,digital,repeater_output) from the SRS UHF band plan is superseded by 7 SRS Prilog 7 segment(s) (D.R. -7,6 MHz, DIGI, DIGI LINKS, DIGI RPT -7,6 MHz (izlaz)...)

### Repeater channels outside the RATEL ranges (flag `withinRegulation: false`)

- 70cm: 24: RU31, RU399, RU683, RU684, RU685, RU686, RU687, RU688, RU689, RU690, RU691, RU755, RU756, RU757, RU758, RU759, RU760, RU761, RU762, RU763, RU764, RU765, RU766, RU767
- 10m: 8: RH1, RH2, RH3, RH4, RH5, RH6, RH7, RH8
- 6m: 19: RF81, RF82, RF83, RF84, RF85, RF86, RF87, RF88, RF89, RF90, RF91, RF92, RF93, RF94, RF95, RF96, RF97, RF98, RF99

## Manual data applied

- override: row 1452000000-1492000000: {'regulation': ['Maastricht 2002 Special Arrangement, as revised in Constanta']}
- override: row 1452000000-1492000000: application 1 deleted
- override: footnote 5.149: text replaced
- known-missing footnote 5.56: Not printed in the Serbian Annex 1; English text from EFIS only.
- known-missing footnote 5.90: Not printed in the Serbian Annex 1; English text from EFIS only.
- known-missing footnote 5.137: Not printed in the Serbian Annex 1; English text from EFIS only.
- known-missing footnote 5.218: Not printed in the Serbian Annex 1; English text from EFIS only.
- known-missing footnote 5.218A: Not printed in the Serbian Annex 1; English text from EFIS only.
- known-missing footnote ECA30: Not printed in the Serbian Annex 1; English text from EFIS only.
- known-missing footnote SRB74B: Referenced in Table 1 but Annex 1 of SG RS 9/2024 (and its amendments) has no text for it.

## Warnings

- ham band 4mm (75500000000-81500000000 Hz) is not fully covered by allocation rows with an amateur service (uncovered from 81000000000 Hz)

## Suspicious rows (heuristic; review against the source page)

- 27500 kHz - 28000 kHz: application with no text (regulation/licensing only)
- 862 MHz - 870 MHz: application with no text (regulation/licensing only)

## Not allocated to the amateur service in Serbia (present in IARU plans)

- 3.4 GHz (3400-3410/3475 MHz): in the IARU R1 SHF plan, absent from RATEL Table 2
- 52-54 MHz: IARU 6 m plan extends to 54 MHz, Serbia has 50-52 MHz
- 8 m (40 MHz)

## Provenance citations per source

- efis: 320
- iaru-r1-hf-2020: 128
- iaru-r1-shf-2020: 25
- iaru-r1-vhf-handbook: 70
- ratel-am-31: 3
- ratel-am-76: 2
- ratel-pravilnik-ars: 470
- ratel-t1: 590
- ratel-uredba: 409
- srs-p7-uhf: 37
- srs-rpt-2025: 87
- srs-shf-bandplan: 17
- srs-uhf-bandplan: 188
- srs-vhf-bandplan: 91
