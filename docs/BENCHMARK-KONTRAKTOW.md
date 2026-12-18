# Benchmark sześciu kontraktów ujemnych

Uruchom w katalogu Kierek polecenie `node scripts/benchmark-contracts.mjs 1000`.

Dla każdego kontraktu generator przygotowuje 1000 rozdań. Każde jest rozgrywane sześć razy z tą samą talią i wychodzącym. Dwa miejsca zajmuje poziom Łatwy, a dwa Średni. Sześć prób pokrywa wszystkie ustawienia miejsc. Za wygraną poziomu liczymy mniej punktów karnych łącznie u jego dwóch graczy. Gracze podejmują decyzje indywidualnie. Nie współpracują i nie widzą rąk innych graczy.

Łatwy to heurystyka wersji webowej. Średni to adaptacja zachowania oryginalnych klas `Decider` w JavaScript. Odtwarza dane o dostępnych kartach z własnej ręki i historii lew. Benchmark porównuje obie strategie działające w przeglądarce. Nie uruchamia oryginalnego programu C++ ani nie bada zgodności ruch po ruchu z jego implementacją. Wynik dotyczy rozgrywek w składzie dwóch graczy każdego poziomu, a sześć prób z tą samą talią nie jest sześcioma niezależnymi rozdaniami.

| Kontrakt | Łatwy, średnia kara na gracza | Średni, średnia kara na gracza | Wygrane Łatwego | Remisy | Wygrane Średniego |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nie brać lew | 7,31 | 5,70 | 2065 | 0 | 3935 |
| Nie brać kierów | 7,39 | 5,61 | 2257 | 0 | 3743 |
| Nie brać chłopców | 6,14 | 5,86 | 2380 | 1038 | 2582 |
| Nie brać dam | 5,27 | 4,73 | 1904 | 1733 | 2363 |
| Nie brać króla kier | 4,11 | 3,89 | 2919 | 0 | 3081 |
| Nie brać szóstej i ostatniej lewy | 4,88 | 4,12 | 1195 | 3099 | 1706 |

