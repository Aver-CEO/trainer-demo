/* Все данные демо: заведение, цвета, сосуды, напиток, шаги, тексты.
   Новый напиток = новый объект в drinks со своими parts, recipe и steps. */
window.TRAINER_DATA = {
  venue: {
    name: 'Ваша кофейня',
    // свой логотип: строка с SVG (viewBox 0 0 32 32, цвет берётся из currentColor)
    logo: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 9h19l-2.2 12.2A5 5 0 0 1 16.9 25.3h-4.8a5 5 0 0 1-4.9-4.1z" fill="currentColor"/><path d="M23.2 12.5h2a3 3 0 0 1 0 6h-3" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  },

  colors: {
    bg: '#E6EBEA', plane: '#D3DBD9', text: '#1E2524', muted: '#55605E', accent: '#0F5C5A'
  },

  texts: {
    lead: 'Новичок смотрит, как готовится напиток, и запоминает порядок и граммовки.',
    note: 'Нажми на карточку. Потом попробуй налить на глаз.',
    open: 'Смотреть, как готовить',
    recipeNote: 'Демо-рецепт. В приложении будут ваши техкарты',
    demo: 'Демо-версия · aver.',
    demoUrl: 'https://t.me/avmapa',
    partsHint: 'Это доли рецепта, в чашке всё смешано'
  },

  /* Сосуды. Точки [радиус, высота] в мм. Движок сам подгоняет масштаб так,
     чтобы вместимость до края равнялась capacity для выбранного размера. */
  vessels: {
    cup: {
      material: 'porcelain',
      capacity: { 200: 200, 300: 300, 400: 400 },
      stretch: { 200: 0.94, 300: 1, 400: 1.07 },
      inner: [[0, 0], [15, 0.2], [25, 3], [33, 10.5], [40, 24], [45, 43], [47.5, 60]],
      outer: [[23.5, -9.5], [24.5, -6.5], [31, -2.5], [38.5, 7.5], [45, 23], [49.3, 43], [51.5, 60]],
      rim: [[51.3, 61.3], [50.2, 62.1], [48.8, 62], [47.8, 61.2]],
      foot: [[0, -5.8], [16.5, -5.8], [18.5, -9.5]],
      handle: { from: [48.5, 49], c1: [82, 56], c2: [79, 12], to: [40.5, 14], width: 8.5 }
    },
    jug: {
      material: 'steel',
      capacity: { 200: 270, 300: 390, 400: 470 },
      stretch: { 200: 1, 300: 1, 400: 1 },
      inner: [[0, 0], [31, 0], [36, 2.5], [38, 15], [36.5, 33], [32, 53], [29.7, 67], [31, 84]],
      outer: [[34, -2.5], [37.8, 1], [39.8, 15], [38.3, 33], [33.8, 53], [31.5, 67], [32.8, 84]],
      rim: [[32.8, 84.9], [31.3, 84.9]],
      foot: [[0, -2.5]],
      spout: { start: 50, reach: 13, spread: 0.42 },
      handle: { from: [31.5, 72], c1: [70, 80], c2: [66, 8], to: [38.5, 16], width: 6.5 }
    }
  },

  /* Ракурсы: точка в центре кадра (мм), наезд, наклон камеры в градусах
     (90 = вид сверху), cut 0 = разрез по оси, 1 = целая чашка. */
  viewScale: { 200: 1, 300: 1, 400: 0.95 },
  views: {
    card:  { x: 10, y: 36, z: 0, zoom: 1.12, pitch: 13, cut: 0, table: 61 },
    brew:  { x: 8, y: 66, z: 0, zoom: 0.96, pitch: 13, cut: 0, table: 66 },
    steam: { x: -1, y: 73, z: 0, zoom: 0.84, pitch: 13, cut: 0, table: 88 },
    pour:  { x: 10, y: 83, z: 0, zoom: 0.69, pitch: 13, cut: 0, table: 66 },
    top:   { x: 0, y: 60, z: 0, zoom: 1.2, pitch: 90, cut: 1, table: 63 },
    serve: { x: 3, y: 30, z: 4, zoom: 0.98, pitch: 40, cut: 1, table: 80 },
    parts: { x: -5, y: 34, z: 0, zoom: 0.94, pitch: 13, cut: 0, table: 70 }
  },

  sizes: [200, 300, 400],
  defaultSize: 300,

  drinks: [{
    id: 'cappuccino',
    name: 'Капучино',
    vessel: 'cup',
    jug: 'jug',
    temperature: { start: 5, target: 63, min: 60, max: 65, label: '60-65 °C' },

    // части рецепта снизу вверх; material понимает движок
    parts: [
      { id: 'espresso', material: 'coffee', name: 'Эспрессо' },
      { id: 'milk', material: 'milk', name: 'Молоко' },
      { id: 'foam', material: 'foam', name: 'Пена' }
    ],
    // coffee, milk, foam = мл в чашке; milkIn = сколько молока налить в питчер
    recipe: {
      200: { coffee: 30, milkIn: 110, milk: 95, foam: 45, total: 170 },
      300: { coffee: 40, milkIn: 170, milk: 150, foam: 65, total: 255 },
      400: { coffee: 60, milkIn: 230, milk: 200, foam: 80, total: 340 }
    },

    card: { art: 'heart' },

    // шаг 0: чашка выходит из карточки и пустеет, как перемотка к началу
    intro: {
      seconds: 1.3,
      actions: [
        { do: 'view', at: [0, 1], to: 'brew' },
        { do: 'empty', at: [0.15, 1] }
      ]
    },

    // at: [начало, конец] действия в долях шага
    steps: [
      {
        title: 'Эспрессо', seconds: 4.8,
        text: 'Приготовь эспрессо прямо в чашку.',
        alt: 'Над чашкой в разрезе появляется рожок. Две тонкие струи наливают {coffee} мл эспрессо, сверху проступает ореховая крема.',
        metric: { of: 'coffee', unit: 'мл', label: 'эспрессо в чашке' },
        actions: [
          { do: 'tool', at: [0, 0.22], tool: 'head', to: 'in' },
          { do: 'mark', at: [0.16, 0.28], sum: ['coffee'] },
          { do: 'pour', at: [0.2, 0.92], part: 'coffee', from: 'head' },
          { do: 'crema', at: [0.36, 0.96] },
          { do: 'slosh', at: [0.84, 1], power: 0.35 }
        ]
      },
      {
        title: 'Взбей молоко', seconds: 5.6,
        text: 'Взбивай до 60-65 °C. Пена гладкая, без крупных пузырей.',
        alt: 'Чашка отходит назад. В питчере в разрезе {milkIn} мл молока. Паровая трубка закручивает воронку, объём растёт, термометр доходит до рабочей зоны.',
        metric: { of: 'temp', unit: '°C', label: '{milkIn} мл молока в питчере' },
        actions: [
          { do: 'mark', at: [0, 0.08], off: true },
          { do: 'tool', at: [0, 0.17], tool: 'head', to: 'out' },
          { do: 'view', at: [0, 0.28], to: 'steam' },
          { do: 'move', at: [0.03, 0.27], x: -38, z: -52 },
          { do: 'jug', at: [0.06, 0.3], pose: 'stand', x: 20, z: 4 },
          { do: 'tool', at: [0.24, 0.4], tool: 'wand', to: 'in' },
          { do: 'froth', at: [0.38, 0.95] }
        ]
      },
      {
        title: 'Влей молоко', seconds: 5.4,
        text: 'Лей в центр ровной струёй. Молоко смешается с эспрессо.',
        alt: 'Питчер наклоняется, молоко льётся в эспрессо, закручивается, и напиток становится карамельным. В чашке {milk} мл молока.',
        metric: { of: 'milk', unit: 'мл', label: 'молока в чашке' },
        actions: [
          { do: 'tool', at: [0, 0.15], tool: 'wand', to: 'out' },
          { do: 'view', at: [0.03, 0.26], to: 'pour' },
          { do: 'move', at: [0.03, 0.26], x: -17, z: 0 },
          { do: 'jug', at: [0.08, 0.3], pose: 'pour', x: -5, up: 39, z: 0, land: [-17, 0] },
          { do: 'tilt', at: [0.16, 0.33], to: 1 },
          { do: 'mark', at: [0.26, 0.34], sum: ['coffee', 'milk'] },
          { do: 'pour', at: [0.32, 0.86], part: 'milk', from: 'jug' },
          { do: 'mix', at: [0.34, 1], settle: [0.55, 1] },
          { do: 'tilt', at: [0.82, 0.93], to: 0.8 },
          { do: 'slosh', at: [0.82, 1], power: 1 }
        ]
      },
      {
        title: 'Пена и рисунок', seconds: 7,
        text: 'Опусти носик к пенке, налей круг и проведи через него струю: выйдет сердце.',
        alt: 'На напиток ложится {foam} мл пены. Камера поднимается, и чашка видна сверху. На коричневой поверхности проливается белое сердце.',
        metric: { of: 'foam', unit: 'мл', label: 'пены в чашке' },
        actions: [
          { do: 'mark', at: [0, 0.08], sum: ['coffee', 'milk', 'foam'] },
          { do: 'tilt', at: [0, 0.09], to: 1 },
          { do: 'foam', at: [0.08, 0.76], from: 'jug' },
          { do: 'close', at: [0.05, 0.14] },
          { do: 'view', at: [0.16, 0.5], to: 'top', late: true },
          { do: 'move', at: [0.18, 0.5], x: 0, z: 0, yaw: 38 },
          { do: 'jug', at: [0.18, 0.5], pose: 'pour', x: 9, up: 30, z: -40, yaw: 76, land: [0, -10] },
          { do: 'mark', at: [0.2, 0.28], off: true },
          { do: 'art', at: [0.46, 0.78], shape: 'heart' },
          { do: 'jug', at: [0.77, 0.94], pose: 'pour', x: 40, up: 60, z: -260, yaw: 76, land: [0, 26] },
          { do: 'tilt', at: [0.76, 0.86], to: 0.5 }
        ]
      },
      {
        title: 'Подача', seconds: 3.8,
        text: 'Поставь чашку на блюдце и сразу подавай.',
        alt: 'Чашка с рисунком стоит на блюдце, над ней лёгкий пар.',
        metric: { of: 'total', unit: 'мл', label: 'итого в чашке' },
        actions: [
          { do: 'serve', at: [0, 0.6] },
          { do: 'view', at: [0.08, 0.76], to: 'serve' },
          { do: 'steam', at: [0.5, 1] }
        ]
      }
    ],

    // «Налей сам»: из какого кадра берём сцену, что льём и с какой скоростью (мл/с)
    free: [
      { part: 'coffee', amount: 'coffee', gives: { coffee: 'coffee' }, step: 1, at: 0.5, rate: 14,
        name: 'Эспрессо', button: 'Лить эспрессо', done: 'Хватит, к молоку',
        text: 'Держи кнопку и отпусти, когда эспрессо достаточно.' },
      { part: 'milk', amount: 'milkIn', gives: { milk: 'milk', foam: 'foam' }, step: 3, at: 0.5, rate: 40,
        name: 'Молоко', button: 'Лить молоко', done: 'Готово, проверить',
        text: 'Теперь взбитое молоко. Лей, пока не решишь, что хватит.' }
    ],
    verdicts: [[10, 'Отлично'], [25, 'Почти'], [Infinity, 'Попробуй ещё раз']]
  }]
};
