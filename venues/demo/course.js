/* Программа: темы, дни, проверка наставником, правила тестов и экзамена. */
VENUE.course = {
  rules: {
    lessonQuestions: 8, lessonPass: 7,
    repeatDays: [1, 3, 7],
    stuckDays: 3, stuckFails: 2
  },
  exam: { questions: 20, perTopic: 2, minutes: 20, pass: 90 },

  // тема = откуда вопрос, по ней считаются слабые места
  topics: [
    { id: 'service', title: 'Сервис' },
    { id: 'americano', title: 'Американо' },
    { id: 'cappuccino', title: 'Капучино' },
    { id: 'latte', title: 'Латте' },
    { id: 'ice', title: 'Айс-латте' },
    { id: 'matcha', title: 'Матча-латте' },
    { id: 'cash', title: 'Касса' },
    { id: 'clean', title: 'Чистота и ситуации' }
  ],

  days: [
    { title: 'Первая смена', steps: [
      { id: 'first', type: 'lesson' }, { id: 'service', type: 'lesson' }, { id: 'americano', type: 'drink' }
    ] },
    { title: 'Горячее молоко', steps: [
      { id: 'cappuccino', type: 'drink' }, { id: 'latte', type: 'drink' }, { id: 'show-cappuccino', type: 'practice' }
    ] },
    { title: 'Лёд и матча', steps: [
      { id: 'ice', type: 'drink' }, { id: 'matcha', type: 'drink' }, { id: 'show-ice', type: 'practice' }
    ] },
    { title: 'Касса и порядок', steps: [
      { id: 'cash', type: 'lesson' }, { id: 'clean', type: 'lesson' }, { id: 'cases', type: 'lesson' }
    ] },
    { title: 'Проверка', steps: [
      { id: 'review', type: 'review', title: 'Повторение ошибок' }, { id: 'exam', type: 'exam', title: 'Экзамен' }
    ] }
  ],

  // ref ведёт к шагу, который нужно повторить, если пункт не получился
  practices: [
    { id: 'show-cappuccino', drink: 'cappuccino', title: 'Покажи наставнику: капучино',
      task: 'Приготовь капучино 300 мл при наставнике',
      checks: [
        { text: 'Эспрессо 40 мл прямо в чашку', ref: 'step:cappuccino:1' },
        { text: 'Налито 170 мл молока в питчер', ref: 'step:cappuccino:2' },
        { text: 'Молоко нагрето до 60-65 °C, пена гладкая', ref: 'step:cappuccino:2' },
        { text: 'Молоко влито ровной струёй в центр', ref: 'step:cappuccino:3' },
        { text: 'На пенке читается рисунок', ref: 'step:cappuccino:4' },
        { text: 'Чашка на блюдце, напиток отдан сразу', ref: 'step:cappuccino:5' }
      ] },
    { id: 'show-ice', drink: 'ice', title: 'Покажи наставнику: айс-латте',
      task: 'Приготовь айс-латте 400 мл при наставнике',
      checks: [
        { text: 'Отмерено 120 г льда', ref: 'step:ice:1' },
        { text: 'Налито 180 мл холодного молока', ref: 'step:ice:2' },
        { text: 'Эспрессо 40 мл влит медленно, поверх льда', ref: 'step:ice:3' },
        { text: 'Слои видны через стекло', ref: 'step:ice:3' },
        { text: 'Трубочка на месте, гостю сказано перемешать', ref: 'step:ice:4' }
      ] }
  ]
};
