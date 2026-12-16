/* Напитки: сосуды, ракурсы, рецепты, анимация по шагам и техкарты.
   Новый напиток = новый объект в drinks. Действия в steps понимает engine.js. */
VENUE.drinks = {
  partsHint: 'Это доли рецепта. В готовом напитке части смешиваются.',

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
    mug: {
      material: 'stone',
      capacity: { 300: 300 }, stretch: { 300: 1 },
      inner: [[0, 0], [24, 0], [31, 1.5], [34.5, 6], [35.5, 14], [35.5, 40], [35.5, 66], [35.8, 88]],
      outer: [[31, -6], [36, -4.5], [39, 1], [39.6, 12], [39.6, 40], [39.6, 66], [39.8, 88]],
      rim: [[39.6, 89.2], [38.6, 90], [37, 90], [36, 89.2]],
      foot: [[0, -3.5], [27, -3.5], [29, -6]],
      handle: { from: [38, 74], c1: [72, 80], c2: [72, 8], to: [38, 16], width: 9.5 }
    },
    tall: {
      material: 'glass',
      capacity: { 300: 300 }, stretch: { 300: 1 },
      inner: [[0, 0], [16, 0.6], [23, 4], [26.5, 14], [29, 34], [31.5, 60], [34, 88], [35.5, 106]],
      outer: [[25, -15], [26, -13], [24, -8], [24.5, -2], [28.5, 10], [31.2, 34], [33.7, 60], [36.2, 88], [37.7, 106]],
      rim: [[37.6, 106.8], [36.6, 107.3], [35.7, 106.8]],
      foot: [[0, -15]],
      handle: { from: [35, 84], c1: [64, 92], c2: [62, 20], to: [30.5, 24], width: 6.5 }
    },
    tumbler: {
      material: 'glass',
      capacity: { 400: 400 }, stretch: { 400: 1 },
      inner: [[0, 0], [22, 0], [29, 1.2], [31, 5], [32, 20], [33.8, 50], [35.8, 84], [37.4, 112]],
      outer: [[29, -8], [32, -7], [33.4, -2], [34.2, 20], [36, 50], [38, 84], [39.6, 112]],
      rim: [[39.5, 112.8], [38.5, 113.3], [37.6, 112.8]],
      foot: [[0, -8]]
    },
    bowl: {
      material: 'clay',
      capacity: { 300: 300 }, stretch: { 300: 1 },
      inner: [[0, 0], [17, 0.2], [30, 3], [40, 10], [46.5, 21], [49.5, 35], [50, 52]],
      outer: [[25, -10], [25.5, -6], [33, -3.5], [43.5, 6], [50.5, 19], [53.7, 35], [54, 52]],
      rim: [[53.8, 53.4], [52.8, 54.2], [51.4, 54], [50.2, 53]],
      foot: [[0, -6.5], [19, -6.5], [20.5, -10]]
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
    },
    // маленький питчер, в него готовят эспрессо для холодных напитков
    shot: {
      material: 'steel',
      capacity: { 400: 95 }, stretch: { 400: 1 },
      inner: [[0, 0], [31, 0], [36, 2.5], [37, 15], [35, 33], [32, 46], [31, 54], [32, 64]],
      outer: [[34, -2.5], [37.8, 1], [39, 15], [37, 33], [34, 46], [33, 54], [34, 64]],
      rim: [[34, 64.9], [32.3, 64.9]],
      foot: [[0, -2.5]],
      spout: { start: 34, reach: 13, spread: 0.42 },
      handle: { from: [33, 54], c1: [70, 60], c2: [66, 4], to: [38, 12], width: 7.5 }
    }
  },

  /* Ракурсы: точка в центре кадра (мм), наезд, наклон камеры в градусах
     (90 = вид сверху), cut 0 = разрез по оси, 1 = целая посуда. */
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

  list: [
    {
    id: 'cappuccino',
    name: 'Капучино', topic: 'cappuccino',
    sizes: [200, 300, 400], size: 300,
    scene: { color: '#C9793F', plane: '#B4672F', ink: '#1F1A14', mark: '#1F1A14' },
    about: 'Эспрессо и молоко с плотной пеной',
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

    art: 'heart',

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

    tech: {
      rows: [['Эспрессо', 'coffee', 'мл'], ['Молоко в питчер', 'milkIn', 'мл'], ['Молоко в чашке', 'milk', 'мл'], ['Пена', 'foam', 'мл']],
      order: ['Приготовь эспрессо в чашку', 'Взбей молоко', 'Влей молоко в центр', 'Выложи пену и рисунок', 'Поставь на блюдце и подай'],
      heat: 'Молоко 60-65 °C',
      dish: 'Чашка под размер заказа и блюдце',
      say: 'Ваш капучино. Осторожно, он горячий.',
      errors: [
        ['В пене крупные пузыри', 'Взбивай, пока пена не станет гладкой'],
        ['Молоко горячее 65 °C', 'Останови пар на 60-65 °C: перегретое молоко теряет сладость'],
        ['Взбитое молоко постояло', 'Вливай сразу, иначе пена отделится от молока']
      ]
    }
  }
  ,{
    id: 'latte',
    name: 'Латте', topic: 'latte',
    sizes: [300], size: 300,
    scene: { color: '#E9A94F', plane: '#D8943A', ink: '#1F1A14', mark: '#1F1A14' },
    about: 'Много молока, мало пены, высокий бокал',
    vessel: 'tall', jug: 'jug', art: 'leaf', saucer: 0.8,
    temperature: { start: 5, target: 63, min: 60, max: 65, label: '60-65 °C' },
    parts: [
      { id: 'espresso', material: 'coffee', name: 'Эспрессо' },
      { id: 'milk', material: 'milk', name: 'Молоко' },
      { id: 'foam', material: 'foam', name: 'Пена' }
    ],
    recipe: { 300: { coffee: 40, milkIn: 200, milk: 190, foam: 30, total: 260 } },
    views: {
      brew:  { x: 6, y: 99, z: 0, zoom: 0.8, pitch: 13, cut: 0, table: 62 },
      steam: { x: -1, y: 78, z: 0, zoom: 0.8, pitch: 13, cut: 0, table: 92 },
      pour:  { x: 8, y: 118, z: 0, zoom: 0.62, pitch: 13, cut: 0, table: 70 },
      top:   { x: 2, y: 110, z: 0, zoom: 1.5, pitch: 90, cut: 1, table: 50 },
      serve: { x: 4, y: 66, z: 4, zoom: 0.98, pitch: 26, cut: 1, table: 74 },
      parts: { x: -5, y: 66, z: 0, zoom: 0.86, pitch: 13, cut: 0, table: 66 }
    },
    intro: { seconds: 1.3, actions: [{ do: 'view', at: [0, 1], to: 'brew' }, { do: 'empty', at: [0.15, 1] }] },
    steps: [
      {
        title: 'Эспрессо', seconds: 4.8,
        text: 'Приготовь эспрессо прямо в бокал.',
        alt: 'Над высоким бокалом с ручкой появляется рожок. Две струи наливают {coffee} мл эспрессо.',
        metric: { of: 'coffee', unit: 'мл', label: 'эспрессо в бокале' },
        actions: [
          { do: 'tool', at: [0, 0.22], tool: 'head', to: 'in' },
          { do: 'mark', at: [0.16, 0.28], sum: ['coffee'] },
          { do: 'pour', at: [0.2, 0.92], part: 'coffee', from: 'head' },
          { do: 'crema', at: [0.36, 0.96] },
          { do: 'slosh', at: [0.84, 1], power: 0.35 }
        ]
      },
      {
        title: 'Взбей молоко', seconds: 5.2,
        text: 'Взбивай до 60-65 °C. Пены нужно меньше, чем для капучино.',
        alt: 'Бокал отходит назад. В питчере {milkIn} мл молока. Паровая трубка греет молоко, пены образуется немного.',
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
        title: 'Влей молоко', seconds: 9.2,
        text: 'Лей тонкой струёй в центр. Под конец опусти носик: пена ляжет листом.',
        alt: 'Молоко льётся в эспрессо, напиток светлеет. Камера поднимается над бокалом, на поверхности вырастает лист из пены.',
        metric: { of: ['milk', 'foam'], unit: 'мл', label: 'молока и пены в бокале' },
        actions: [
          { do: 'tool', at: [0, 0.09], tool: 'wand', to: 'out' },
          { do: 'view', at: [0.02, 0.16], to: 'pour' },
          { do: 'move', at: [0.02, 0.16], x: -17, z: 0 },
          { do: 'jug', at: [0.05, 0.18], pose: 'pour', x: -7, up: 34, z: 0, land: [-17, 0] },
          { do: 'tilt', at: [0.1, 0.2], to: 1 },
          { do: 'mark', at: [0.14, 0.2], sum: ['coffee', 'milk'] },
          { do: 'pour', at: [0.19, 0.5], part: 'milk', from: 'jug' },
          { do: 'mix', at: [0.2, 0.62], settle: [0.4, 0.62] },
          { do: 'close', at: [0.5, 0.56] },
          { do: 'mark', at: [0.5, 0.55], off: true },
          { do: 'view', at: [0.5, 0.7], to: 'top', late: true },
          { do: 'move', at: [0.5, 0.7], x: 0, z: 0, yaw: 38 },
          { do: 'jug', at: [0.5, 0.7], pose: 'pour', x: 8, up: 26, z: -34, yaw: 76, land: [0, -8] },
          { do: 'foam', at: [0.51, 0.87], from: 'jug' },
          { do: 'art', at: [0.67, 0.89], shape: 'leaf' },
          { do: 'jug', at: [0.88, 0.99], pose: 'pour', x: 40, up: 60, z: -260, yaw: 76, land: [0, 20] },
          { do: 'tilt', at: [0.87, 0.94], to: 0.5 }
        ]
      },
      {
        title: 'Подача', seconds: 3.6,
        text: 'Поставь бокал на блюдце ручкой к гостю и сразу подавай.',
        alt: 'Высокий бокал латте с листом на пенке стоит на блюдце.',
        metric: { of: 'total', unit: 'мл', label: 'итого в бокале' },
        actions: [
          { do: 'serve', at: [0, 0.6] },
          { do: 'view', at: [0.08, 0.76], to: 'serve' },
          { do: 'steam', at: [0.5, 1] }
        ]
      }
    ],
    tech: {
      rows: [['Эспрессо', 'coffee', 'мл'], ['Молоко в питчер', 'milkIn', 'мл'], ['Молоко в бокале', 'milk', 'мл'], ['Пена', 'foam', 'мл']],
      order: ['Приготовь эспрессо в бокал', 'Взбей молоко, пены немного', 'Влей молоко тонкой струёй', 'Поставь на блюдце и подай'],
      heat: 'Молоко 60-65 °C',
      dish: 'Высокий бокал 300 мл с ручкой и блюдце',
      say: 'Ваш латте. Он мягче капучино: молока больше, пены меньше.',
      errors: [
        ['Пены как в капучино', 'Для латте хватает 30 мл: меньше держи трубку у поверхности'],
        ['Молоко влито рывком', 'Лей тонкой струёй, иначе напиток выплеснется из узкого бокала'],
        ['Молоко горячее 65 °C', 'Останови пар на 60-65 °C']
      ]
    }
  },

  {
    id: 'americano',
    name: 'Американо', topic: 'americano',
    sizes: [300], size: 300,
    scene: { color: '#0E3F3D', plane: '#0A302F', ink: '#F0DDBD', mark: '#F6B765' },
    about: 'Горячая вода и эспрессо поверх неё',
    vessel: 'mug', model: 'black', saucer: false,
    parts: [
      { id: 'water', material: 'water', name: 'Вода' },
      { id: 'espresso', material: 'coffee', name: 'Эспрессо' }
    ],
    recipe: { 300: { coffee: 40, water: 200, total: 240 } },
    views: {
      brew:  { x: 10, y: 86, z: 0, zoom: 0.88, pitch: 13, cut: 0, table: 62 },
      serve: { x: 10, y: 46, z: 4, zoom: 1.04, pitch: 34, cut: 1, table: 70 },
      parts: { x: -4, y: 48, z: 0, zoom: 0.94, pitch: 13, cut: 0, table: 62 }
    },
    intro: { seconds: 1.3, actions: [{ do: 'view', at: [0, 1], to: 'brew' }, { do: 'empty', at: [0.15, 1] }] },
    steps: [
      {
        title: 'Горячая вода', seconds: 4.6,
        text: 'Сначала налей в кружку 200 мл горячей воды.',
        alt: 'Из крана кофемашины в прямую кружку в разрезе льётся {water} мл горячей воды.',
        metric: { of: 'water', unit: 'мл', label: 'воды в кружке' },
        actions: [
          { do: 'tool', at: [0, 0.2], tool: 'tap', to: 'in' },
          { do: 'mark', at: [0.14, 0.24], sum: ['water'] },
          { do: 'pour', at: [0.18, 0.92], part: 'water', from: 'tap' },
          { do: 'slosh', at: [0.82, 1], power: 0.7 }
        ]
      },
      {
        title: 'Эспрессо', seconds: 5.6,
        text: 'Приготовь эспрессо прямо на воду. Сверху останется крема.',
        alt: 'Рожок наливает {coffee} мл эспрессо на воду. Тёмные облака опускаются и смешиваются с водой, сверху остаётся крема.',
        metric: { of: 'coffee', unit: 'мл', label: 'эспрессо в кружке' },
        actions: [
          { do: 'tool', at: [0, 0.16], tool: 'tap', to: 'out' },
          { do: 'tool', at: [0.08, 0.26], tool: 'head', to: 'in' },
          { do: 'mark', at: [0.14, 0.26], sum: ['water', 'coffee'] },
          { do: 'pour', at: [0.24, 0.84], part: 'coffee', from: 'head' },
          { do: 'crema', at: [0.34, 0.9] },
          { do: 'mix', at: [0.27, 1], settle: [0.62, 1] },
          { do: 'slosh', at: [0.8, 1], power: 0.3 }
        ]
      },
      {
        title: 'Подача', seconds: 3.4,
        text: 'Подавай сразу, пока крема ровная. Молоко предложи отдельно.',
        alt: 'Прямая светлая кружка с чёрным американо и тонкой кремой, над ней пар.',
        metric: { of: 'total', unit: 'мл', label: 'итого в кружке' },
        actions: [
          { do: 'mark', at: [0, 0.1], off: true },
          { do: 'tool', at: [0, 0.3], tool: 'head', to: 'out' },
          { do: 'view', at: [0.12, 0.76], to: 'serve' },
          { do: 'steam', at: [0.5, 1] }
        ]
      }
    ],
    tech: {
      rows: [['Горячая вода', 'water', 'мл'], ['Эспрессо', 'coffee', 'мл']],
      order: ['Налей горячую воду', 'Приготовь эспрессо на воду', 'Сразу подай'],
      heat: 'Горячая вода из кофемашины. Градусы указаны в правилах вашей кофейни',
      dish: 'Прямая кружка 300 мл',
      say: 'Ваш американо, он горячий. Добавить молоко отдельно?',
      errors: [
        ['Эспрессо налит раньше воды', 'Сначала вода: струя сверху разбивает крему'],
        ['Кружка залита до края', 'Воды ровно 200 мл, место сверху нужно, чтобы донести напиток'],
        ['Напиток постоял на баре', 'Отдавай сразу, крема держится недолго']
      ]
    }
  },

  {
    id: 'ice',
    name: 'Айс-латте', topic: 'ice',
    sizes: [400], size: 400,
    scene: { color: '#7B3A2A', plane: '#682E20', ink: '#F0DDBD', mark: '#F6B765' },
    about: 'Лёд, холодное молоко и слой эспрессо',
    vessel: 'tumbler', jug: 'jug', model: 'layers', saucer: false, straw: true,
    parts: [
      { id: 'ice', material: 'ice', name: 'Лёд', unit: 'г' },
      { id: 'milk', material: 'milk', name: 'Молоко' },
      { id: 'espresso', material: 'coffee', name: 'Эспрессо' }
    ],
    recipe: { 400: { ice: 120, milk: 180, coffee: 40, total: 340 } },
    views: {
      brew:  { x: 4, y: 84, z: 0, zoom: 0.98, pitch: 13, cut: 0, table: 62 },
      pour:  { x: 12, y: 118, z: 0, zoom: 0.68, pitch: 13, cut: 0, table: 70 },
      shot:  { x: 6, y: 104, z: 0, zoom: 0.82, pitch: 13, cut: 0, table: 66 },
      serve: { x: 3, y: 82, z: 4, zoom: 1.0, pitch: 17, cut: 1, table: 68 },
      parts: { x: -6, y: 66, z: 0, zoom: 0.9, pitch: 13, cut: 0, table: 62 }
    },
    intro: { seconds: 1.3, actions: [{ do: 'view', at: [0, 1], to: 'brew' }, { do: 'empty', at: [0.15, 1] }] },
    steps: [
      {
        title: 'Лёд', seconds: 3.6,
        text: 'Отмерь лёд на весах и положи в прозрачный стакан.',
        alt: 'В прозрачный стакан в разрезе один за другим падают кубики льда, всего {ice} г.',
        metric: { of: 'ice', unit: 'г', label: 'льда в стакане' },
        actions: [{ do: 'ice', at: [0.04, 0.96] }]
      },
      {
        title: 'Холодное молоко', seconds: 5,
        text: 'Налей молоко из холодильника. Греть и взбивать его не нужно.',
        alt: 'Из питчера в стакан со льдом льётся {milk} мл холодного молока, кубики всплывают.',
        metric: { of: 'milk', unit: 'мл', label: 'молока в стакане' },
        actions: [
          { do: 'view', at: [0, 0.24], to: 'pour' },
          { do: 'move', at: [0, 0.24], x: -17, z: 0 },
          { do: 'jug', at: [0.03, 0.28], pose: 'pour', x: -10, up: 24, z: 0, land: [-19, 2] },
          { do: 'tilt', at: [0.14, 0.31], to: 1 },
          { do: 'pour', at: [0.3, 0.84], part: 'milk', from: 'jug' },
          { do: 'tilt', at: [0.82, 0.9], to: 0.6 },
          { do: 'jug', at: [0.87, 1], pose: 'pour', x: 26, up: 260, z: 0 },
          { do: 'slosh', at: [0.82, 1], power: 0.6 }
        ]
      },
      {
        title: 'Эспрессо сверху', seconds: 6.4,
        text: 'Лей эспрессо медленно, прямо на лёд. Он ляжет слоем поверх молока.',
        alt: 'Из маленького питчера на лёд медленно льётся {coffee} мл эспрессо. Он остаётся сверху и тонкими нитями опускается в молоко.',
        metric: { of: 'coffee', unit: 'мл', label: 'эспрессо в стакане' },
        actions: [
          { do: 'view', at: [0, 0.22], to: 'shot' },
          { do: 'swap', at: [0, 0.01], jug: 'shot', fill: { coffee: 'coffee' } },
          { do: 'jug', at: [0.01, 0.22], pose: 'pour', x: -8, up: 20, z: 0, land: [-13, 2] },
          { do: 'tilt', at: [0.12, 0.26], to: 1 },
          { do: 'pour', at: [0.25, 0.82], part: 'coffee', from: 'jug', thin: 0.55 },
          { do: 'mix', at: [0.27, 1], settle: [0.7, 1] },
          { do: 'crema', at: [0.3, 0.8] },
          { do: 'tilt', at: [0.8, 0.88], to: 0.6 },
          { do: 'jug', at: [0.85, 1], pose: 'pour', x: 26, up: 260, z: 0 }
        ]
      },
      {
        title: 'Подача', seconds: 3.4,
        text: 'Поставь трубочку и скажи гостю, что напиток нужно перемешать.',
        alt: 'Прозрачный стакан айс-латте: снизу белое молоко, сверху тёмный эспрессо, видны лёд и трубочка.',
        metric: { of: 'total', unit: 'мл', label: 'итого со льдом' },
        actions: [
          { do: 'view', at: [0, 0.6], to: 'serve' },
          { do: 'move', at: [0, 0.55], x: 0, z: 0 },
          { do: 'tool', at: [0.45, 0.9], tool: 'straw', to: 'in' }
        ]
      }
    ],
    tech: {
      rows: [['Лёд', 'ice', 'г'], ['Молоко холодное', 'milk', 'мл'], ['Эспрессо', 'coffee', 'мл']],
      totalNote: 'со льдом',
      order: ['Отмерь лёд', 'Налей холодное молоко', 'Медленно влей эспрессо на лёд', 'Поставь трубочку и подай'],
      heat: 'Молоко холодное, из холодильника',
      dish: 'Прозрачный стакан 400 мл и трубочка',
      say: 'Ваш айс-латте. Перемешайте трубочкой перед первым глотком.',
      errors: [
        ['Эспрессо налит раньше молока', 'Сначала молоко: эспрессо сверху даёт ровный слой'],
        ['Эспрессо вылит одним махом', 'Лей медленно на лёд, иначе слои сразу смешаются'],
        ['Лёд положен на глаз', 'Взвесь 120 г: лишний лёд вытеснит молоко']
      ]
    }
  },

  {
    id: 'matcha',
    name: 'Матча-латте', topic: 'matcha',
    sizes: [300], size: 300,
    scene: { color: '#7F9B4A', plane: '#6C8739', ink: '#1F1A14', mark: '#1F1A14' },
    about: 'Зелёная матча с молоком, без эспрессо',
    vessel: 'bowl', jug: 'jug', base: 'water', palette: 'matcha', art: 'tulip', saucer: false,
    temperature: { start: 5, target: 63, min: 60, max: 65, label: '60-65 °C' },
    parts: [
      { id: 'matcha', material: 'coffee', name: 'Матча и вода' },
      { id: 'milk', material: 'milk', name: 'Молоко' },
      { id: 'foam', material: 'foam', name: 'Пена' }
    ],
    recipe: { 300: { matcha: 3, water: 40, milkIn: 190, milk: 180, foam: 30, total: 250 } },
    views: {
      brew:  { x: 4, y: 58, z: 0, zoom: 1.0, pitch: 13, cut: 0, table: 68 },
      steam: { x: -2, y: 70, z: 0, zoom: 0.82, pitch: 13, cut: 0, table: 92 },
      pour:  { x: 5, y: 78, z: 0, zoom: 0.68, pitch: 13, cut: 0, table: 70 },
      top:   { x: 0, y: 52, z: 0, zoom: 1.2, pitch: 90, cut: 1, table: 64 },
      serve: { x: 0, y: 28, z: 2, zoom: 1.12, pitch: 38, cut: 1, table: 68 },
      parts: { x: -16, y: 32, z: 0, zoom: 0.84, pitch: 13, cut: 0, table: 68 }
    },
    intro: { seconds: 1.3, actions: [{ do: 'view', at: [0, 1], to: 'brew' }, { do: 'empty', at: [0.15, 1] }] },
    steps: [
      {
        title: 'Матча и вода', seconds: 5.4,
        text: 'Насыпь 3 г матчи и налей 40 мл горячей воды. Кипяток не подходит.',
        alt: 'Бамбуковая ложка сыплет в пиалу {matcha} г зелёного порошка. Потом льётся {water} мл горячей воды.',
        metric: { of: 'coffee', unit: 'мл', label: 'воды на 3 г матчи' },
        actions: [
          { do: 'powder', at: [0, 0.5] },
          { do: 'tool', at: [0.42, 0.6], tool: 'tap', to: 'in' },
          { do: 'mark', at: [0.5, 0.6], sum: ['coffee'] },
          { do: 'pour', at: [0.58, 0.94], part: 'coffee', from: 'tap' },
          { do: 'slosh', at: [0.88, 1], power: 0.3 }
        ]
      },
      {
        title: 'Взбей матчу', seconds: 5,
        text: 'Работай венчиком быстро, от себя и к себе, пока не исчезнут комочки.',
        alt: 'Бамбуковый венчик быстро ходит в пиале. Комочки исчезают, матча становится гладкой и покрывается мелкой пеной.',
        metric: { of: 'smooth', unit: '%', label: 'матчи размешано' },
        actions: [
          { do: 'mark', at: [0, 0.08], off: true },
          { do: 'tool', at: [0, 0.14], tool: 'tap', to: 'out' },
          { do: 'tool', at: [0.08, 0.24], tool: 'whisk', to: 'in' },
          { do: 'whip', at: [0.22, 0.86] },
          { do: 'crema', at: [0.4, 0.86] },
          { do: 'tool', at: [0.86, 1], tool: 'whisk', to: 'out' }
        ]
      },
      {
        title: 'Взбей молоко', seconds: 5.2,
        text: 'Взбивай до 60-65 °C. Пены нужно немного, как для латте.',
        alt: 'Пиала отходит назад. В питчере {milkIn} мл молока, паровая трубка греет его до рабочей зоны.',
        metric: { of: 'temp', unit: '°C', label: '{milkIn} мл молока в питчере' },
        actions: [
          { do: 'view', at: [0, 0.28], to: 'steam' },
          { do: 'move', at: [0.03, 0.27], x: -38, z: -52 },
          { do: 'jug', at: [0.06, 0.3], pose: 'stand', x: 20, z: 4 },
          { do: 'tool', at: [0.24, 0.4], tool: 'wand', to: 'in' },
          { do: 'froth', at: [0.38, 0.95] }
        ]
      },
      {
        title: 'Влей молоко', seconds: 9,
        text: 'Лей в центр. Под конец опусти носик и выложи пену волнами.',
        alt: 'Молоко льётся в зелёную матчу, она светлеет. Сверху видно, как ложатся волны белой пены.',
        metric: { of: ['milk', 'foam'], unit: 'мл', label: 'молока и пены в пиале' },
        actions: [
          { do: 'tool', at: [0, 0.09], tool: 'wand', to: 'out' },
          { do: 'view', at: [0.02, 0.16], to: 'pour' },
          { do: 'move', at: [0.02, 0.16], x: -17, z: 0 },
          { do: 'jug', at: [0.05, 0.18], pose: 'pour', x: -5, up: 39, z: 0, land: [-17, 0] },
          { do: 'tilt', at: [0.1, 0.2], to: 1 },
          { do: 'mark', at: [0.14, 0.2], sum: ['coffee', 'milk'] },
          { do: 'pour', at: [0.19, 0.5], part: 'milk', from: 'jug' },
          { do: 'mix', at: [0.2, 0.62], settle: [0.4, 0.62] },
          { do: 'close', at: [0.5, 0.56] },
          { do: 'mark', at: [0.5, 0.55], off: true },
          { do: 'view', at: [0.5, 0.7], to: 'top', late: true },
          { do: 'move', at: [0.5, 0.7], x: 0, z: 0 },
          { do: 'jug', at: [0.5, 0.7], pose: 'pour', x: 9, up: 30, z: -40, yaw: 76, land: [0, -10] },
          { do: 'foam', at: [0.51, 0.87], from: 'jug' },
          { do: 'art', at: [0.67, 0.89], shape: 'tulip' },
          { do: 'jug', at: [0.88, 0.99], pose: 'pour', x: 40, up: 60, z: -260, yaw: 76, land: [0, 26] },
          { do: 'tilt', at: [0.87, 0.94], to: 0.5 }
        ]
      },
      {
        title: 'Подача', seconds: 3.4,
        text: 'Подавай сразу, пока цвет ровный. Пиалу ставь двумя руками.',
        alt: 'Тёмная пиала со светло-зелёной матчей и белым рисунком из пены, над ней пар.',
        metric: { of: 'total', unit: 'мл', label: 'итого в пиале' },
        actions: [
          { do: 'view', at: [0.04, 0.7], to: 'serve' },
          { do: 'steam', at: [0.5, 1] }
        ]
      }
    ],
    tech: {
      rows: [['Матча', 'matcha', 'г'], ['Горячая вода', 'water', 'мл'], ['Молоко в питчер', 'milkIn', 'мл'], ['Молоко в пиале', 'milk', 'мл'], ['Пена', 'foam', 'мл']],
      order: ['Насыпь матчу и налей воду', 'Взбей венчиком до гладкости', 'Взбей молоко', 'Влей молоко и выложи пену', 'Подай'],
      heat: 'Вода горячая, но не кипяток. Молоко 60-65 °C',
      dish: 'Пиала 300 мл',
      say: 'Ваш матча-латте. Кофе в нём нет, но кофеин есть.',
      errors: [
        ['В напитке комочки', 'Взбивай матчу с водой до гладкости и только потом лей молоко'],
        ['Матча залита кипятком', 'Дай воде остыть: от кипятка напиток горчит'],
        ['Молоко горячее 65 °C', 'Останови пар на 60-65 °C']
      ]
    }
  }]
};
