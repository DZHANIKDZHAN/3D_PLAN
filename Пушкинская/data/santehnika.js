/* ЭТАП 6. ВОДА И КАНАЛИЗАЦИЯ — по навыку .claude/skills/engineering-gost (справка santehnika.md).
   Пока пусто. Марки трубопроводов — по ГОСТ 21.206-2012. Стадия «Эскиз».

   Трубы:   { sys: 'В1' | 'Т3' | 'Т4' | 'К1' | 'К3', d: 50, floor: 1, points: [[x, y, z], …] }   // d — мм
   Приборы: { id: 'М1', type: 'sink' | 'sink2' | 'handsink' | 'dishwasher' | 'coffee' | 'ice' | 'heater' |
              'wc' | 'washbasin' | 'drain' | 'grease', floor: 1, x: 250, y: 420, note: '' } */
export const pipes = [];
export const fixtures = [];
