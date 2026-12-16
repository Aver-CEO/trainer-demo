/* Команда для экрана руководителя. Настоящий сотрудник один: это прогресс с
   этого устройства, приложение добавляет его само. Остальные вымышлены и
   помечены словом «пример». Их состояние описано теми же полями, что и у
   настоящего, поэтому проценты, ошибки и статусы считает одна программа.
   daysAgo - сколько дней назад; wrong - сколько раз ошибались в вопросе;
   open - ошибки, которые ещё ждут повторения; fails - неудачные проверки урока. */
VENUE.team = [
  { id: 'anya', name: 'Аня', daysAgo: 1,
    done: ['first', 'service', 'americano', 'cappuccino', 'latte', 'ice', 'matcha', 'cash', 'clean', 'cases', 'review'],
    practice: { 'show-cappuccino': { status: 'passed', daysAgo: 8 }, 'show-ice': { status: 'passed', daysAgo: 6 } },
    wrong: { p2: 2, l1: 2, k6: 1, c7: 1, m2: 1 }, open: ['l1'],
    exam: [{ daysAgo: 3, percent: 80, wrong: ['p2', 'l1', 'k6', 'c7'] }, { daysAgo: 1, percent: 95, wrong: ['l1'] }] },
  { id: 'timur', name: 'Тимур', daysAgo: 0,
    done: ['first', 'service', 'americano', 'cappuccino', 'latte'],
    practice: { 'show-cappuccino': { status: 'ready', daysAgo: 0 } },
    wrong: { p2: 1, p4: 1, l1: 2, s7: 1 }, open: ['p4', 'l1'], exam: [] },
  { id: 'lera', name: 'Лера', daysAgo: 5,
    done: ['first', 'service', 'americano'], fails: { cappuccino: 3 },
    practice: {},
    wrong: { p1: 2, p2: 3, p5: 2, p7: 1, a7: 1, s10: 1 }, open: ['p1', 'p2', 'p5', 'p7'], exam: [] }
];
