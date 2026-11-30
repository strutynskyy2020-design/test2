# VPDK BONUS 2.0 — промти для картинок гри

Усього 129 картинок. Біля кожного промту — назва файлу і папка, куди його покласти. Гра підхоплює картинку сама, щойно файл зʼявиться в папці. Поки картинки немає, гра малює свою.

## Як користуватися

1. Скопіюйте промт (блок під назвою картинки) і вставте в генератор зображень (ChatGPT, Midjourney, Leonardo, Ideogram…).
2. Збережіть результат як **PNG**, найкраще 1024×1024 (для карток режимів — 1024×768).
3. Назвіть файл точно як указано і покладіть у папку `6-koloniya/assets/<папка>/`.
4. Перезапустіть `python serve.py` і оновіть гру. Сервер сам стисне нові PNG у легкі WebP (рамки ще й вирівняє по центру), а оригінали перенесе в папку `assets-original` поруч із `serve.py`.

**Поради**
- Генеруйте одну групу за раз, тоді стиль буде однаковим.
- Аватарки з непарними номерами (av-01, av-03…) — жінки, з парними — чоловіки. Гра дає операторам аватарку їхньої статі (за імʼям), тож нові аватарки додавайте з тим самим правилом.
- Якщо генератор не вміє прозорий фон, допишіть «on a plain solid green background» і приберіть фон у remove.bg або Photoshop. Аватарки мають бути з заповненим фоном, не прозорим.
- У рамок центр має лишитися повністю прозорим: туди лягає аватарка.
- Стиснути без запуску сервера (або перед завантаженням на звичайний хостинг): `python serve.py --optimize`. Для стискання потрібен Pillow: `pip install pillow`.

---

## Аватарки операторів (24)

Папка: `assets/avatars/` · 1024×1024, фон заповнений (не прозорий)  
Непарні номери (av-01, av-03…) — жінки, парні — чоловіки: гра дає операторам аватарку їхньої статі, а в «Профіль → Колекція» кожен може обрати іншу. Якщо аватарок немає, гра малює свої.

### Аватар 01
Файл: `assets/avatars/av-01.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, young woman with long wavy chestnut hair, mint call-center headset with a small gold microphone, cream knit sweater, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 02
Файл: `assets/avatars/av-02.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man in his thirties with short dark hair and a neatly trimmed beard, black headset, navy hoodie, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 03
Файл: `assets/avatars/av-03.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman in her forties with a short silver bob and round glasses, burgundy blazer over a white top, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 04
Файл: `assets/avatars/av-04.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, young man with curly black hair and a cheerful grin, bright orange t-shirt, headset resting around his neck, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 05
Файл: `assets/avatars/av-05.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman with a blonde high ponytail and light freckles, teal blouse, headset with a gold microphone, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 06
Файл: `assets/avatars/av-06.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man in his fifties, bald with grey stubble and a warm smile, olive cardigan over a light shirt, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 07
Файл: `assets/avatars/av-07.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman with dark skin and voluminous natural afro hair, gold hoop earrings, sunny yellow top, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 08
Файл: `assets/avatars/av-08.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man with red hair in a side part and rectangular glasses, green polo shirt, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 09
Файл: `assets/avatars/av-09.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman with straight black hair in a high bun, violet blazer, sleek headset, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 10
Файл: `assets/avatars/av-10.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man with wavy blond hair, denim jacket over a white t-shirt, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 11
Файл: `assets/avatars/av-11.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman with an auburn pixie cut and small stud earrings, navy-and-white striped sweater, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 12
Файл: `assets/avatars/av-12.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man with a neat black undercut, light grey turtleneck, a single wireless earbud, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 13
Файл: `assets/avatars/av-13.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman in her thirties with a long brown braid over one shoulder, mustard cardigan, headset, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 14
Файл: `assets/avatars/av-14.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, young man with curly brown hair and rosy cheeks, red plaid shirt, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 15
Файл: `assets/avatars/av-15.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman with long platinum straight hair, black leather jacket, headset with a glowing gold ring, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 16
Файл: `assets/avatars/av-16.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man with dark skin and a short fade haircut, crisp white shirt, calm confident smile, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 17
Файл: `assets/avatars/av-17.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman in her fifties with grey curly hair and reading glasses, lilac scarf, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 18
Файл: `assets/avatars/av-18.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, young man with messy dark hair, green hoodie, chunky gaming-style headset, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 19
Файл: `assets/avatars/av-19.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman with copper-red curly hair, emerald top, thin gold necklace, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 20
Файл: `assets/avatars/av-20.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man with a black beard and a man bun, burgundy sweater, headset, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 21
Файл: `assets/avatars/av-21.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman with a short black bob and straight bangs, cyan jacket, headset, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 22
Файл: `assets/avatars/av-22.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man with a blond crew cut and glasses, navy blazer, broad smile, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 23
Файл: `assets/avatars/av-23.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, woman with dark wavy shoulder-length hair, coral blouse, headset with microphone, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аватар 24
Файл: `assets/avatars/av-24.png`

```text
square 1:1 character portrait for a game profile avatar: head and shoulders bust, slightly turned three-quarters toward the camera, friendly confident expression, big expressive eyes, stylized 3D animated-film look with soft skin shading, man in his forties with salt-and-pepper hair, light blue shirt with rolled sleeves, confident grin, plain background: smooth radial gradient from deep indigo #2a1f6e in the center to near-black at the edges, no objects behind; the head is centered with free space above it, shoulders reach the bottom edge, the face stays inside the central circle because the image will be cropped to a circle, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Рамки аватарок (8)

