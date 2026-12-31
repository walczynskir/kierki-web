# Kierki — prototyp

Uruchom `python3 -m http.server 8862 --directory dist` w katalogu prototypu i otwórz http://localhost:8862/. Projekt jest statyczny i działa bez instalowania zależności.

W „Nowej grze” poziom komputera wybierasz suwakiem. Pełna partia i Trening współdzielą wybór. W cyklu poziom obowiązuje przez wszystkie cztery partie. Anulowanie zachowuje ostatni zatwierdzony wybór.

Nowa partia obejmuje cztery rozbójniki i cztery odgrywki dla gracza i trzech komputerów. Pierwszego rozdającego losuje gra, a potem rozdaje kolejny gracz zgodnie z ruchem wskazówek zegara. Do pierwszej lewy wychodzi osoba po lewej stronie rozdającego. W odgrywce osoba wychodząca wybiera atu lub grę bez atu z pierwszych siedmiu kart. Każdą zebraną lewę można obejrzeć przed przejściem dalej. Dziewiąte rozdanie to domyślnie układanka. Lista „Układanka na koniec” w Ustawieniach pozwala wybrać „Z układanką” lub „Bez układanki” od kolejnej partii.

Reguły rozbójnika i odgrywki oparto na `GameData.cpp`, `GameWnd.cpp` i `Trick.cpp` z [oryginalnych źródeł](https://github.com/walczynskir/Kierki/tree/5796cd1). W odgrywce za lewę przyznaje się 10 punktów. Cztery rozbójniki dają łącznie −520, cztery odgrywki +520. Wcześniej rozpoczęte partie prototypu można dokończyć w ich dotychczasowym formacie dwóch lub ośmiu rozdań. Komputery używają javascriptowych adaptacji `CRobberDecider` oraz `CRecoverDecider`. Decyzje uwzględniają własną rękę i karty z jawnych lew. Z zapisu sprzed aktualizacji można grać dalej, a historia kart jest dostępna dla algorytmu od pierwszej lewy zagranej po aktualizacji.

Poziom Łatwy korzysta z pierwotnej heurystyki. Średni wybiera adaptacje obu decydentów. Adaptacje zachowują kolejność decyzji ze źródeł, np. grę krótkim kolorem w rozbójniku, osobny wybór w szóstej lewie i wybór podbicia lub zrzutki w odgrywce. Zastosowano legalność silnika jako ostateczne ograniczenie. Poprawiono wyszukiwanie singletona oraz kart od dwójki do czwórki. Ryzykowna decyzja z asem i damą jest powtarzalna dla tej samej pozycji.

Na poziomie Trudnym w Rozbójniku komputer porównuje legalne zagrania na tych samych możliwych rozkładach nieznanych kart. Uwzględnia ujawnione braki kolorów i ograniczenie wyjścia w kiery. Liczba prób wynosi od 29 do 96 zależnie od liczby dostępnych zagrań. Przy zbliżonych wynikach komputer uwzględnia możliwość taniego pozbycia się wysokiej karty i oddania prowadzenia przed szóstą i ostatnią lewą. [Porównanie z wersją 1.31.1](docs/BENCHMARK-KONTRAKTOW.md#rozbójnik-na-trudnym-poziomie-w-1312).

W układance każda ósemka otwiera rząd koloru. Dokłada się kolejne karty tego samego koloru po dowolnej stronie. Pas jest możliwy wyłącznie przy braku ruchu. Kolejność pozbywania się kart daje +10, +5, −5 i −10 pkt. Komputery na Łatwym zagrywają pierwszą legalną kartę, a na Średnim preferują ruch otwierający drogę do wyłożenia własnych kart.

Na karcie „Trening” w oknie „Nowa gra” można rozpocząć pojedynczego rozbójnika, odgrywkę albo układankę. Trening ma własny zapis i pokazuje wynik bez zmiany statystyk pełnych partii. Tempo gry można zmienić w Ustawieniach w trakcie partii. Po pasie gra czeka dłużej niż po zagraniu karty. Wysuwanie dostępnych kart jest domyślnie wyłączone i można je włączyć w sekcji „Wygląd i informacje”. Gra rysuje oznaczenia kart i układy kolorów. Ilustracje figur pochodzą z talii English Pattern Dmitry’ego Fomina (CC0 1.0). Historia lew jest domyślnie wyłączona. Po jej włączeniu obok „Punktacji” pojawia się wysuwana „Historia lew i ruchów”, z zapisami bieżącej partii od najnowszych. W układance pokazuje zagrane karty i pasy. Stan rozwinięcia punktacji zapisuje się z partią. Lewy z zakończonych rozdań zapisanych przed dodaniem tej funkcji nie są dostępne.

Strzałka „Nowa gra” otwiera ostatnią zatwierdzoną konfigurację, a główny przycisk ją powtarza. W obu zakładkach możesz wybrać poziom Łatwy, Średni lub Trudny. Obowiązuje przez całą partię, cztery partie cyklu lub jedno rozdanie treningowe. W treningu szybki start zachowuje ręcznie wybranego rozdającego, a przy opcji „Kolejno” przesuwa rozdanie do następnej osoby. Nowy wybór zapisuje się po udanym starcie. Dotychczasowa preferencja i import kopii dotyczą następnej gry. Wznowienie korzysta z poziomu i historii zapisanych w rozgrywce.

W oknie „Nowa gra” zakładka „Trening” przewija samą listę wariantów. Zakładki, rozdający, pierwszy ruch i przyciski pozostają widoczne na typowych ekranach telefonu.

Porównanie uruchomisz poleceniem `node scripts/compare-deciders.mjs` w katalogu prototypu. Dla każdego wariantu testuje 400 powtarzalnych rozdań, podmieniając algorytm jednego miejsca naraz i porównując z partią czterech komputerów używających pierwotnej heurystyki. To porównanie strategii w przeglądarkowym silniku. Zgodność ruch po ruchu z wykonywalną wersją C++ nie była testowana.

W bieżącym podglądzie partia i historia wznawiają się po odświeżeniu, a preferencje i postępy mają osobne klucze zapisu. Dostępnych jest dziesięć języków Games Chest, w tym arabski z układem RTL, oraz wspólny pasek, wybór motywu, galeria i trzy motywy za 3, 5 i 10 ukończonych partii. Okno Ustawień korzysta z modułu `settings` biblioteki UI. Biblioteka dostarcza przełącznik Cofnij i Przywróć, kontrolki kopii i komunikat błędu zapisu. Kierki zachowują własne opcje, format zapisu oraz treść wprowadzenia. Kopia JSON zawiera preferencje, statystyki i odblokowania. Import łączy dorobek po identyfikatorach partii, z pierwszeństwem wyników lokalnych. Trening i przerwane partie nie zwiększają licznika. Dawne rekordy przegranych mogą obejmować porzucone partie, więc wliczane są tylko wtedy, gdy zapis bieżącej partii potwierdza jej ukończenie. Zerowanie statystyk zmienia punkt odniesienia licznika, zachowując dorobek do nagród. W nagłówku nazwa to Kierki po polsku, 凯尔基 w uproszczonym chińskim, Кєркі po ukraińsku, क्येर्की w hindi, Barbu po francusku, niemiecku, hiszpańsku i włosku oraz Barbu-King po angielsku i باربو كينغ po arabsku. Nazwy ukraińska, chińska i hindi są transkrypcjami polskiej, a arabska jest zapisem nazwy Barbu-King alfabetem arabskim. Nazwy Barbu i Barbu-King są stosowane dla Kierek w [Kurniku](https://www.kurnik.pl/kierki/zasady.phtml) i [PlayOK](https://www.playok.com/en/barbu/). Palety i animację zwycięstwa skopiowano z Sudoku, ikonę i selektor gier z Garibaldki, a ilustracje z Ośmiu Asów.

## Ikona gry

Od wydania 1.48.0 nagłówek korzysta z `dist/icon-192.png`. Rysunek źródłowy to `dist/logo.svg`, a kadr Androida to `dist/maskable.svg`. Historyczne nazwy plików wskazują teraz wersję 3 dla zgodności ze starszymi odnośnikami.

### Historia wcześniejszych projektów

Pierwsza wersja `dist/kierki-icon-proposal.png` pochodziła z wbudowanego ImageGen. Prompt użyty do wygenerowania propozycji.

> Create one square app icon for Kierki, a Polish trick-taking card game, matching the classic tactile mood of a family of traditional card and board games. An emerald-green felt tabletop with a subtle cloth texture fills the entire square, brighter in the middle and deeper at the corners. Center exactly two large overlapping ivory playing cards, almost upright: a rear card rotated a little to the left with one visible muted black spade, and a front card rotated a little to the right with one oversized clear vermilion heart in the middle. Convincing paper thickness, warm cream edges, delicate gold highlights, soft cast shadows. Readable at 32px with big simple silhouettes. Leave an even safe margin of about 15% for app icon rounding. No words, numbers, letters, extra cards, people, badges, border, or transparency. Square edge-to-edge image, illustrated like a premium traditional board-game box.

Wariant z literą K i kierem w suknie był w `dist/kierki-icon-proposal-v2.png`. Prompt do edycji w ImageGen.

> Edit this existing square Kierki game icon. Preserve its emerald textured felt, two overlapping ivory playing cards, exact composition, black spade on the rear card, dominant red heart on the front card, gold paper edges and lighting. Make only these two additions. Add one tastefully sized burgundy serif capital K in the upper left corner of the FRONT heart card, like a Polish playing-card index and a compact monogram of the original name Kierki. Below it, add a tiny red heart pip only if there is breathing room. Add a single large faint tonal heart embossed into the green felt behind the cards, with only its upper arcs visible in the free green area above them. The embossed mark is subtle, the big red heart stays the main focus. No other letters, no wordmark, no extra objects, no transparency. Maintain readability as a 32 px app icon.

## Nagrody za grę

- Ogród odblokowuje się po jednej ukończonej partii, a Plaża po trzech.
- Pierwsza wygrana daje Tropiki i Pomarańczowy gaj.
- Za ukończenie partii klasycznej, całego cyklu i Rozbójników otrzymujesz Miedź i patynę oraz Nocne niebo. W każdym wariancie możesz grać z Układanką lub bez niej.

Ukończone partie cyklu liczą się do sumy i do pierwszej wygranej. Zaliczenie samego wariantu cyklu wymaga rozegrania wszystkich czterech partii. Ukończenie partii w cyklu nie zalicza samodzielnego wariantu klasycznego. Trening nie wlicza się do nagród.

## Wspólna galeria motywów

Gotowa gra w `dist/` zawiera galerię, palety i ilustracje z pakietu `@games-chest/ui`. Komplet tych plików generuje `npm run sync:ui` do świeżego katalogu `dist/vendor/games-chest-ui`. Przypięty commit pakietu zapisują `package.json`, `package-lock.json` i manifest publikacji. Pobrany pakiet można sprawdzić poleceniem `npm run check:ui`. `npm run test:gallery` uruchamia test przeglądarkowy po zainstalowaniu przeglądarki poleceniem `npx playwright install chromium`.

Ten sam pakiet dostarcza `game-toolbar` i `new-game-button`. Belka dopasowuje etykiety do miejsca i przenosi akcje do „Więcej opcji”. Kierki obsługują akcje przycisków, widoczność Cofnij i Przywróć oraz wybór wariantu w oknie „Nowa gra”.

Wprowadzenie zachowuje treść Kierek i korzysta ze wspólnego wyglądu okna oraz przycisku × z modułu `welcome`. Można je ponownie otworzyć w Ustawieniach.

Główna punktacja i „Punkty za rozdania” korzystają z modułu `scorecard` biblioteki UI. Gdy brakuje miejsca, nagłówki mają krótsze nazwy. Po poszerzeniu okna wracają pełne nazwy. Kliknięcie nazwy gracza lub jego wiersza rozwija punkty za rozdania i wyróżnia jego kolumnę.

## Punktacja i historia

W historii każda lewa zaczyna się od osoby, która wyszła. Kolejne karty widać w kolejności zagrań, od prawej w językach RTL. Nad kartą jest imię gracza, a ✓ oznacza zwycięzcę.

Pod stołem wykres otwiera punktację, a zegar pokazuje panel „Historia lew i ruchów”. Historię można włączyć w Ustawieniach. Gdy jest wyłączona, punktacja zajmuje całą belkę.

Domyślnie po zakończeniu rozdania stół pozostaje widoczny. W Ustawieniach w sekcji „Wygląd i informacje” możesz włączyć „Otwieraj punktację po rozdaniu”. Panel otworzy się wtedy po każdym rozdaniu, również na końcu partii i w treningu. Gra pamięta ręczne otwarcie lub zamknięcie panelu po odświeżeniu.

Dotknij wybranej części belki lub przeciągnij ją w górę. Panel dopasuje się do treści. W niskim poziomym pełnym ekranie otworzy się z boku. Dotknij uchwytu, pociągnij go w dół lub naciśnij Escape, żeby wrócić do gry.

W pełnym ekranie panel gry przylega do Punktacji, a belka przejmuje jego dolne narożniki zgodnie z motywem.

## Animacje kart

Od wersji 1.39.0 Kierki korzystają z modułu `card-motion` z Games Chest UI 1.0.1. W Odgrywce wybierasz atu z pierwszych siedmiu kart, a potem dostajesz pozostałe sześć. Po dotknięciu stołu zakończona lewa trafia do licznika zwycięzcy. W Układance karta trafia do kolumny swojego koloru. Cofnięcie i przywrócenie pokazują kierunek ruchu kart.

Gra zapisuje ruch przed animacją. Obrót ekranu przerywa przelot i pokazuje aktualny stan, a wznowienie partii pomija rozdawanie. Aby wyłączyć animacje kart, włącz ograniczenie ruchu w ustawieniach systemu.

## Testy regresji stołu

Uruchom `npm test` dla silnika oraz poniższe polecenia dla gry z katalogu `dist/`. Testy przeglądarkowe wymagają Playwright z przeglądarkami Chromium i WebKit (`npx playwright install chromium webkit`). Zmienna `GC_BROWSER_CHANNEL=chrome` pozwala użyć lokalnego Chrome.

```sh
npm run test:new-game -- chromium
npm run test:new-game -- webkit
npm run test:motion -- chromium
npm run test:motion -- webkit
npm run test:table -- chromium
npm run test:table -- webkit
npm run test:history-panel -- chromium
npm run test:history-panel -- webkit
```

Test stołu używa dotyku i A+ przy 393 × 852 px po polsku i 320 × 640 px po arabsku (RTL). Sprawdza zwycięstwo z każdego miejsca, przejście od siedmiu kart w ręce do trzynastu po wyborze atu, „Bez atu” i cofanie. W Układance sprawdza ostatnie ruchy i pasy, oba dołożenia do 9♠–8♠–7♠, kolejność kończenia, nakładanie kart i komplet 52 kart. Test historii uzupełnia te próby o obrót telefonu i niski pełny ekran.

Powtarzalne rozdania w [table-scenarios.mjs](scripts/table-scenarios.mjs) korzystają z normalnego silnika gry. Przykładowe zapisy w [test/fixtures](test/fixtures) powstały z silników wersji 0.1.0 (pełna partia bez pola `format`) i 1.10.8 (trening Układanki bez `moves` i `lastMoves`). Zachowaj te dane przy zmianie formatu zapisu. Testy korzystają z osobnej pamięci przeglądarki i zatrzymują zegar między ruchami komputera.

Test stołu zawsze sprawdza widoczność obu końców kolumny, także gdy jednym jest ósemka. Dotychczasowy parametr `--full-eights` można pominąć. Próba w pełnym ekranie obejmuje obrót do 568 × 300 px i z powrotem, długie imiona, kontrast, edycję przy ukrytych awatarach, klawiaturę, dostęp do kart oraz przywrócenie bieżących i starszych kopii ustawień.

## Kwadratowy stół

Od wersji 1.35.0 przy większym stole widać małe portrety. W Ustawieniach wyłącz „Pokazuj awatary przy stole”, aby zostawić imiona i liczniki. Wybór działa od razu i zapisuje się w kopii konfiguracji. Zdjęcia zostają na urządzeniu. Aby zmienić imię lub zdjęcie, wybierz gracza w Ustawieniach. Edycja działa również po ukryciu portretów. Od 1.43.0 możesz wybrać jeden z dziewięciu portretów lub sześciu rysunków, wczytać zdjęcie albo przywrócić inicjał.

Wszystkie rozdania używają tego samego stołu. W Odgrywce wybierasz atu nad pierwszymi siedmioma kartami. W Układance na obu końcach kolumny widać rangę i symbol koloru. Gdy gra prosi o zebranie lewy, pas lub przejście dalej, możesz dotknąć sukna albo dowolnego miejsca na panelu stołu, także wskazówki. Gdy masz kartę do zagrania, dotknięcie stołu nie wykonuje ruchu.

W Ustawieniach wybierz „Układ kart w ręce”. Domyślny jest jeden wachlarz. „Dwa rzędy” dzielą 13 kart na 7 i 6. Zmiana działa od razu i zapisuje się w kopii konfiguracji. Starsze kopie przywracają wachlarz.

## Kolory kart

Kolor atu w Odgrywce odpowiada kolorowi w selektorze. Symbole w opisie ruchu i historii Układanki korzystają z tej samej palety, także w ciemnych motywach i w wysokim kontraście. Barwy symboli dobiera Games Chest UI 0.88.0. Testy rozdań uruchom przez `npm run test:suits -- chromium` i `npm run test:suits -- webkit`.

## Chest Coins

W oknie „Moje postępy” znajdziesz saldo Chest Coins (GC), zasady i pięć ostatnich operacji. Za ukończenie partii otrzymasz 200 GC, a za wygraną dodatkowe 100 GC. Każda partia cyklu jest rozliczana oddzielnie. Rozdania treningowe nie dają monet.

Ramka „Szmaragd” kosztuje 500 GC, a „Północ” 1500 GC. Nocne niebo można odblokować za 1000 GC lub zdobyć za osiągnięcie w grze. Saldo jest lokalne i oddzielne dla każdej gry. Monety działają offline. Odtworzenie kopii postępów nie przyznaje monet. Wyczyszczenie danych witryny może usunąć saldo.
