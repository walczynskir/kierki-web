const descriptions = {
  pl: {
    rules: 'Zasady i punktacja pochodzą ze źródeł Kierek Roberta Walczyńskiego.',
    artwork: 'Ikonę gry i faviconę przygotowano w projekcie Games Chest.',
    shared: 'Wspólna ikona ustawień, palety i efekty zwycięstwa pochodzą z Games Chest.'
  },
  en: {
    rules: 'The rules and scoring come from Robert Walczyński’s Kierki source code.',
    artwork: 'The game icon and favicon were designed for Games Chest.',
    shared: 'The shared settings icon, palettes and victory effects come from Games Chest.'
  },
  de: {
    rules: 'Regeln und Wertung stammen aus Robert Walczyńskis Kierki-Quellcode.',
    artwork: 'Das Spielsymbol und das Favicon wurden für Games Chest entworfen.',
    shared: 'Einstellungssymbol, Farbpaletten und Siegereffekte stammen von Games Chest.'
  },
  es: {
    rules: 'Las reglas y la puntuación proceden del código fuente de Kierki de Robert Walczyński.',
    artwork: 'El icono del juego y el favicon se diseñaron para Games Chest.',
    shared: 'El icono de ajustes, las paletas y los efectos de victoria proceden de Games Chest.'
  },
  fr: {
    rules: 'Les règles et les scores proviennent du code source de Kierki de Robert Walczyński.',
    artwork: 'L’icône du jeu et le favicon ont été créés pour Games Chest.',
    shared: 'L’icône de paramètres, les palettes et les effets de victoire proviennent de Games Chest.'
  },
  it: {
    rules: 'Le regole e il punteggio provengono dal codice sorgente di Kierki di Robert Walczyński.',
    artwork: 'L’icona del gioco e la favicon sono state create per Games Chest.',
    shared: 'L’icona delle impostazioni, le palette e gli effetti di vittoria provengono da Games Chest.'
  },
  uk: {
    rules: 'Правила й підрахунок очок ґрунтуються на вихідному коді Kierki Роберта Вальчинського.',
    artwork: 'Піктограму гри та фавікон створено для Games Chest.',
    shared: 'Піктограма налаштувань, палітри й ефекти перемоги походять із Games Chest.'
  },
  ar: {
    rules: 'تستند القواعد والنقاط إلى الشفرة المصدرية للعبة Kierki من روبرت فالتشينسكي.',
    artwork: 'صُممت أيقونة اللعبة وأيقونة الموقع لمشروع Games Chest.',
    shared: 'أيقونة الإعدادات والألوان وتأثيرات الفوز من Games Chest.'
  },
  hi: {
    rules: 'नियम और स्कोर रॉबर्ट वाल्चिन्स्की के Kierki स्रोत कोड से लिए गए हैं।',
    artwork: 'गेम का आइकन और फ़ेविकॉन Games Chest के लिए बनाए गए हैं।',
    shared: 'सेटिंग का आइकन, रंग और जीत के प्रभाव Games Chest से हैं।'
  },
  'zh-Hans': {
    rules: '游戏规则和计分来自罗伯特·瓦尔钦斯基的 Kierki 源代码。',
    artwork: '游戏图标和网站图标均为 Games Chest 设计。',
    shared: '设置图标、配色和胜利特效来自 Games Chest。'
  }
};

const language = document.documentElement.lang;
const copy = Object.hasOwn(descriptions, language) ? descriptions[language] : descriptions.pl;
for (const [section, text] of Object.entries(copy)) {
  document.getElementById('kierki-credit-' + section).textContent = text;
}
