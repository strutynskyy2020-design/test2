/* ==========================================================
   VPDK BONUS 2.0 — промти для генерації картинок гри.
   Кожна картинка = слот: файл assets/<папка>/<назва>.png (або .webp / .jpg).
   Гра сама підхоплює файл, щойно він зʼявиться в папці; поки файлу немає — малює власну SVG.
   Сторінка зі статусом і кнопками «Копіювати»: assets/index.html
   ========================================================== */
window.ASSET_PROMPTS = (function () {
  // Спільний стиль — однаковий для всіх картинок, щоб усе виглядало як одна гра
  const STYLE = 'stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition';
  const ALPHA = 'isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene';
  const NEG = 'no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image';
  function join() { return Array.prototype.slice.call(arguments).filter(Boolean).join(', ') + '.'; }

  /* ---------- Аватарки ---------- */
  const AV_BASE = 'square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading';
  const AV_BG = 'plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle';
  const AVATARS = [
    'young woman with long wavy chestnut hair, mint call-center headset with a small gold microphone, cream knit sweater',
    'man in his thirties with short dark hair and a neatly trimmed beard, black headset, navy hoodie',
    'woman in her forties with a short silver bob and round glasses, burgundy blazer over a white top',
    'young man with curly black hair and a cheerful grin, bright orange t-shirt, headset resting around his neck',
    'woman with a blonde high ponytail and light freckles, teal blouse, headset with a gold microphone',
    'man in his fifties, bald with grey stubble and a warm smile, olive cardigan over a light shirt',
    'woman with dark skin and voluminous natural afro hair, gold hoop earrings, sunny yellow top',
    'man with red hair in a side part and rectangular glasses, green polo shirt',
    'woman with straight black hair in a high bun, violet blazer, sleek headset',
    'man with wavy blond hair, denim jacket over a white t-shirt',
    'woman with an auburn pixie cut and small stud earrings, navy-and-white striped sweater',
    'man with a neat black undercut, light grey turtleneck, a single wireless earbud',
    'woman in her thirties with a long brown braid over one shoulder, mustard cardigan, headset',
    'young man with curly brown hair and rosy cheeks, red plaid shirt',
    'woman with long platinum straight hair, black leather jacket, headset with a glowing gold ring',
    'man with dark skin and a short fade haircut, crisp white shirt, calm confident smile',
    'woman in her fifties with grey curly hair and reading glasses, lilac scarf',
    'young man with messy dark hair, green hoodie, chunky gaming-style headset',
    'woman with copper-red curly hair, emerald top, thin gold necklace',
    'man with a black beard and a man bun, burgundy sweater, headset',
    'woman with a short black bob and straight bangs, cyan jacket, headset',
    'man with a blond crew cut and glasses, navy blazer, broad smile',
    'woman with dark wavy shoulder-length hair, coral blouse, headset with microphone',
    'man in his forties with salt-and-pepper hair, light blue shirt with rolled sleeves, confident grin',
  ];

  /* ---------- Рамки аватарок ---------- */
  const FR_BASE = 'ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas';
  const FRAMES = [
    ['frame-steel', 'Сталева (звичайна)', 'brushed steel ring with rivets and four small ice-blue gems at top, bottom, left and right, simple and clean, common rarity'],
    ['frame-emerald', 'Смарагдова (рідкісна)', 'polished silver ring inlaid with green emerald gems and fine leaf engravings, soft green glow'],
    ['frame-violet', 'Аметистова (епічна)', 'dark gold ring set with purple amethyst crystals and arcane rune engravings, magical purple glow'],
    ['frame-gold', 'Золота (епічна)', 'heavy polished gold ring with a laurel wreath, red ruby gems and a small crown at the top, warm golden glow'],
    ['frame-fire', 'Вогняна (епічна)', 'blackened metal ring wrapped in stylized orange and yellow flames, glowing embers and sparks'],
    ['frame-diamond', 'Діамантова (легендарна)', 'icy platinum ring with large faceted blue diamonds, small feathered silver wings on the left and right sides, frost sparkles'],
    ['frame-champion', 'Чемпіонська (легендарна)', 'gold and royal-purple ring with a laurel wreath, a blank ribbon banner at the bottom, a golden star at the top, radiant glory rays'],
    ['frame-legend', 'Легендарна (міфічна)', 'magenta and gold ring with majestic phoenix wings spreading to both sides, a jeweled crown at the top, glowing pink aura and sparkles, mythic rarity'],
  ];

  /* ---------- Емблеми ліг ---------- */
  const RK_BASE = 'league rank emblem badge for a competitive mobile game, front view, perfectly symmetrical heraldic shield, small gem at the top point';
  const RANKS = [
    ['rank-bronze', 'Бронза', 'bronze shield with warm copper tones, a single chevron in the center, simple'],
    ['rank-silver', 'Срібло', 'polished silver shield with cool steel tones, two stacked chevrons in the center'],
    ['rank-gold', 'Золото', 'shiny gold shield, a bold five-pointed white star in the center'],
    ['rank-platinum', 'Платина', 'teal-platinum shield with a white star and two small stars below it, laurel leaves on the sides'],
    ['rank-diamond', 'Діамант', 'sapphire-blue crystal shield with a big faceted white diamond in the center, feathered silver wings on both sides'],
    ['rank-legend', 'Легенда', 'magenta and gold shield with a white crown in the center, large golden wings on both sides, glowing pink flame aura'],
  ];

  /* ---------- Призи аукціону ---------- */
  const PZ_BASE = 'game reward item icon, single object, three-quarters view, slightly floating';
  const PRIZES = [
    ['break10', '+10 хв перерви (звичайний)', 'a small cup of coffee with latte art and gentle steam, tiny cookie on the saucer'],
    ['break15', '+15 хв перерви (звичайний)', 'a glass cup of green tea with a lemon slice and a small macaron, soft steam'],
    ['break20', '+20 хв перерви (рідкісний)', 'a tall glass of orange juice with a striped straw next to a golden croissant'],
    ['break30', '+30 хв перерви (рідкісний)', 'a cozy plush armchair with a soft pillow and a fluffy blanket'],
    ['break45', '+45 хв перерви (епічний)', 'a sun lounger under a striped beach umbrella with a cold drink, warm sunny glow'],
    ['break60', '+60 хв перерви (легендарний)', 'a tiny tropical island with a palm tree, turquoise water and a hammock, golden legendary glow'],
    ['exchange', 'Обмін досвідом (епічний)', 'two friendly cartoon hands doing a high five with sparkles, one with a headset bracelet, teamwork feeling'],
    ['fixed_dayoff', 'Місяць без змін вихідного (легендарний)', 'a desk calendar with a big golden padlock and a shining star, stability and calm'],
    ['no_late', 'Місяць без змін до 20:00 (легендарний)', 'a crescent moon resting on a cozy cloud next to a vintage alarm clock, evening calm, golden glow'],
    ['title', 'Звання «Команда місяця» (міфічний)', 'a majestic golden trophy cup with a laurel wreath and embedded gems, radiant rays'],
  ];

  /* ---------- Маршрут експедиції ---------- */
  const PL_BASE = 'space map node icon for a game season journey, single celestial object, slight three-quarters view, glowing outline';
  const PLANETS = [
    ['orbit', 'Орбіта (старт)', 'a friendly blue and green Earth-like planet with a thin orbit ring and a tiny launch pad'],
    ['moon', 'Місяць', 'a grey cratered moon with soft blue highlights and a tiny flag'],
    ['alpha', 'Станція Альфа', 'a futuristic space station with solar panel wings, a central ring and warm golden lights'],
    ['mars', 'Марс', 'a red rocky planet with canyons, dust storms and a small flag on top'],
    ['belt', 'Пояс астероїдів', 'a cluster of floating asteroids with glowing cyan crystals'],
    ['jupiter', 'Юпітер', 'a giant striped orange and cream gas planet with a big swirling storm'],
    ['saturn', 'Сатурн (фініш)', 'a golden ringed planet with a radiant glow and sparkles, final destination feeling'],
  ];

  /* ---------- Режими, скриня, корабель ---------- */
  const TILES = [
    ['tiles/expedition', 'Картка «Експедиція»', 'wide 4:3 key art for a game mode card: a cartoon rocket flying past a ringed orange planet, small stars and asteroids around', '1024×768'],
    ['tiles/city', 'Картка «Місто»', 'wide 4:3 key art for a game mode card: a cozy isometric mini city block with red-roof houses, a small café, trees and a tiny street with one car', '1024×768'],
    ['tiles/auction', 'Картка «Аукціон»', 'wide 4:3 key art for a game mode card: a golden auction gavel above a pile of gold coins and a glowing gift box', '1024×768'],
    ['ui/chest-closed', 'Скриня закрита', 'a closed wooden treasure chest with gold trims and a glowing purple gem lock, three-quarters view', '1024×1024'],
    ['ui/chest-open', 'Скриня відкрита', 'an open wooden treasure chest with gold trims overflowing with gold coins, a beam of warm light shooting up from inside, sparkles', '1024×1024'],
    ['ui/ship', 'Корабель команди', 'a small cartoon rocket ship in side view pointing to the right, white hull with gold trim, red fins, round cyan window, small flame at the back', '1024×1024'],
  ];

  /* ---------- Новорічна тема ---------- */
  const NY = [
    ['frames/frame-winter', 'Рамка «Новорічна» (сезонна)', 'frosted silver-blue ice ring with fresh snow lying on its top, holly leaves with red berries on the left and right, a thin string of warm glowing lights wrapped around the ring, a small golden star at the top, festive winter sparkles', '1024×1024'],
    ['ui/gift-closed', 'Подарунок закритий', 'a closed glossy red New Year gift box with a wide gold satin ribbon and a big gold bow on top, a little fresh snow on the lid, three-quarters view', '1024×1024'],
    ['ui/gift-open', 'Подарунок відкритий', 'the same glossy red gift box with gold ribbon, its lid with the gold bow popped open and floating above, a beam of warm golden light and sparkling stars bursting out from inside', '1024×1024'],
    ['theme/ny-tree', 'Ялинка для Головної', 'vertical 4:5 image of a tall decorated Christmas fir tree, straight front view, perfectly symmetrical cone shape, a glowing golden star on the top, red, gold and ice-blue glass baubles, warm string lights, fresh snow on the branch tips, a few small wrapped gifts at the base', '1024×1280'],
  ];

  /* ---------- Будівлі міста ----------
     Файл: buildings/<тип>-<рівень>. Тип — як у city.js. */
  const BLD_BASE = 'single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas';
  const BLD_CUT = 'isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene';
  const BED_CUT = 'isolated on a fully transparent background (PNG with alpha channel), it has only its own thin diamond-shaped isometric ground patch, no road, no cast shadow, nothing around it';
  const BLD_NEG = NEG + ', no people, no vehicles, no smoke';
  // [тип, назва, [опис кожного рівня], власний клаптик землі?]
  const CITY_INCOME = [
    ['house', 'Будинок', [
      'a tiny cozy one-floor cottage, cream walls, steep red tiled gable roof, wooden front door, warm windows, a round attic window, a small green bush by the corner',
      'a cozy two-floor cottage, cream walls, red tiled gable roof with a brick chimney, wooden door with a small porch, flower boxes under the windows, two bushes',
      'a grand family house, two floors, cream walls, red tiled roof with a brick chimney and a small golden flag, a side wing with a white garage and a roof terrace with white railing, flower boxes, neat bushes']],
    ['garden', 'Сад', [
      'a square wooden raised garden bed with neat rows of fresh green sprouts in rich dark soil',
      'a square wooden raised garden bed full of tall bright blooming sunflowers',
      'a lush little orchard: three apple trees full of red apples, green grass, a white picket fence and a wooden crate of apples'], true],
    ['workshop', 'Майстерня', [
      'a small wooden craft workshop with a slate-blue gable roof, a rolling garage door, a golden gear emblem on the gable, a wooden crate outside',
      'a red brick workshop with a slate-blue roof, a tall brick chimney, a rolling garage door, large windows, a golden gear emblem',
      'a thriving red brick factory with a sawtooth slate roof, a red-and-white striped chimney, a silver storage tank beside it, big windows, golden accents']],
    ['market', 'Ринок', [
      'a wooden market stall with a red-and-white striped canopy, crates full of apples, oranges and green vegetables on the counter',
      'a one-floor white shop with a flat roof, a large display window, a red-and-white striped awning, a glass door, a blank golden signboard with a white star on the roof',
      'a two-floor white shopping arcade with many windows, a long red-and-white striped awning, a blank golden signboard with a star on top, two small colorful flags on the roof']],
    ['greenhouse', 'Теплиця', [
      'a small glass greenhouse with a low stone base, white frames and a glass gable roof, young green plants visible inside',
      'a wide glass greenhouse with a stone base and white frames, bushy plants with ripe red tomatoes visible through the glass',
      'a large luxurious glass greenhouse full of strawberries and tomatoes, a golden star finial on the roof, a blue water tank and a small flower box beside it']],
    ['mine', 'Шахта', [
      'a small rocky hill with a mine entrance framed by wooden beams, warm lantern glow inside the tunnel, short rail tracks coming out',
      'a rocky hill mine with a wooden-beam entrance, a wooden headframe tower with a pulley wheel, a metal minecart full of coal on short rails',
      'a rich crystal mine: a rocky hill with glowing cyan and violet crystals, a wooden headframe tower, a minecart filled with gold nuggets, warm glow in the entrance']],
  ];
  const CITY_SPECIAL = [
    ['cafe', 'Кавʼярня', [
      'a tiny pink cafe kiosk with a flat roof, a brown-and-cream striped awning and a big white coffee cup sculpture on the roof',
      'a cozy pink cafe with a brown gable roof, a brown-and-cream striped awning, a large shop window, one outdoor red parasol with a small table',
      'a charming two-floor pink cafe with a brown roof, a coffee cup sculpture on top, a garland of warm lights, a striped awning, two outdoor parasols with small tables']],
    ['park', 'Парк', [
      'a small city park: two leafy green trees, a wooden bench, round bushes and a sandy path',
      'a pretty city park with a small blue pond, a sandy path, green trees, a vintage lamp post, a wooden bench and flowers',
      'a festive amusement park corner with a colorful ferris wheel with eight cabins, green trees, bushes and a sandy path'], true],
    ['observatory', 'Обсерваторія', [
      'a small round white stone observatory with a silver dome with a narrow open slit, an arched door and a round window',
      'a round white stone observatory with a silver dome, a large silver telescope pointing up out of the open slit, a small satellite dish beside it',
      'a majestic round observatory with a golden trim band, a silver dome with a large telescope, a satellite dish, a tall antenna mast with a red light']],
    ['skyscraper', 'Хмарочос', [
      'a sleek blue glass office tower about six floors tall, flat roof, glass entrance',
      'a tall blue glass skyscraper with a stepped crown and a thin antenna with a red beacon light, glass entrance',
      'a spectacular luxury skyscraper of blue glass with a golden pyramid crown and spire, a smaller lilac glass tower annex beside it']],
    ['monument', 'Монумент сезону', [
      'a victory monument: a large golden trophy cup with a white star on a two-step grey stone pedestal with a blank golden plaque, warm golden glow']],
  ];
  const CITY_DECOR = [
    ['oak', 'Дерево', ['a single lush green oak tree with a chunky rounded crown and a sturdy trunk']],
    ['sakura', 'Сакура', ['a single blooming sakura tree with a fluffy pink crown and a curved dark trunk']],
    ['flowers', 'Клумба', ['a round low stone flower bed full of red, yellow, pink and violet tulips']],
    ['bench', 'Лавка', ['a wooden park bench with dark metal legs, a pink flowering bush on one side and a green bush on the other']],
    ['lantern', 'Ліхтар', ['a tall vintage dark iron street lantern with a warmly glowing glass lamp and a small golden finial']],
    ['windmill', 'Вітряк', ['a small cream-colored windmill with a red conical roof, four wooden sails on the front-left side, a wooden door and a round window']],
    ['fountain', 'Фонтан', ['a round two-tier white stone fountain with sparkling turquoise water arcs']],
    ['tree', 'Новорічна ялинка', ['a decorated Christmas fir tree with a golden star on top, colorful glass baubles, warm string lights, snow on the branch tips, a few wrapped gifts at the base']],
  ];
  function buildings(list) {
    const out = [];
    list.forEach(function (b) {
      b[2].forEach(function (d, i) {
        out.push({ slot: 'buildings/' + b[0] + '-' + (i + 1), name: b[1] + (b[2].length > 1 ? ' · рівень ' + (i + 1) : ''),
          prompt: join(BLD_BASE, d, STYLE, b[3] ? BED_CUT : BLD_CUT, BLD_NEG) });
      });
    });
    return out;
  }

  /* ---------- Іконки інтерфейсу (меню, шапка, Головна, нагороди) ----------
     Показуються дрібно (28–44 px), тому один простий предмет із чітким силуетом. */
  const IC_BASE = 'mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas';
  const IC_CUT = 'isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene';
  function icons(list) {
    return list.map(function (x) { return { slot: 'icons/' + x[0], name: x[1], prompt: join(IC_BASE, x[2], STYLE, IC_CUT, NEG) }; });
  }
  const IC_NAV = [
    ['nav-home', 'Меню «Головна»', 'a cozy little house with a red roof, a chimney and a warm glowing door'],
    ['nav-expedition', 'Меню «Експедиція»', 'a cartoon rocket flying diagonally up to the right, white hull with gold trim, red fins, a round cyan window, a short flame'],
    ['nav-city', 'Меню «Місто»', 'a tight cluster of three buildings: a tall blue glass tower, a golden middle building and a small house with a red roof'],
    ['nav-auction', 'Меню «Аукціон»', 'a tilted wooden auction gavel with gold bands above a round sound block'],
    ['nav-rating', 'Меню «Рейтинг» (і кнопка на Головній)', 'a shiny golden trophy cup with two big handles and a white star on the front'],
  ];
  const IC_TOP = [
    ['coin', 'Монетка Point (усюди в грі)', 'a thick round golden coin seen exactly from the front, wide raised rim, a bold embossed five-pointed star in the center, perfectly circular'],
    ['bell', 'Сповіщення', 'a golden notification bell with a round clapper, slightly tilted'],
    ['shield', 'Кабінет керівника', 'a royal blue heraldic shield with a thick golden rim and a small golden crown emblem'],
    ['calendar', 'Демо-дата (шапка керівника)', 'a chunky desk calendar with a red top, two silver rings and a few blank day squares'],
  ];
  const IC_HOME = [
    ['collection', 'Кнопка «Колекція»', 'an ornate round golden picture frame with a purple gem on top'],
    ['awards', 'Кнопка «Нагороди»', 'a golden medal with a star on a red and blue ribbon'],
    ['prizes', 'Кнопка «Призи»', 'a glossy red gift box with a wide golden ribbon and a big bow'],
    ['fire', 'Серія (вогник)', 'a lively stylized flame, deep orange outside with a bright yellow core'],
    ['hourglass', 'Чекаємо дані', 'a golden hourglass with glowing amber sand'],
    ['dayoff', 'Вихідний', 'a small palm tree on a tiny mound of sand with a bright round sun behind its leaves'],
    ['holiday', 'Святковий день', 'a party popper bursting with colorful confetti and streamers'],
    ['crown', 'Корона лідера (і нагорода «Топ-10»)', 'a golden royal crown with red and blue gems, front view'],
  ];
  const IC_ACH = [
    ['bolt', 'Нагорода «Серія 5»', 'a thick golden lightning bolt with an electric blue glow along its edge'],
    ['target', 'Нагорода «150%»', 'a red and white round target with a golden arrow in the bullseye'],
    ['superstar', 'Нагорода «200%»', 'a big glowing golden star flying like a comet with a short rainbow trail'],
    ['ticket', 'Нагорода «Допуск»', 'a golden admission ticket with notched sides and a star emblem, slightly tilted'],
  ];
  const IC_MGR = [
    ['nav-manager', 'Меню «Внесення»', 'an open blue inbox tray with a big green arrow pointing down into it'],
    ['nav-mgr-requests', 'Меню «Запити»', 'a clipboard with a white sheet and a big green check mark'],
    ['nav-mgr-team', 'Меню «Команда»', 'three friendly simplified character busts standing together, the middle one wearing a headset'],
    ['nav-admin', 'Меню «Адмін»', 'a chunky silver gear with a golden center'],
  ];

  function group(id, title, folder, size, note, items) { return { id: id, title: title, folder: folder, size: size, note: note, items: items }; }
  return {
    style: STYLE,
    groups: [
      group('avatars', 'Аватарки операторів', 'avatars', '1024×1024, фон заповнений (не прозорий)',
        'Непарні номери (av-01, av-03…) — жінки, парні — чоловіки: гра дає операторам аватарку їхньої статі, а в «Профіль → Колекція» кожен може обрати іншу. Якщо аватарок немає, гра малює свої.',
        AVATARS.map(function (d, i) { const n = (i < 9 ? '0' : '') + (i + 1); return { slot: 'avatars/av-' + n, name: 'Аватар ' + n, prompt: join(AV_BASE, d, AV_BG, STYLE, NEG) }; })),
      group('frames', 'Рамки аватарок', 'frames', '1024×1024, прозорий фон, порожнє коло в центрі',
        'Рамка лягає поверх аватарки, тому центр має бути повністю прозорим (дірка ≈ 62% ширини картинки).',
        FRAMES.map(function (f) { return { slot: 'frames/' + f[0], name: f[1], prompt: join(FR_BASE, f[2], STYLE, ALPHA, NEG) }; })),
      group('ranks', 'Емблеми ліг', 'ranks', '1024×1024, прозорий фон', 'Показуються в рейтингу, профілі й на екрані «Нова ліга».',
        RANKS.map(function (r) { return { slot: 'ranks/' + r[0], name: r[1], prompt: join(RK_BASE, r[2], STYLE, ALPHA, NEG) }; })),
      group('prizes', 'Призи аукціону', 'prizes', '1024×1024, прозорий фон', 'Картинки лотів, «Мої призи» та екран «Лот виграно».',
        PRIZES.map(function (p) { return { slot: 'prizes/' + p[0], name: p[1], prompt: join(PZ_BASE, p[2], STYLE, ALPHA, NEG) }; })),
      group('planets', 'Маршрут експедиції', 'planets', '1024×1024, прозорий фон', 'Точки маршруту команди і екран «Команда долетіла».',
        PLANETS.map(function (p) { return { slot: 'planets/' + p[0], name: p[1], prompt: join(PL_BASE, p[2], STYLE, ALPHA, NEG) }; })),
      group('ui', 'Режими, скриня, корабель', 'tiles / ui', 'див. розмір у кожної картинки', 'Картки режимів на головній, скриня нагороди і корабель на маршруті.',
        TILES.map(function (t) { return { slot: t[0], name: t[1] + ' · ' + t[3], prompt: join(t[2], STYLE, ALPHA, NEG) }; })),
      group('city-income', 'Місто · дохідні будівлі', 'buildings', '1024×1024, прозорий фон',
        'Почніть з house-1. Коли вона вам сподобається, прикріплюйте її до кожного наступного запиту й додавайте: «same art style, camera angle and lighting as the attached image». Рівні 2 і 3 робіть у тому ж чаті, що й рівень 1.',
        buildings(CITY_INCOME)),
      group('city-special', 'Місто · перерви та особливі будівлі', 'buildings', '1024×1024, прозорий фон',
        'Той самий зразок стилю, що й для дохідних. Кожен рівень — окремий файл.', buildings(CITY_SPECIAL)),
      group('city-decor', 'Місто · прикраси', 'buildings', '1024×1024, прозорий фон',
        'Картинки нерухомі: вітряк перестане крутитися, а фонтан — литися. Якщо анімація важливіша, ці два файли не додавайте.',
        buildings(CITY_DECOR)),
      group('icons-nav', 'Іконки · нижнє меню', 'icons', '1024×1024, прозорий фон',
        'Генеруйте всі іконки в одному чаті, а першу прикріплюйте як зразок: «same art style and lighting as the attached image». У меню неактивні кнопки гра сама робить приглушеними.',
        icons(IC_NAV)),
      group('icons-top', 'Іконки · верхня панель', 'icons', '1024×1024, прозорий фон',
        'Монетка замінює намальовану «К» у всій грі, тому вона має бути рівним колом, строго спереду.', icons(IC_TOP)),
      group('icons-home', 'Іконки · Головна і статуси', 'icons', '1024×1024, прозорий фон',
        'Бічні кнопки навколо героя, картки статистики, банери й корона на подіумі рейтингу.', icons(IC_HOME)),
      group('icons-ach', 'Іконки · нагороди профілю', 'icons', '1024×1024, прозорий фон',
        'Решта нагород бере картинки fire, crown, planets/mars і planets/saturn.', icons(IC_ACH)),
      group('icons-mgr', 'Іконки · меню керівника (за бажанням)', 'icons', '1024×1024, прозорий фон',
        'Нижнє меню кабінету керівника.', icons(IC_MGR)),
      group('newyear', 'Новорічна тема', 'frames / ui / theme', 'див. розмір у кожної картинки',
        'Поки картинок немає, гра малює свої. Подарунок замінює скриню, поки ввімкнена новорічна тема; ялинка стоїть за героєм на Головній (центр закриє рамка, тож важливі верхівка і боки).',
        NY.map(function (t) { return { slot: t[0], name: t[1] + ' · ' + t[3], prompt: join(t[0].indexOf('frames/') === 0 ? FR_BASE : '', t[2], STYLE, ALPHA, NEG) }; })),
    ],
  };
})();
