# Kierki

## Ikony gier · standard 3

- Rysuj na kwadracie SVG 96 × 96 z pełnym, nieprzezroczystym tłem do krawędzi. Znak ma być czytelny w 32 px także w skali szarości. Nie zmieniaj go z motywem gry. Zachowuj charakterystyczny element rozgrywki, kontrast i delikatną głębię.
- W pasjansach pokaż po lewej granatowo-złoty wzorzysty rewers spod odkrytej karty. Na awersie umieść rangę, kolor i motyw konkretnego pasjansa. W grach karcianych z przeciwnikiem pokazuj wyłącznie awersy w wachlarzu z czytelnymi indeksami. W grach planszowych i logicznych pokaż fragment planszy lub piony, w kościanych rozpoznawalny układ kości.
- Używaj tego samego PNG 192 × 192 w nagłówku (zwykle 40 px), katalogu (64 px) i „Innych grach” (32–64 px). Promień 19% nadaj w CSS, bez dodatkowego marginesu. Synchronizuj wersjonowane ikony i `games.json` z modułem `catalog` w Games Chest UI oraz sprawdzaj kopię offline. Podgląd Texas Hold’em pozostaje poza katalogiem.
- Przygotuj favicon SVG i PNG 16/32 px, dla iOS pełny PNG 180 × 180 jako `apple-touch-icon`. We wszystkich manifestach językowych i instalacyjnych podaj PNG 192 i 512 px z `purpose: any` oraz oddzielny PNG 512 px z `purpose: maskable`. W tym ostatnim zachowaj kluczowe szczegóły w środkowym kole o średnicy 80% boku. Nie zaokrąglaj plików instalacyjnych. Przy zmianie rysunku zmień adresy ikon, zachowaj adresy i tożsamość manifestów. Sprawdź maski i odczyt po aktualizacji bez sieci.

## Zasady projektu

- Od Games Chest UI 1.37.0 w Ustawieniach `editor.renderSettings(host, players)` z modułu `players` pokazuje pojedynczy profil w wierszu z portretem 40 px albo siatkę graczy z portretami 32 px. Przekaż identyfikatory edytowalnych graczy. Zachowaj wspólne style, sprawdź długie imiona, A+, RTL, obrót oraz powrót fokusu po zapisie i anulowaniu.

- Od Games Chest UI 1.35.0 moduł `dialog-window` automatycznie pokazuje przycisk ↓ do przewijania, gdy poniżej pozostała treść. Przycisk mieści się w wolnym miejscu stopki lub przy tytule. Używaj wspólnego obszaru treści, a niezależnie przewijaną listę oznaczaj `data-gc-dialog-scroll`. Zachowaj widoczność akcji. Sprawdź znikanie strzałki na końcu, powrót po przewinięciu w górę, obrót, A+ i RTL.

- Od Games Chest UI 1.34.0 `bindGamePageFullscreen` włącza Screen Wake Lock w widoku gry na pełnym ekranie. `mountSettingsDialog` dodaje lokalną opcję „Nie wygaszaj ekranu podczas gry” na obsługiwanych urządzeniach. Pauzę i koniec pomiaru zgłasza `game-clock`. Sprawdź zmianę opcji, pauzę, wznowienie, powrót z tła i wyjście z pełnego ekranu. Nie ponawiaj automatycznie żądania odrzuconego przez system.

- Animacje kart obsługuje wspólny `card-motion`. W `dist/app.js` pobierz strefy przed zmianą stanu, zapisz zatwierdzony ruch i wywołaj `motion.transition`. W fazie `review` karty należą do stołu aż do zebrania lewy. W Układance zachowaj kolejność kart z `puzzleColumns`. Przed wydaniem sprawdzaj `npm run test:motion -- chromium` i `npm run test:motion -- webkit`, także po zmianach w ręce, na stole i w licznikach graczy.