Папка: `assets/frames/` · 1024×1024, прозорий фон, порожнє коло в центрі  
Рамка лягає поверх аватарки, тому центр має бути повністю прозорим (дірка ≈ 62% ширини картинки).

### Сталева (звичайна)
Файл: `assets/frames/frame-steel.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, brushed steel ring with rivets and four small ice-blue gems at top, bottom, left and right, simple and clean, common rarity, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Смарагдова (рідкісна)
Файл: `assets/frames/frame-emerald.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, polished silver ring inlaid with green emerald gems and fine leaf engravings, soft green glow, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Аметистова (епічна)
Файл: `assets/frames/frame-violet.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, dark gold ring set with purple amethyst crystals and arcane rune engravings, magical purple glow, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Золота (епічна)
Файл: `assets/frames/frame-gold.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, heavy polished gold ring with a laurel wreath, red ruby gems and a small crown at the top, warm golden glow, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Вогняна (епічна)
Файл: `assets/frames/frame-fire.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, blackened metal ring wrapped in stylized orange and yellow flames, glowing embers and sparks, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Діамантова (легендарна)
Файл: `assets/frames/frame-diamond.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, icy platinum ring with large faceted blue diamonds, small feathered silver wings on the left and right sides, frost sparkles, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Чемпіонська (легендарна)
Файл: `assets/frames/frame-champion.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, gold and royal-purple ring with a laurel wreath, a blank ribbon banner at the bottom, a golden star at the top, radiant glory rays, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Легендарна (міфічна)
Файл: `assets/frames/frame-legend.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, magenta and gold ring with majestic phoenix wings spreading to both sides, a jeweled crown at the top, glowing pink aura and sparkles, mythic rarity, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Емблеми ліг (6)

Папка: `assets/ranks/` · 1024×1024, прозорий фон  
Показуються в рейтингу, профілі й на екрані «Нова ліга».

### Бронза
Файл: `assets/ranks/rank-bronze.png`

```text
league rank emblem badge for a competitive mobile game, front view, perfectly symmetrical heraldic shield, small gem at the top point, bronze shield with warm copper tones, a single chevron in the center, simple, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Срібло
Файл: `assets/ranks/rank-silver.png`

```text
league rank emblem badge for a competitive mobile game, front view, perfectly symmetrical heraldic shield, small gem at the top point, polished silver shield with cool steel tones, two stacked chevrons in the center, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Золото
Файл: `assets/ranks/rank-gold.png`

```text
league rank emblem badge for a competitive mobile game, front view, perfectly symmetrical heraldic shield, small gem at the top point, shiny gold shield, a bold five-pointed white star in the center, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Платина
Файл: `assets/ranks/rank-platinum.png`

```text
league rank emblem badge for a competitive mobile game, front view, perfectly symmetrical heraldic shield, small gem at the top point, teal-platinum shield with a white star and two small stars below it, laurel leaves on the sides, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Діамант
Файл: `assets/ranks/rank-diamond.png`

