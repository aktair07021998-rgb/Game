# Earth Map Prototype 0.0.3

Відкрийте client/index.html у браузері (завантажити raw-файл із приватного GitHub). Зовнішні залежності відсутні.

Джерела: Natural Earth, публічне надбання, 1:110m.
- https://www.naturalearthdata.com/downloads/110m-cultural-vectors/
- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson
- https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_populated_places.geojson
- https://www.naturalearthdata.com/about/disputed-boundaries-policy/

Перетворення: рівнопроміжна циліндрична проєкція x=5*(lon+180), y=5*(90-lat), SVG-полігони з отворами (evenodd). Дані запаковано в HTML. 177 територій/об'єктів (не кількість суверенних держав), 171 столиць, які мають відповідний ID території. Антарктида — окремий материк. Ігрові провінції не визначені. Межі de facto джерела та його спрощення не є міжнародно-правовою позицією. Це не карта поточної лінії фронту. Остаточна політика кордонів і деталізація потребують погодження.

Перевірка даних: 177 унікальних ADM0_A3, відсутність NaN у шляхах, Київ та Варшава присутні. Браузерна перевірка та реальний телефон — попереду. main не змінюється.