Źródła strategii średniej i reguł znajdują się w [oryginalnym repozytorium Kierki](https://github.com/walczynskir/Kierki).

W wersji 1.3.1 na tych samych taliach poziom Średni w „Nie brać dam” obniżył średnią karę z 5,02 do 4,73 pkt na gracza. Wygrane wzrosły z 2079 do 2363 na 6000 prób. Wyniki pozostałych pięciu kontraktów są identyczne.

## Trudny w „Nie brać lew”

Polecenie: `node scripts/benchmark-hard.mjs 250`.

Dla każdego z 250 rozdań odniesieniem jest gra czterech Średnich. Rozdanie powtarzamy czterokrotnie, za każdym razem zastępując Średniego na jednym miejscu poziomem Trudnym. Porównujemy karę gracza na tym samym miejscu. Trudny ocenia każdą legalną kartę na 16 wspólnych próbach, odtwarzając brakujące ręce na podstawie kart publicznych i wykrytych braków kolorów. Do kończenia symulowanych lew używa prostej strategii ze względu na koszt obliczeń.

| Próby | Kara Średniego | Kara Trudnego | Trudny lepiej | Remis | Trudny gorzej |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1000 | 6,50 | 6,12 | 290 | 499 | 211 |

W lokalnym Node mediana z 13 000 decyzji wyniosła 0,36 ms, 95. percentyl 2,12 ms, maksimum 8,87 ms. To pomiar na komputerze, bez czasu animacji.

## Trudny we wszystkich wariantach

Polecenie: `node scripts/benchmark-hard.mjs 100 all`.

W każdym wariancie porównano 100 talii na czterech miejscach. Punkty są podane ze znakiem, więc wyższy wynik jest lepszy. W Odgrywce benchmark używa 5 punktów za lewę i uwzględnia wybór atu. Decyzje liczono w Node na komputerze, razem z wykonywaniem ruchu w silniku i bez animacji.

| Wariant | Średni, pkt na gracza | Trudny, pkt na gracza | Trudny lepiej | Remis | Trudny gorzej | P95, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nie brać lew | -6,50 | -6,16 | 118 | 205 | 77 | 2,12 |
| Nie brać kierów | -6,50 | -5,55 | 116 | 192 | 92 | 7,29 |
| Nie brać chłopców | -6,00 | -5,09 | 142 | 191 | 67 | 12,53 |
| Nie brać dam | -5,00 | -4,05 | 105 | 248 | 47 | 10,49 |
| Nie brać króla kier | -4,00 | -3,12 | 34 | 354 | 12 | 6,12 |
| Nie brać szóstej i ostatniej lewy | -4,50 | -3,35 | 85 | 279 | 36 | 9,42 |
| Rozbójnik | -32,50 | -29,57 | 168 | 66 | 166 | 8,18 |
| Odgrywka | 16,25 | 16,91 | 114 | 207 | 79 | 9,66 |
| Układanka | 0,00 | 2,74 | 121 | 230 | 49 | 0,88 |

## Rozbójnik na trudnym poziomie w 1.31.2

Sprawdziliśmy strategię z 1.31.2 względem tagu `v1.31.1`. W obu testach mniejsza kara oznacza lepszy wynik. Do pracy nad algorytmem użyto oddzielnych 100 rozdań (ziarna 30000–30099) i rozdania z historii gracza.

### Porównanie na tym samym miejscu

Dla każdego z 2000 rozdań (51000–52999) każda wersja grała kolejno z czterech miejsc przeciwko trzem graczom na poziomie średnim. W parze identyczne były talia, pierwszy wychodzący, miejsce i strategie przeciwników. Kolejne ruchy mogły się różnić.

| Miara w 8000 parach | 1.31.1 | 1.31.2 |
|---|---:|---:|
| Średnia kara | 29,74 | 27,04 |
| Wzięte szóste lewy | 1671 | 1472 |
| Wzięte ostatnie lewy | 1298 | 1218 |
| Kary co najmniej 80 pkt | 430 | 328 |
| 95. percentyl czasu decyzji w Node, ms | 8,79 | 5,19 |

Nowa wersja uzyskała lepszy wynik w 3724 parach, taki sam w 1580 i gorszy w 2696. Średnia poprawa wyniosła 2,69 pkt (9,1%). Przybliżony przedział ufności 95% dla średniej poprawy wyniósł 2,25–3,14 pkt. Obliczono go z różnic uśrednionych dla czterech miejsc każdej talii. Czasy dotyczą 104 000 decyzji każdej wersji na komputerze w Node 26.14.0, przy równoległym uruchomieniu czterech części testu. Zależą od obciążenia i sprzętu.

### Obie wersje przy jednym stole

W oddzielnych 500 rozdaniach (61000–61499) miejsca naprzeciwko siebie zajmowały komputery tej samej wersji. Każdy grał indywidualnie. Po pierwszej grze wersje zamieniały się miejscami na tej samej talii. Po zamianie miejsc średnia kara na gracza wyniosła 30,284 pkt w 1.31.2 i 34,716 pkt w 1.31.1. Na 318 taliach wygrała nowa wersja, na 172 poprzednia, a 10 zakończyło się remisem.

### Rozdanie z historii

Test w `test/hard-robber.test.js` odtwarza wszystkie 52 zagrane karty i wyniki −7, −101, −22, 0. Z historii znamy skład rąk bez pierwotnej kolejności po tasowaniu. W 1.31.1 ta kolejność wpływała na losowanie próbek. W 1.31.2 komputer porządkuje własną rękę przed symulacją.

Dwie pozycje testujemy osobno. Po 15 kartach komputer bierze czwartą lewę A♦. Po 19 kartach historycznego przebiegu bierze piątą lewę 8♠ i wychodzi 2♠ w szóstej. Kontynuacja od tej drugiej pozycji z czterema komputerami 1.31.2 dała graczowi na tym miejscu 78 punktów karnych. To przykład możliwego przebiegu po zmianie decyzji. O skuteczności strategii wnioskujemy z porównań na osobnych taliach.

### Powtórzenie porównania

Z katalogu głównego repozytorium wersji 1.31.2 uruchom poniższe polecenia. W ostatnim pliku każdy wiersz zawiera średnią obu wersji po zamianie miejsc dla jednej talii.

```sh
out=$(mktemp -d)
git archive v1.31.1 package.json dist/engine.js dist/deciders.js dist/contract-deciders.js dist/hard-decider.js dist/puzzle.js | tar -xf - -C "$out"
node scripts/benchmark-robber.mjs run 51000 2000 "$out/dist" > "$out/old.jsonl"
node scripts/benchmark-robber.mjs run 51000 2000 > "$out/new.jsonl"
node scripts/benchmark-robber.mjs compare "$out/old.jsonl" "$out/new.jsonl"
node scripts/benchmark-robber.mjs duel 61000 500 "$out/dist" > "$out/duel.jsonl"
```