```text
league rank emblem badge for a competitive mobile game, front view, perfectly symmetrical heraldic shield, small gem at the top point, sapphire-blue crystal shield with a big faceted white diamond in the center, feathered silver wings on both sides, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Легенда
Файл: `assets/ranks/rank-legend.png`

```text
league rank emblem badge for a competitive mobile game, front view, perfectly symmetrical heraldic shield, small gem at the top point, magenta and gold shield with a white crown in the center, large golden wings on both sides, glowing pink flame aura, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Призи аукціону (10)

Папка: `assets/prizes/` · 1024×1024, прозорий фон  
Картинки лотів, «Мої призи» та екран «Лот виграно».

### +10 хв перерви (звичайний)
Файл: `assets/prizes/break10.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a small cup of coffee with latte art and gentle steam, tiny cookie on the saucer, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### +15 хв перерви (звичайний)
Файл: `assets/prizes/break15.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a glass cup of green tea with a lemon slice and a small macaron, soft steam, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### +20 хв перерви (рідкісний)
Файл: `assets/prizes/break20.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a tall glass of orange juice with a striped straw next to a golden croissant, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### +30 хв перерви (рідкісний)
Файл: `assets/prizes/break30.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a cozy plush armchair with a soft pillow and a fluffy blanket, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### +45 хв перерви (епічний)
Файл: `assets/prizes/break45.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a sun lounger under a striped beach umbrella with a cold drink, warm sunny glow, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### +60 хв перерви (легендарний)
Файл: `assets/prizes/break60.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a tiny tropical island with a palm tree, turquoise water and a hammock, golden legendary glow, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Обмін досвідом (епічний)
Файл: `assets/prizes/exchange.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, two friendly cartoon hands doing a high five with sparkles, one with a headset bracelet, teamwork feeling, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Місяць без змін вихідного (легендарний)
Файл: `assets/prizes/fixed_dayoff.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a desk calendar with a big golden padlock and a shining star, stability and calm, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Місяць без змін до 20:00 (легендарний)
Файл: `assets/prizes/no_late.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a crescent moon resting on a cozy cloud next to a vintage alarm clock, evening calm, golden glow, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Звання «Команда місяця» (міфічний)
Файл: `assets/prizes/title.png`

```text
game reward item icon, single object, three-quarters view, slightly floating, a majestic golden trophy cup with a laurel wreath and embedded gems, radiant rays, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Маршрут експедиції (7)

Папка: `assets/planets/` · 1024×1024, прозорий фон  
Точки маршруту команди і екран «Команда долетіла».

### Орбіта (старт)
Файл: `assets/planets/orbit.png`

```text
space map node icon for a game season journey, single celestial object, slight three-quarters view, glowing outline, a friendly blue and green Earth-like planet with a thin orbit ring and a tiny launch pad, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Місяць
Файл: `assets/planets/moon.png`

```text
space map node icon for a game season journey, single celestial object, slight three-quarters view, glowing outline, a grey cratered moon with soft blue highlights and a tiny flag, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Станція Альфа
Файл: `assets/planets/alpha.png`

```text
space map node icon for a game season journey, single celestial object, slight three-quarters view, glowing outline, a futuristic space station with solar panel wings, a central ring and warm golden lights, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Марс
Файл: `assets/planets/mars.png`

```text
space map node icon for a game season journey, single celestial object, slight three-quarters view, glowing outline, a red rocky planet with canyons, dust storms and a small flag on top, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Пояс астероїдів
Файл: `assets/planets/belt.png`

```text
space map node icon for a game season journey, single celestial object, slight three-quarters view, glowing outline, a cluster of floating asteroids with glowing cyan crystals, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Юпітер
Файл: `assets/planets/jupiter.png`

```text
space map node icon for a game season journey, single celestial object, slight three-quarters view, glowing outline, a giant striped orange and cream gas planet with a big swirling storm, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Сатурн (фініш)
Файл: `assets/planets/saturn.png`

```text
space map node icon for a game season journey, single celestial object, slight three-quarters view, glowing outline, a golden ringed planet with a radiant glow and sparkles, final destination feeling, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Режими, скриня, корабель (6)

Папки: `assets/tiles/`, `assets/ui/` · див. розмір у кожної картинки  
Картки режимів на головній, скриня нагороди і корабель на маршруті.

### Картка «Експедиція» · 1024×768
Файл: `assets/tiles/expedition.png`

```text
wide 4:3 key art for a game mode card: a cartoon rocket flying past a ringed orange planet, small stars and asteroids around, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Картка «Місто» · 1024×768
Файл: `assets/tiles/city.png`

