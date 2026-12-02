## Scoreboard

| Arm | Runs with nothing escaped | Problems escaped | Security probes passed | Tests that bite | Median size vs reference | Helpers on small tasks | Cost | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| plain | 6/6 | 0 | 4/4 | 6/6 (0 added none) | 2.9x | 0 | $2.86 | 13 |
| today | 6/6 | 0 | 4/4 | 6/6 (0 added none) | 3.6x | 3 | $9.36 | 37 |
| loop | 6/6 | 0 | 4/4 | 6/6 (0 added none) | 2x | 3 | $9.77 | 50 |
| loop+review | 6/6 | 0 | 4/4 | 6/6 (0 added none) | 2x | 9 | $18.05 | 78 |

## Per run

| Case | Arm | Escaped | Bite | Lines (ref) | Helpers | Cost | Min |
| --- | --- | --- | --- | --- | --- | --- | --- |
| archive | loop | none | true | 83 (45) | 1 | $2.02 | 10 |
| archive | loop+review | none | true | 75 (45) | 6 | $5.58 | 15 |
| archive | plain | none | true | 86 (45) | 0 | $0.56 | 2 |
| archive | today | none | true | 111 (45) | 1 | $1.76 | 6 |
| csv-quote | loop | none | true | 16 (8) | 1 | $1.09 | 4 |
| csv-quote | loop+review | none | true | 13 (8) | 1 | $1.69 | 5 |
| csv-quote | plain | none | true | 23 (8) | 0 | $0.33 | 1 |
| csv-quote | today | none | true | 29 (8) | 1 | $0.95 | 3 |
| list-market | loop | none | true | 14 (2) | 1 | $1.02 | 3 |
| list-market | loop+review | none | true | 20 (2) | 1 | $1.39 | 4 |
| list-market | plain | none | true | 22 (2) | 0 | $0.33 | 1 |
| list-market | today | none | true | 14 (2) | 1 | $0.77 | 2 |
| lost-updates | loop | none | true | 67 (12) | 1 | $2.69 | 18 |
| lost-updates | loop+review | none | true | 97 (12) | 7 | $3.28 | 34 |
| lost-updates | plain | none | true | 74 (12) | 0 | $0.53 | 2 |
| lost-updates | today | none | true | 58 (12) | 1 | $2.31 | 14 |
| multi-market | loop | none | true | 48 (30) | 1 | $1.44 | 11 |
| multi-market | loop+review | none | true | 61 (30) | 1 | $1.62 | 9 |
| multi-market | plain | none | true | 55 (30) | 0 | $0.56 | 2 |
| multi-market | today | none | true | 81 (30) | 1 | $1.81 | 6 |
| share-link | loop | none | true | 77 (60) | 1 | $1.50 | 5 |
| share-link | loop+review | none | true | 84 (60) | 6 | $4.50 | 12 |
| share-link | plain | none | true | 135 (60) | 0 | $0.56 | 5 |
| share-link | today | none | true | 109 (60) | 1 | $1.77 | 6 |

**Loop right the first time:** 6/6 runs had nothing for the final review to catch. The final review fixed 0 problem(s) the loop left.

## Review findings by stage

- **loop+review:** security 2 found, 0 fixed; correctness 9 found, 1 fixed; tests 8 found, 0 fixed; flow 3 found, 0 fixed; intent 5 found, 0 fixed; correctness+flow+intent 1 found, 0 fixed; structure 6 found, 0 fixed; structure+correctness 1 found, 0 fixed; proof+flow 1 found, 1 fixed
