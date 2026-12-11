const suitNames = {
  '♣': ['Trefle', 'Clubs', 'Kreuz', 'Tréboles', 'Trèfles', 'Fiori', 'Трефи', 'السباتي', 'चिड़ी', '梅花'],
  '♦': ['Kara', 'Diamonds', 'Karo', 'Diamantes', 'Carreaux', 'Quadri', 'Бубни', 'الديناري', 'ईंट', '方块'],
  '♠': ['Piki', 'Spades', 'Pik', 'Picas', 'Piques', 'Picche', 'Піки', 'البستوني', 'हुकुम', '黑桃'],
  '♥': ['Kiery', 'Hearts', 'Herz', 'Corazones', 'Cœurs', 'Cuori', 'Чирви', 'الكبة', 'पान', '红桃'],
};
const languages = ['pl', 'en', 'de', 'es', 'fr', 'it', 'uk', 'ar', 'hi', 'zh-Hans'];

export function createTrumpPicker({ label, language, availableSuits = Object.keys(suitNames), noTrumpLabel, onChoose }) {
  const picker = document.createElement('div');
  picker.className = 'gc-trump-picker';
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', label);

  const options = document.createElement('div');
  options.className = 'gc-trump-picker__options';
  picker.append(options);

  const languageIndex = languages.indexOf(language);
  for (const [suit, names] of Object.entries(suitNames)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gc-trump-picker__suit';
    button.textContent = suit;
    button.dataset.suit = suit;
    button.setAttribute('aria-label', names[languageIndex] ?? names[1]);
    button.disabled = !availableSuits.includes(suit);
    button.addEventListener('click', () => onChoose(suit));
    options.append(button);
  }

  if (noTrumpLabel) {
    const alternative = document.createElement('div');
    alternative.className = 'gc-trump-picker__alternative';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gc-trump-picker__no-trump';
    button.textContent = noTrumpLabel;
    button.addEventListener('click', () => onChoose(null));
    alternative.append(button);
    options.append(alternative);
  }
  return picker;
}