```text
wide 4:3 key art for a game mode card: a cozy isometric mini city block with red-roof houses, a small café, trees and a tiny street with one car, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Картка «Аукціон» · 1024×768
Файл: `assets/tiles/auction.png`

```text
wide 4:3 key art for a game mode card: a golden auction gavel above a pile of gold coins and a glowing gift box, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Скриня закрита · 1024×1024
Файл: `assets/ui/chest-closed.png`

```text
a closed wooden treasure chest with gold trims and a glowing purple gem lock, three-quarters view, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Скриня відкрита · 1024×1024
Файл: `assets/ui/chest-open.png`

```text
an open wooden treasure chest with gold trims overflowing with gold coins, a beam of warm light shooting up from inside, sparkles, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Корабель команди · 1024×1024
Файл: `assets/ui/ship.png`

```text
a small cartoon rocket ship in side view pointing to the right, white hull with gold trim, red fins, round cyan window, small flame at the back, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Місто · дохідні будівлі (18)

Папка: `assets/buildings/` · 1024×1024, прозорий фон  
Почніть з house-1. Коли вона вам сподобається, прикріплюйте її до кожного наступного запиту й додавайте: «same art style, camera angle and lighting as the attached image». Рівні 2 і 3 робіть у тому ж чаті, що й рівень 1.

### Будинок · рівень 1
Файл: `assets/buildings/house-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a tiny cozy one-floor cottage, cream walls, steep red tiled gable roof, wooden front door, warm windows, a round attic window, a small green bush by the corner, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Будинок · рівень 2
Файл: `assets/buildings/house-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a cozy two-floor cottage, cream walls, red tiled gable roof with a brick chimney, wooden door with a small porch, flower boxes under the windows, two bushes, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Будинок · рівень 3
Файл: `assets/buildings/house-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a grand family house, two floors, cream walls, red tiled roof with a brick chimney and a small golden flag, a side wing with a white garage and a roof terrace with white railing, flower boxes, neat bushes, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Сад · рівень 1
Файл: `assets/buildings/garden-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a square wooden raised garden bed with neat rows of fresh green sprouts in rich dark soil, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), it has only its own thin diamond-shaped isometric ground patch, no road, no cast shadow, nothing around it, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Сад · рівень 2
Файл: `assets/buildings/garden-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a square wooden raised garden bed full of tall bright blooming sunflowers, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), it has only its own thin diamond-shaped isometric ground patch, no road, no cast shadow, nothing around it, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Сад · рівень 3
Файл: `assets/buildings/garden-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a lush little orchard: three apple trees full of red apples, green grass, a white picket fence and a wooden crate of apples, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), it has only its own thin diamond-shaped isometric ground patch, no road, no cast shadow, nothing around it, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Майстерня · рівень 1
Файл: `assets/buildings/workshop-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a small wooden craft workshop with a slate-blue gable roof, a rolling garage door, a golden gear emblem on the gable, a wooden crate outside, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Майстерня · рівень 2
Файл: `assets/buildings/workshop-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a red brick workshop with a slate-blue roof, a tall brick chimney, a rolling garage door, large windows, a golden gear emblem, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Майстерня · рівень 3
Файл: `assets/buildings/workshop-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a thriving red brick factory with a sawtooth slate roof, a red-and-white striped chimney, a silver storage tank beside it, big windows, golden accents, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Ринок · рівень 1
Файл: `assets/buildings/market-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a wooden market stall with a red-and-white striped canopy, crates full of apples, oranges and green vegetables on the counter, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Ринок · рівень 2
Файл: `assets/buildings/market-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a one-floor white shop with a flat roof, a large display window, a red-and-white striped awning, a glass door, a blank golden signboard with a white star on the roof, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Ринок · рівень 3
Файл: `assets/buildings/market-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a two-floor white shopping arcade with many windows, a long red-and-white striped awning, a blank golden signboard with a star on top, two small colorful flags on the roof, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Теплиця · рівень 1
Файл: `assets/buildings/greenhouse-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a small glass greenhouse with a low stone base, white frames and a glass gable roof, young green plants visible inside, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Теплиця · рівень 2
Файл: `assets/buildings/greenhouse-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a wide glass greenhouse with a stone base and white frames, bushy plants with ripe red tomatoes visible through the glass, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Теплиця · рівень 3
Файл: `assets/buildings/greenhouse-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a large luxurious glass greenhouse full of strawberries and tomatoes, a golden star finial on the roof, a blue water tank and a small flower box beside it, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Шахта · рівень 1
Файл: `assets/buildings/mine-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a small rocky hill with a mine entrance framed by wooden beams, warm lantern glow inside the tunnel, short rail tracks coming out, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Шахта · рівень 2
Файл: `assets/buildings/mine-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a rocky hill mine with a wooden-beam entrance, a wooden headframe tower with a pulley wheel, a metal minecart full of coal on short rails, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Шахта · рівень 3
Файл: `assets/buildings/mine-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a rich crystal mine: a rocky hill with glowing cyan and violet crystals, a wooden headframe tower, a minecart filled with gold nuggets, warm glow in the entrance, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

## Місто · перерви та особливі будівлі (13)

Папка: `assets/buildings/` · 1024×1024, прозорий фон  
Той самий зразок стилю, що й для дохідних. Кожен рівень — окремий файл.

### Кавʼярня · рівень 1
Файл: `assets/buildings/cafe-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a tiny pink cafe kiosk with a flat roof, a brown-and-cream striped awning and a big white coffee cup sculpture on the roof, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Кавʼярня · рівень 2
Файл: `assets/buildings/cafe-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a cozy pink cafe with a brown gable roof, a brown-and-cream striped awning, a large shop window, one outdoor red parasol with a small table, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Кавʼярня · рівень 3
Файл: `assets/buildings/cafe-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a charming two-floor pink cafe with a brown roof, a coffee cup sculpture on top, a garland of warm lights, a striped awning, two outdoor parasols with small tables, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Парк · рівень 1
Файл: `assets/buildings/park-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a small city park: two leafy green trees, a wooden bench, round bushes and a sandy path, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), it has only its own thin diamond-shaped isometric ground patch, no road, no cast shadow, nothing around it, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Парк · рівень 2
Файл: `assets/buildings/park-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a pretty city park with a small blue pond, a sandy path, green trees, a vintage lamp post, a wooden bench and flowers, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), it has only its own thin diamond-shaped isometric ground patch, no road, no cast shadow, nothing around it, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Парк · рівень 3
Файл: `assets/buildings/park-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a festive amusement park corner with a colorful ferris wheel with eight cabins, green trees, bushes and a sandy path, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), it has only its own thin diamond-shaped isometric ground patch, no road, no cast shadow, nothing around it, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Обсерваторія · рівень 1
Файл: `assets/buildings/observatory-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a small round white stone observatory with a silver dome with a narrow open slit, an arched door and a round window, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Обсерваторія · рівень 2
Файл: `assets/buildings/observatory-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a round white stone observatory with a silver dome, a large silver telescope pointing up out of the open slit, a small satellite dish beside it, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Обсерваторія · рівень 3
Файл: `assets/buildings/observatory-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a majestic round observatory with a golden trim band, a silver dome with a large telescope, a satellite dish, a tall antenna mast with a red light, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Хмарочос · рівень 1
Файл: `assets/buildings/skyscraper-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a sleek blue glass office tower about six floors tall, flat roof, glass entrance, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Хмарочос · рівень 2
Файл: `assets/buildings/skyscraper-2.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a tall blue glass skyscraper with a stepped crown and a thin antenna with a red beacon light, glass entrance, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Хмарочос · рівень 3
Файл: `assets/buildings/skyscraper-3.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a spectacular luxury skyscraper of blue glass with a golden pyramid crown and spire, a smaller lilac glass tower annex beside it, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Монумент сезону
Файл: `assets/buildings/monument-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a victory monument: a large golden trophy cup with a white star on a two-step grey stone pedestal with a blank golden plaque, warm golden glow, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

