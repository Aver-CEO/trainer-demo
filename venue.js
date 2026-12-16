/* Подключение заведения. Новая кофейня = новая папка в venues и её имя в одной
   строке index.html: <script src="venue.js" data-venue="demo"></script> */
window.VENUE = { id: document.currentScript.getAttribute('data-venue') };
['brand', 'drinks', 'lessons', 'questions', 'course', 'team'].forEach(function (f) {
  document.write('<script src="venues/' + window.VENUE.id + '/' + f + '.js"><\/script>');
});