- [Games Chest UI 1.x](https://github.com/walczynskir/games-chest-ui/blob/v1.0.0/COMPATIBILITY.md) zachowuje udokumentowane interfejsy i sposób użycia komponentów. Wersję gry ustalaj niezależnie. Przypnij pełny SHA wydania UI w `package.json` i `package-lock.json`. Przy aktualizacji zachowaj profil, odtwórz zasoby z pakietu i uruchom `npm run check:ui` oraz testy gry i galerii. Sprawdź odczyt starszego zapisu i kopii, A+, RTL, obrót oraz tryb offline w PWA. Wspólne poprawki wprowadzaj w bibliotece. Wygenerowanych plików `vendor` nie edytuj ręcznie.

- Od UI 0.103.0 używaj na kwadratowym stole `data-gc-seat-style="mini"` lub `"names"` i `avatarEditor.thumbnail(player)`. Opcję `show-avatars` domyślnie włączaj również dla starszych zapisów. Zachowuj powrót fokusu do przycisku gracza w Ustawieniach. Sprawdzaj oba warianty w Układance z A+ i RTL.

- Od UI 0.85.0 profil `kierki-web` obsługuje kwadratowy stół. Ustaw `data-gc-card-shape="square"` na `.gc-card-table`, a w `.gc-card-table__seats` umieść sukno i miejsca z `createCardTableSeat` jako rodzeństwo. Zachowuj miejsca fizyczne także w RTL (4 graczy S/W/N/E, 3 S/W/E, 2 S/N). Przykład w `@games-chest/ui/examples/square-table/`. W Odgrywce umieść `trump-picker` nad ręką w wierszu akcji. Przy przełączeniu wachlarza na dwa rzędy sprawdź, czy sukno i portrety zachowują rozmiar i położenie.
- W Układance oba końce każdej kolumny pozostają w całości widoczne, także przy skrajnej ósemce. Przed wydaniem sprawdzaj to w obu silnikach przez `npm run test:table -- chromium` i `npm run test:table -- webkit`.
- W pełnym ekranie `history-panel` od UI 0.78.2 łączy panel gry z dolną belką `data-gc-history-joined` i rezerwuje jej zmierzoną wysokość w `game-page`. W grze dopasuj zawartość do przydzielonego miejsca. Nie dodawaj ponownie odstępu pod stołem. Sprawdź `npm run check:ui` z A+ i RTL w obu orientacjach.
Obowiązują [wspólne zasady Games Chest](../projekt/AGENTS.md).

- Za źródło zasad wariantu przyjmuj kod użytkownika w repozytorium Kierki. Rozbieżności z opisami zewnętrznymi dokumentuj i nie zmieniaj reguł bez uzgodnienia.
- Edytor awatara z modułu `players` używa wspólnej bazy `dialog-window`. Sprawdzaj zapis, anulowanie, powrót fokusu oraz edycję po ukryciu portretów.

- Zachowaj rozdział silnika, decyzji graczy komputerowych i interfejsu. Gracz komputerowy korzysta wyłącznie z własnej ręki i informacji publicznych.
- Dla każdego kontraktu zaimplementuj dwa poziomy komputera. Łatwy korzysta z prostych heurystyk wersji webowej. Średni korzysta z adaptacji odpowiedniej klasy Decider z oryginalnego silnika użytkownika.
- Potwierdzenia pokazuj w oknach gry. Nie używaj przeglądarkowych `alert()`, `confirm()` ani `prompt()`.
- W każdej sekcji ustawień umieszczaj najczęściej używane opcje na początku, a rzadziej używane niżej. Sekcję kopii konfiguracji i postępów umieszczaj na końcu ustawień.

- W grach karcianych stosuj wspólne rewersy dopasowane do aktywnego motywu. W wysokim kontraście używaj wzoru o wyraźnym kontraście. Jeśli reguły gry wymagają rozróżnienia dwóch talii, zachowaj je także po zmianie motywu.

- W oknie „Inne gry” pokazuj siatkę zaokrąglonych ikon z podpisami poniżej. Ikona i podpis są jednym celem dotykowym. Link „Wszystkie gry” umieszczaj osobno pod siatką.
- W „Innych grach” pobieraj listę tytułów i ikony z `https://games-chest.com/games.json`. Pokazuj od razu ostatnią kompletną kopię lub zasoby dołączone do aplikacji. Dodanie tytułu publikuj w katalogu Games Chest. W poziomie daj menu więcej kolumn, aby siedem ikon mieściło się w dwóch rzędach.

- Od sekcji „Dobra gra może zrobić coś dobrego” używaj wspólnej stopki wzorowanej na Garibaldce. Zachowaj odnośniki do organizacji, autorów i licencji, numer wersji oraz komunikat w razie błędu zapisu. W Pomocy wyjaśnij, że partię można wznowić po ponownym otwarciu gry na tym samym urządzeniu. Sekcję „Ostatnio otwierane” i link „Wszystkie gry” umieszczaj w oknie „Inne gry”.

- Po uruchomieniu gry jako zainstalowanej aplikacji przycisk pełnego ekranu powiększa samą planszę bez wywoływania przeglądarkowego Fullscreen API.

- W publicznej wersji gry używaj projektu Umami Games Chest i tagu `kierki`. Uruchamiaj pomiar wyłącznie na publicznych adresach gry. Wyniki i zapisy partii pozostają na urządzeniu.

- W Kierkach, Tysiącu, Panie i 3–5–8 stosuj wspólny arkusz `progress-bar.css` z szablonu gier. W zwykłym widoku oddziel nagłówek, panel „Moje postępy”, pasek przycisków i główny panel gry odstępami 12 px. Panel „Moje postępy” ma promień narożników 10 px.

- Gra przekazuje miniatury, katalog i warunki odblokowania. Komponent obsługuje podział na motywy zwykłe i nagrody, postęp, wybór i fokus.

- Belkę gry i przycisk „Nowa gra” generuj z modułu `game-toolbar` pakietu `@games-chest/ui`. Gra podłącza akcje, zachowuje reguły rozpoczęcia partii i sprawdza powrót fokusu także po użyciu „Więcej opcji”.
- W zakładce „Trening” okna „Nowa gra” oznacz listę wariantów atrybutem `data-gc-dialog-scroll` z modułu `new-game-dialog`. Zakładki, rozdający, pierwszy ruch i stopka pozostają poza listą. Sprawdzaj dostęp do ostatniego wariantu przy niskim ekranie, A+ i RTL.

## Wybór motywu i galeria

- Wspólny motyw strony włącz przez `data-gc-page-theme` na kontenerze `game-page`. Na `html` ustaw `data-gc-palette` z identyfikatorem palety oraz `data-scenic-reward` wyłącznie dla aktywnej ilustracji. Biblioteka ustala tło, kadrowanie i zachowanie w pełnym ekranie oraz w wysokim kontraście. Gra styluje stół i planszę.

- Palety motywów edytuj w `assets/base/shared-palettes.css` pakietu Games Chest UI. Rozgrywka i miniatury ustawiają `data-gc-palette` według katalogu. Style gry mapują wspólne zmienne na własne elementy planszy i stołu.

- W motywie Klasyczny kontrolki nagłówka, przyciski belki i pasek „Moje postępy” mają prostokątne narożniki (0 px). W Szałwii promień wspólnych kontrolek wynosi 8 px.

- Galeria motywów ma własne prostokątne kafelki, neutralną paletę i wariant wysokiego kontrastu. Kolory poszczególnych motywów pokazują miniatury plansz i stołów.
- Miniatura używa klasy `gc-theme-preview-scene` i identyfikatora `data-gc-palette`. Kadrowanie i pas koloru pochodzą z biblioteki UI. Gra dostarcza przykładowy układ kart lub planszy.

- Galeria motywów korzysta z `dialog-window` dla nagłówka, przewijania, powrotu fokusu i wspólnego × 44 × 44 px. Zachowuje neutralną paletę oraz osobny wariant wysokiego kontrastu.

- W nagłówku gry używaj przycisku `GamesChestThemeGallery.mountTrigger` z nazwą i próbką palety. Otwieraj galerię bezpośrednio i dopasuj wielkość tekstu do pola języka także z A+.

- Galerię, wspólne palety i ilustracje generuj z przypiętego pakietu `@games-chest/ui` przez `npm run sync:ui`. Przed publikacją lub przekazaniem podglądu uruchom `npm run check:ui` i test galerii.

- Galeria motywów we wszystkich grach zawiera sekcję standardową. **Standardowe** to dziesięć motywów bez ilustracji dostępnych od razu: Klasyczny, Porcelana, Atrament i papier, Ukraina, Szałwia, Zorza, Forma, Energia, Mandarynka i Granat. Klasyczny jest pierwszy i domyślny. Pracownia pozostaje dostępna w osobnej sekcji, jeśli wcześniej była zapisana jako aktywny motyw. Jeśli gra używa ilustrowanych nagród, sekcja **Za osiągnięcia** zawiera sześć ilustrowanych motywów zawsze w tej kolejności: Ogród, Tropiki, Plaża, Pomarańczowy gaj, Miedź i patyna, Nocne niebo. Gra określa warunek każdej nagrody i chroni zapisane odblokowania. Sudoku wyłącza ilustrowane nagrody opcją `illustratedRewards: false` i zachowuje zapis ich odblokowań. Wysoki kontrast pozostaje osobną opcją dostępności.

- Przycisk „Kontrast” w nagłówku korzysta z `contrast-control.css` z biblioteki `@games-chest/ui` i atrybutu `data-gc-contrast`. Promień narożników określa aktywna paleta, z osobną wartością dla włączonego wysokiego kontrastu.

- Pasek „Moje postępy” korzysta z tego samego promienia narożników co kontrolki nagłówka, przez `--palette-progress-radius` oparty na `--palette-control-radius`.

- Kolory nagłówka, jego selektorów i paska „Moje postępy” określa aktywna paleta `@games-chest/ui`. Klasyczny używa wspólnego jasnozielonego tła tych elementów.

- Wspólny moduł `new-game-dialog` z `@games-chest/ui` odpowiada za układ okna „Nowa gra”, zamykanie i powrót fokusu. Opcje oraz skutki rozpoczęcia nowej partii należą do gry. Reguły układu aktualizuj w bibliotece. Nagłówek zajmuje całą szerokość okna. Jego tło i tekst używają pary kolorów głównego przycisku z aktywnego motywu. Przycisk × ma tę samą geometrię, ikonę i kolory aktywnego motywu co „Ustawienia”. Widoczne akcje w stopce mają jednakową szerokość wyznaczaną przez najdłuższą etykietę. „Anuluj” zajmuje pierwszą pozycję. Wszystkie akcje mieszczą się w jednym wierszu albo przechodzą do jednej kolumny. Zachowują kolejność. Wiersz jest wyrównany do końca w LTR i RTL, a kolumna jest wyśrodkowana.

- Nagłówek korzysta z modułu `game-header` biblioteki `@games-chest/ui`. Zachowuj istniejące elementy marki, identyfikatory kontrolek i zapis preferencji gry. Układ i listę języków z flagami rozwijaj w bibliotece.

- Skrypt i style komunikatu o aktualizacji oraz skrypt instalacji generuj z modułu `pwa` przypiętej biblioteki `@games-chest/ui`. Gra wskazuje plik wersji względem strony i zachowuje własną obsługę service workera.

- Wprowadzenie korzysta z `dialog-window` dla nagłówka, przewijania, stopki i wspólnego × 44 × 44 px. Zachowuj zapis „Nie wyświetlaj więcej”, ponowne otwarcie z Ustawień i powrót fokusu.

- Okno Ustawień montuj przez `mountSettingsDialog` z modułu `settings`. Zachowuj klucz zapisu `show-history`, format kopii, ponawianie zapisu i lokalną obsługę wprowadzenia.
- Przyciski akcji w tym samym wierszu stopki okna mają domyślnie równą szerokość i wysokość. Dopasuj je do najdłuższej etykiety, uwzględniając A+ i RTL. Inny rozmiar stosuj, gdy uzasadnia go funkcja kontrolki. Wspólne reguły rozwijaj w bibliotece UI.

- Ustawienia montuj przez `mountSettingsDialog(dialog, { opener, sharedWindow: true })` z pakietu `@games-chest/ui`. Wspólna baza `dialog-window` ustala pasek tytułowy w kolorach głównego przycisku motywu, ×, przewijanie i powrót fokusu.

- Etykiety aktywnych pól w Ustawieniach, ich wartości i tekst terminu zastosowania opcji korzystają z głównego koloru tekstu aktywnego motywu. Termin wyróżnia mniejsza czcionka. Arkusz `shared-settings.css` pochodzi z modułu `settings` w `@games-chest/ui`.


- Przy wyborze wariantu w „Nowej grze” włącz `data-gc-dialog-fixed-height`. Lista każdej zakładki przewija się osobno. Położenie zakładek i stopki, wraz z widocznym ostrzeżeniem, jest wspólne także na niskim ekranie poziomym. Krótkie potwierdzenie rozpoczęcia partii zachowuje wysokość dopasowaną do treści.

- Typografię, obramowania i kolory wspólnych kontrolek nagłówka, paska postępów, belki i okien określa `@games-chest/ui`. Arkusze gry mapują paletę na własną planszę, stół i kontrolki rozgrywki.

- HTML, style i tłumaczenia stopki generuj z modułu `footer` w `@games-chest/ui`. Gra podaje wersję i adres licencji oraz obsługuje błąd zapisu. Sprawdzaj zgodność pakietu, A+ i RTL.

- Od UI 0.79.0 przekazuj do głównej punktacji tłumaczone `label` oraz `shortLabel`. W klasyfikacji cyklu ustaw `adaptiveHeaders`, a dla imion w „Punktach za rozdania” używaj `truncateLabel`. Testuj `npm run test:history-panel` w Chrome i WebKit przy 320 i 394 px z A+ i RTL.
- Rozmiar tekstu i interlinię tabel renderowanych przez `scorecard` określa biblioteka UI. Sprawdzaj czytelność punktacji na telefonie z A+ oraz RTL.

- Główną punktację i „Punkty za rozdania” renderuj z modułu `scorecard`. Zachowuj kolumny właściwe dla wariantu, rozwijanie rozdań i wyróżnienie kolumny po wyborze gracza oraz osobną akcję ołówka. Główna tabela używa wspólnego wariantu `data-scorecard-compact-actions`. Przekazuj miejsce, portret i nazwę gracza jako treść akcji.
- Wspólny `history-panel` rysuje wykres dla `data-gc-history-trigger="score"` i zegar dla `data-gc-history-trigger="history"`. Gra przekazuje tłumaczenia „Punktacja” i „Historia lew i ruchów”. Pola są równe i mają co najmniej 44 px wysokości. Gdy historia jest wyłączona, punktacja wypełnia belkę.
- W niskim poziomie ustaw jeden limit 450 px dla stołu i belki przez `--gc-history-joined-max-width` na głównym kontenerze. Oznacz wspólny panel atrybutem `data-gc-history-joined` tuż za panelem gry. Dolna belka przejmuje narożniki stołu z motywu. W zwykłym widoku zachowaj co najmniej 24 px do stopki i sprawdzaj geometrię przez `npm run check:ui`. W pełnym ekranie zachowaj dostęp do elementów gry po obrocie z A+ i RTL.
- Od Games Chest UI 0.77.2 moduł `history-panel` wyróżnia uchwyt pasem o grubości 28 px. Kolor pasa to 12% akcentu motywu i 88% tła panelu. Zachowaj pole dotykowe 80 × 44 px u góry.
- Od UI 0.77.4 moduł `history-panel` steruje cieniem i przyciemnieniem planszy. Sprawdź oba panele po obrocie z A+ i RTL, także przy częściowym wysunięciu i po cofnięciu gestu.
- Belka przewija się ze stołem, a w pełnym ekranie przylega do dołu. Układaj karty wewnątrz dostępnej przestrzeni nad belką. Panel wysuwa się nad belką, a w niskim poziomym pełnym ekranie z boku. Zostaw tylko uchwyt nad treścią i zachowaj obsługę gestów oraz powrót fokusu.
- Zachowuj pole `scorecardOpen` w starszych zapisach oraz stabilne klucze rozdań, lew i ruchów układanki. Test `npm run test:history-panel` sprawdza dotyk, rozwijanie punktów, wyróżnienie kolumny oraz obrót w A+ i RTL.

- Efekt zwycięstwa pobieraj z modułu `victory` pakietu `@games-chest/ui`. Gra przekazuje tłumaczenie i element planszy lub stołu do `GameVictory`. Pliki modułu dołącz do pamięci offline.

- Kopie konfiguracji i postępów korzystają z modułu `backup` pakietu `@games-chest/ui`. Gra dostarcza adapter danych i zachowuje zgodność ze starszymi kopiami, bieżącą partię oraz historię ruchów.

- Wprowadzenie podłącz przez `GamesChestWelcome.mount` z pakietu `@games-chest/ui`. Gra przekazuje tłumaczenia i akcje, zachowując istniejący identyfikator zapisu.

- Stronę „Autorzy i licencje” generuj z `credits/page.json` i fragmentów `credits/sections/` przez moduły `credits-page` i `credits-notices`. Zachowuj adapter dziesięciu języków Kierek. Pakiet podaje źródła wspólnych ilustracji motywów i figur English Pattern.

- W module `progress-overview` pokazuj główny licznik z nazwą odpowiadającą jego znaczeniu, a dla gier z nagrodami 🎁 z liczbą odblokowanych i dostępnych nagród. Próg następnej nagrody jest widoczny w oknie „Moje postępy”. Gra przekazuje zapisane dane i własną treść.

- W oknie „Jak grać?” używaj modułu `help-dialog` z `@games-chest/ui`. Gra zachowuje własną treść i przykłady, a biblioteka ustala nagłówek, ×, przewijanie i opcjonalną stopkę. Sprawdzaj A+, RTL i powrót fokusu do belki.
- Okno „Jak grać?” zamykaj przez wspólny × lub Escape. Przywracaj fokus do belki także po otwarciu z „…”. Stopkę okna stosuj przy akcjach lub decyzjach. Przyciski interaktywnego pokazu umieszczaj przy pokazie.

- W zwykłym widoku `game-page` ustala 12 px od widocznego paska „Moje postępy” do belki i 12 px od belki do panelu gry. Kontrola `npm run check:ui` sprawdza oba odstępy. Zachowuj układ pełnego ekranu podczas zmian zwykłego widoku.

- Okno „Moje postępy” z modułu `progress-overview` korzysta z bazy `dialog-window`. Nagłówek używa kolorów głównego przycisku motywu. Gra przekazuje dane i treść. Sprawdzaj ×, Escape, przewijanie i powrót fokusu z A+ i RTL.

- „Inne gry” korzystają z modułu `catalog` w `@games-chest/ui`. Gra przekazuje identyfikator przez `data-game` na skrypcie katalogu i udostępnia pusty `#game-picker`. Pakiet dostarcza okno, obsługę fokusu oraz katalog zapasowy z ikonami do pamięci offline.

- Od Games Chest UI 0.88.0 do oznaczenia atu w nagłówku rozdania używaj `data-gc-suit` z wartością ♣, ♦, ♠ lub ♥ na elemencie z symbolem. Wspólne palety dobierają kolory dla nagłówka i `trump-picker` oraz osobno dla jasnych awersów `playing-card`. Nie nadpisuj barw w grze. Sprawdzaj ciemne motywy i wysoki kontrast.

- Od Games Chest UI 0.95.0 wybór poziomu przeciwnika w „Nowej grze” realizuj przez moduł `level-slider`. Przekazuj identyfikatory i przetłumaczone nazwy w kolejności od najłatwiejszego poziomu. Zatwierdzaj wybór przy udanym starcie. Zachowuj trudność rozpoczętej partii lub całej serii po wznowieniu i imporcie. Sprawdzaj klawiaturę, dotyk, powrót do poprzedniego wyboru po anulowaniu, A+ i RTL po obrocie.

- W manifestach PWA zachowaj `display: fullscreen`. Obsługę ⛶ prowadź przez `bindGamePageFullscreen` z `game-page`. Start z ikony pokazuje pełną stronę. W PWA zmieniaj tylko widok gry. Sprawdź `npm run check:ui` z A+ i RTL po obrocie.

- Od Games Chest UI 0.105.0 w Ustawieniach dla dwóch lub trzech odrębnych wariantów stosuj `mountSettingsRadio` z modułu `settings`. Dla uporządkowanej skali, np. tempa, użyj `level-slider`. Zapisuj identyfikator wartości po zdarzeniu `input`. Sprawdź odtworzenie ustawień po imporcie starszej kopii.
- Pole „Sterowanie w poziomie” montuj przez `<div data-gc-settings-side></div>` w Ustawieniach. Po lewej i po prawej oznaczają fizyczną stronę obsługi także w RTL. Bez zapisu lub przy dawnym `auto` zaznacz faktyczną stronę. Użyj `data-gc-settings-side="start"` dla ręki w Kierkach, a pustego atrybutu dla stosów w pasjansach. Po ręcznym wyborze zachowaj fizyczną stronę także po zmianie języka. Ustawienie pozostaje na urządzeniu w obrębie gry. Sprawdź zmianę stron i obrót z A+ przez `npm run check:ui`. Na `.gc-card-panel` zachowaj `data-gc-split-hand`. W niskim pełnym ekranie ręka i obie belki zmieniają stronę razem. Punktacja i historia otwierają się w górę.

- Od Games Chest UI 1.26.0 w Kierkach, Farkle i Texas Hold’em przekaż `defaultPortraits: true`, bieżący język i tłumaczenia do `createAvatarEditor` z modułu `players`. Zachowaj `storageKey`, inicjały, ilustracje i zdjęcia. Brak zapisu oznacza domyślny portret. Renderuj pełną zawartość `editor.thumbnail(player)`. Sprawdź zmianę kolekcji, zapis i anulowanie po obrocie z A+ i RTL oraz plik `avatars/portraits.jpg` offline.
- Od UI 0.108.0 w Kierkach, 3–5–8, Tysiącu i Panu edycja graczy jest dostępna wyłącznie w Ustawieniach. Przed `mountSettingsDialog` użyj `mountSeatSettings` z kontenerem `[data-gc-settings-seats]` i funkcją `onVisible`. Przekaż `saveName(player, name)` do `createAvatarEditor`. Pomiń `editing` i `onLocked`. Wywołuj `seatSettings.render({ language, showAvatars }, playerIds)`. Na stole używaj `editor.thumbnail(player)`. Ukrycie portretów 24 px zachowuje zdjęcia i dostęp do edycji. Zapisuj widoczność portretów w profilu i kopii. Przy imporcie starszej kopii pomijaj dawną blokadę po sprawdzeniu jej typu i zachowuj bieżącą widoczność, gdy w kopii brakuje tej opcji. Sprawdź zapis, anulowanie, powrót fokusu i edycję po imporcie z dawną blokadą.

- Od Games Chest UI 0.110.1 w service workerze gry PWA ładuj `vendor/games-chest-ui/pwa-manifest.js` przez `importScripts`. Wywołaj obsługę z `self.createGameManifestHandler(cacheName, files)` przed odczytem pozostałych zasobów. Zachowuj adresy manifestów między wydaniami. Umieść wszystkie wersje językowe i skrypt w pamięci offline. Przed publikacją uruchom `npm run check:ui`, który przez `verifyGamePage` sprawdza aktualizację manifestów z sieci i ostatnią poprawną kopię po utracie połączenia, błędzie HTTP oraz błędnej odpowiedzi.

- W całym interfejsie gry, także w „Nowej grze” i „Ustawieniach”, nie używaj standardowych list rozwijanych przeglądarki (combobox, `<select>`). Korzystaj ze wspólnych kontrolek Games Chest UI dopasowanych do motywu. Dla kilku wariantów użyj przycisków radiowych lub kafelków z opcjami radiowymi, dla uporządkowanych wartości suwaka z widoczną wartością, a dla opcji tak/nie pola wyboru lub przełącznika. Przy długiej liście użyj wspólnego menu lub okna wyboru. Natywny `<select>` może pozostać wewnątrz komponentu, który wyświetla własne menu, jak wybór języka w nagłówku. Sprawdź obsługę klawiaturą i dotykiem, A+ oraz RTL.
- W „Nowej grze” i „Ustawieniach” objaśnienia opcji umieszczaj pod ⓘ z modułu `settings`. Jedna grupa wyboru ma jedno ⓘ obok wspólnej etykiety. Przy niezależnych opcjach umieść je przy każdej objaśnianej opcji. Użyj `data-gc-info-for="id-opisu"` na wierszu z etykietą oraz `.setting-description#id-opisu[hidden]` w tym samym oknie. W „Nowej grze” po utworzeniu treści wywołaj `bindSettingsInfo(dialog)`, w „Ustawieniach” robi to `mountSettingsDialog`. Dla suwaków użyj `help` i `helpLabel`. Kafelki zawierają nazwy, wartości i postępy. Ostrzeżenia, terminy działania, błędy i bieżące instrukcje pozostają widoczne. Sprawdź `npm run check:ui`, dotyk, klawiaturę, ponowne otwarcie, A+ i RTL. Przykład w `@games-chest/ui/examples/starter/web` od 1.2.0.

Od Games Chest UI 1.11.1 opisy pod ⓘ w Ustawieniach i Nowej grze otwierają się i zwijają po kliknięciu, dotknięciu, Enter lub spacji. Najechanie i sam fokus zachowują stan. Używaj `bindSettingsInfo` oraz `help` i `helpLabel` suwaka. Wysokość okna i przewijanie obsługuje wspólna biblioteka. Sprawdź `npm run check:ui`.

- Od UI 1.15.0 uruchom `game-ui.mjs sync` po przygotowaniu plików strony i przed obliczeniem rewizji PWA. Polecenie ustawia `v` w adresach CSS, JS i MJS biblioteki według manifestu UI. Przy własnym budowaniu przez `games-chest-ui.mjs` wywołaj `versionUIAssets` z `@games-chest/ui/bin/asset-versions.mjs`. Zachowaj stabilne adresy manifestów PWA i klucze pamięci offline bez zapytania. Uruchom `npm run check:ui` i sprawdź ponowne otwarcie gry offline po aktualizacji.
- Od Games Chest UI 1.14.0 zachowaj typografię z `game-page`. Dłuższe podpowiedzi oznacz `data-gc-page-copy`. Do belki dołącz `shell`. Style lokalnych akcji ogranicz do ich kontenera. Z włączonym `gamesChestUI.pageLayout` uruchom `npm run check:ui` dla kontroli tekstu, ikon belki i edytowalnych awatarów.

- Od Games Chest UI 1.18.0 zachowaj `data-gc-settings-toolbar="kierki-web"`, `data-gc-toolbar-default="auto"` i stały kontener `data-gc-toolbar-anchor`. Wspólna biblioteka obsługuje ☰, ⓘ, zapis trybu i powrót fokusu. Sprawdź `npm run check:ui`, dostęp do planszy po obrocie z A+ i RTL, zmianę trybu oraz ponowne otwarcie offline.

- Od Games Chest UI 1.18.3 przypięta belka w pionowym pełnym ekranie ma przezroczyste tło. Jej przyciski używają wypełnienia, obramowania i narożników aktywnej palety. Pola motywu i języka używają powierzchni z biblioteki. Sprawdzaj `npm run check:ui` po zmianie motywu i obrocie z A+ oraz RTL.

- Od Games Chest UI 1.31.0 moduł `pwa` pobiera aktualizacje w tle. Zachowaj `game-update.js`, `game-update.css`, `dialog-window`, stały adres `sw.js`, import `pwa-manifest.js`, osobną pamięć każdego wydania i instalację całego zestawu plików. Zwykle gotowa wersja zaczyna działać po zamknięciu ostatniej karty gry. Pięć szybkich dotknięć numeru w stopce (`#footer-version` lub `#app-version`) otwiera ukrytą diagnostykę. Tylko jawna akcja „Aktualizuj i uruchom ponownie” pozwala wcześniej zastosować gotową wersję, gdy pozostałe okna gry są zamknięte. Nie dodawaj stałego przycisku, automatycznego przeładowania ani aktywacji w `install`. Zachowaj `game-update-version`, obsługę `game-update-activate` dla starszych klientów oraz `clients.claim()`. Sprawdź `npm run check:ui`, przerwane pobieranie, powrót z tła, dwie karty, ręczny restart i zapis offline.

- Od Games Chest UI 1.22.0 zachowaj test aktualizacji PWA w `npm run check:ui`. W `gamesChestUI.pageLayout.pwaUpdate` lub w opcjach `verifyGamePage` podaj `saveKey` zapisu JSON, opcjonalne pole `field`, ruchy `moves` i czas na odpowiedź komputera `settleMs`. Sprawdź też aktualizację z prawdziwej poprzedniej wersji i starszą kopię.

- Od UI 1.23.0 w historii lew używaj `createTrickHistoryCards(plays, winner)` z `history-panel` i modułu `playing-card`. Zachowaj kolejność zagrań z zapisu. Pierwszą kartę pokazuj od lewej w LTR i od prawej w RTL. Zwycięzcę wyróżnia ✓. Przy obrocie z A+ sprawdź kolejność, pozycję przewijania i otwarte rozdanie.

- Od UI 1.25.0 przekazuj `face: 'auto'` do `GamesChestCardHand.render`. W strefie ruchu ręki używaj `.gc-hand-slot .gc-playing-card`. Sprawdź zmianę awersów przy 4, 3, 2 i 1 karcie, także przy cofaniu.

- Od Games Chest UI 1.27.1 filtry „Inne gry” dostarcza moduł `catalog`. Zachowaj `data-game`, pełny katalog z ikonami offline i stały rozmiar okna przy zmianie kategorii. Sprawdź A+, RTL i obrót także bez sieci.
