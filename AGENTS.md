# Kierki

Obowiązują [wspólne zasady Games Chest](../projekt/AGENTS.md).

- Za źródło zasad wariantu przyjmuj kod użytkownika w repozytorium Kierki. Rozbieżności z opisami zewnętrznymi dokumentuj i nie zmieniaj reguł bez uzgodnienia.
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

- Galeria motywów korzysta z `shared-theme-gallery.js` i `shared-theme-gallery.css` z szablonu Games Chest. Gra przekazuje miniatury, katalog i warunki odblokowania. Komponent obsługuje podział na motywy zwykłe i nagrody, postęp, wybór i fokus.