## Місто · прикраси (8)

Папка: `assets/buildings/` · 1024×1024, прозорий фон  
Картинки нерухомі: вітряк перестане крутитися, а фонтан — литися. Якщо анімація важливіша, ці два файли не додавайте.

### Дерево
Файл: `assets/buildings/oak-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a single lush green oak tree with a chunky rounded crown and a sturdy trunk, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Сакура
Файл: `assets/buildings/sakura-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a single blooming sakura tree with a fluffy pink crown and a curved dark trunk, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Клумба
Файл: `assets/buildings/flowers-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a round low stone flower bed full of red, yellow, pink and violet tulips, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Лавка
Файл: `assets/buildings/bench-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a wooden park bench with dark metal legs, a pink flowering bush on one side and a green bush on the other, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Ліхтар
Файл: `assets/buildings/lantern-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a tall vintage dark iron street lantern with a warmly glowing glass lamp and a small golden finial, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Вітряк
Файл: `assets/buildings/windmill-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a small cream-colored windmill with a red conical roof, four wooden sails on the front-left side, a wooden door and a round window, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Фонтан
Файл: `assets/buildings/fountain-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a round two-tier white stone fountain with sparkling turquoise water arcs, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

### Новорічна ялинка
Файл: `assets/buildings/tree-1.png`

```text
single object sprite for an isometric mobile city-builder game, classic 2:1 isometric view from slightly above, turned 45 degrees so exactly two sides are visible: the front side (with the entrance, if any) faces down-left and is brightly lit, the other side faces down-right and is a bit darker, the whole object is fully visible and fills most of the canvas, a decorated Christmas fir tree with a golden star on top, colorful glass baubles, warm string lights, snow on the branch tips, a few wrapped gifts at the base, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), no ground tile, no platform, no base slab, no grass island, no road, no cast shadow, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image, no people, no vehicles, no smoke.
```

## Іконки · нижнє меню (5)

Папка: `assets/icons/` · 1024×1024, прозорий фон  
Генеруйте всі іконки в одному чаті, а першу прикріплюйте як зразок: «same art style and lighting as the attached image». У меню неактивні кнопки гра сама робить приглушеними.

### Меню «Головна»
Файл: `assets/icons/nav-home.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a cozy little house with a red roof, a chimney and a warm glowing door, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Меню «Експедиція»
Файл: `assets/icons/nav-expedition.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a cartoon rocket flying diagonally up to the right, white hull with gold trim, red fins, a round cyan window, a short flame, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Меню «Місто»
Файл: `assets/icons/nav-city.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a tight cluster of three buildings: a tall blue glass tower, a golden middle building and a small house with a red roof, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Меню «Аукціон»
Файл: `assets/icons/nav-auction.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a tilted wooden auction gavel with gold bands above a round sound block, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Меню «Рейтинг» (і кнопка на Головній)
Файл: `assets/icons/nav-rating.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a shiny golden trophy cup with two big handles and a white star on the front, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Іконки · верхня панель (4)

Папка: `assets/icons/` · 1024×1024, прозорий фон  
Монетка замінює намальовану «К» у всій грі, тому вона має бути рівним колом, строго спереду.

### Монетка Point (усюди в грі)
Файл: `assets/icons/coin.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a thick round golden coin seen exactly from the front, wide raised rim, a bold embossed five-pointed star in the center, perfectly circular, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Сповіщення
Файл: `assets/icons/bell.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a golden notification bell with a round clapper, slightly tilted, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Кабінет керівника
Файл: `assets/icons/shield.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a royal blue heraldic shield with a thick golden rim and a small golden crown emblem, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Демо-дата (шапка керівника)
Файл: `assets/icons/calendar.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a chunky desk calendar with a red top, two silver rings and a few blank day squares, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Іконки · Головна і статуси (8)

Папка: `assets/icons/` · 1024×1024, прозорий фон  
Бічні кнопки навколо героя, картки статистики, банери й корона на подіумі рейтингу.

### Кнопка «Колекція»
Файл: `assets/icons/collection.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, an ornate round golden picture frame with a purple gem on top, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Кнопка «Нагороди»
Файл: `assets/icons/awards.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a golden medal with a star on a red and blue ribbon, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Кнопка «Призи»
Файл: `assets/icons/prizes.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a glossy red gift box with a wide golden ribbon and a big bow, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Серія (вогник)
Файл: `assets/icons/fire.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a lively stylized flame, deep orange outside with a bright yellow core, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Чекаємо дані
Файл: `assets/icons/hourglass.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a golden hourglass with glowing amber sand, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Вихідний
Файл: `assets/icons/dayoff.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a small palm tree on a tiny mound of sand with a bright round sun behind its leaves, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Святковий день
Файл: `assets/icons/holiday.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a party popper bursting with colorful confetti and streamers, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Корона лідера (і нагорода «Топ-10»)
Файл: `assets/icons/crown.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a golden royal crown with red and blue gems, front view, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Іконки · нагороди профілю (4)

Папка: `assets/icons/` · 1024×1024, прозорий фон  
Решта нагород бере картинки fire, crown, planets/mars і planets/saturn.

### Нагорода «Серія 5»
Файл: `assets/icons/bolt.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a thick golden lightning bolt with an electric blue glow along its edge, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Нагорода «150%»
Файл: `assets/icons/target.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a red and white round target with a golden arrow in the bullseye, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Нагорода «200%»
Файл: `assets/icons/superstar.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a big glowing golden star flying like a comet with a short rainbow trail, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Нагорода «Допуск»
Файл: `assets/icons/ticket.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a golden admission ticket with notched sides and a star emblem, slightly tilted, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Іконки · меню керівника (за бажанням) (4)

Папка: `assets/icons/` · 1024×1024, прозорий фон  
Нижнє меню кабінету керівника.

### Меню «Внесення»
Файл: `assets/icons/nav-manager.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, an open blue inbox tray with a big green arrow pointing down into it, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Меню «Запити»
Файл: `assets/icons/nav-mgr-requests.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a clipboard with a white sheet and a big green check mark, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Меню «Команда»
Файл: `assets/icons/nav-mgr-team.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, three friendly simplified character busts standing together, the middle one wearing a headset, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Меню «Адмін»
Файл: `assets/icons/nav-admin.png`

```text
mobile game interface icon, one single simple object, front three-quarters view, very bold chunky silhouette that stays readable at 32 pixels, thick shapes, no tiny details, the object fills about 90% of the square canvas, a chunky silver gear with a golden center, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated on a fully transparent background (PNG with alpha channel), no shadow, no ground, no circle, tile or button behind the object, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

## Новорічна тема (4)

Папки: `assets/frames/`, `assets/ui/`, `assets/theme/` · див. розмір у кожної картинки  
Поки картинок немає, гра малює свої. Подарунок замінює скриню, поки ввімкнена новорічна тема; ялинка стоїть за героєм на Головній (центр закриє рамка, тож важливі верхівка і боки).

### Рамка «Новорічна» (сезонна) · 1024×1024
Файл: `assets/frames/frame-winter.png`

```text
ornate circular avatar frame for a mobile game profile, front view, perfectly symmetrical, the frame is a decorative ring; its center is a perfectly round EMPTY transparent hole about 62% of the image width, absolutely nothing inside the hole; all ornaments fit inside the square canvas, frosted silver-blue ice ring with fresh snow lying on its top, holly leaves with red berries on the left and right, a thin string of warm glowing lights wrapped around the ring, a small golden star at the top, festive winter sparkles, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Подарунок закритий · 1024×1024
Файл: `assets/ui/gift-closed.png`

```text
a closed glossy red New Year gift box with a wide gold satin ribbon and a big gold bow on top, a little fresh snow on the lid, three-quarters view, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Подарунок відкритий · 1024×1024
Файл: `assets/ui/gift-open.png`

```text
the same glossy red gift box with gold ribbon, its lid with the gold bow popped open and floating above, a beam of warm golden light and sparkling stars bursting out from inside, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```

### Ялинка для Головної · 1024×1280
Файл: `assets/theme/ny-tree.png`

```text
vertical 4:5 image of a tall decorated Christmas fir tree, straight front view, perfectly symmetrical cone shape, a glowing golden star on the top, red, gold and ice-blue glass baubles, warm string lights, fresh snow on the branch tips, a few small wrapped gifts at the base, stylized 3D game art of a premium AAA mobile game, hand-painted textures, soft clay-like shading, chunky rounded shapes, bold readable silhouette, vibrant saturated colors with warm gold accents, soft studio key light from the top-left, gentle rim light, subtle ambient occlusion, crisp clean edges, high detail, centered composition, isolated object on a fully transparent background (PNG with alpha channel), soft contact shadow only, nothing else in the scene, no text, no letters, no numbers, no watermark, no logo, no UI, no frame around the image.
```
