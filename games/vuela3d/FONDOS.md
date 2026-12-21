# Vuela 3000 3D · Fondos de Kali

Se revisaron 82 entradas de [Obras](https://fullscreencode.com/kali/obras/), 50 de [p5.js](https://fullscreencode.com/kali/p5jsgallery/) y 17 del [editor de Fullscreen Code](https://fullscreencode.com/jpshadereditor/profile.html?user=kali). Hay versiones repetidas y entradas sin shader. El alcance es este archivo de Fullscreen, sin pretensión de cubrir todo Shadertoy.

El criterio fue buscar un punto de fuga, un corredor, un recorrido de cámara o una espiral que permita leer el movimiento desde el centro hacia la órbita. Los encuentros, los flyers y la nave siguen siendo objetos del juego. El shader sólo dibuja el fondo. Cada archivo GLSL conserva el autor y el enlace de origen.

## Los 17 fondos del panel

![Fotogramas de los shaders sin la capa de juego](fondos-kali.jpg)

| Fondo | Qué aporta al vuelo |
|---|---|
| **Falling Colors** | Túnel de franjas saturadas con avance y giro continuo. Es el fondo inicial. |
| Pointless Structures | La cámara sigue una curva entre estructuras fractales. Las luces dibujan las paredes. |
| Inversion Machine | Pasillo de cubos en escala de grises. Se quitó el apagado del minuto final. |
| Tech Twister | Superficie de toro retorcida y animada, con trama de líneas. |
| Heliks | Hélice luminosa con profundidad y anillos concéntricos. |
| **Fractal Land** | Viaje sobre un paisaje con contornos dibujados. Se conservan el terreno, el sol, la paleta y la trayectoria, sin el marco ni la textura de personaje opcional. |
| The Infinite Road to Fractal Madness | Carretera con horizonte central y pequeñas oscilaciones de cámara. |
| Neon Dance | Recorrido sinuoso, con cambios de inclinación, entre estructuras violetas. |
| Once and Future Cities | Ciudad con luces rojas y azules. La posición de la cámara avanza con el reloj de vuelo. |
| Urban Agony | Ciudad de alto contraste con trayectoria entre torres. |
| Nickel Camera | Cámara de seguimiento sobre una pista ondulada de tonos fríos. |
| Keep It Rollin | Trayectoria y paleta alternativas del editor. Se mantiene la cámara detrás del recorrido para evitar saltos de sentido. |
| Last Trip | Corredor de planos fractales. Se animó la posición longitudinal que dependía de una semilla fija. |
| Spiral Riders | Espiral con variación de escala y rotación. |
| Trypta | Remolino de pliegues de alto contraste. |
| Dreams of Synthetic Elves | Proyección polar en torno a un hueco central. Se redujo el sobremuestreo para juego en tiempo real. |
| Light and Matter | Rayos de luz radiales. Se activó la oscilación de la cámara. |

## Cómo elegir

Abrí el panel con **P** o el botón de deslizadores. En **Fondos**, recorré las escenas con las flechas o elegí por nombre. **Guardar** o **S** conserva los ajustes en este navegador. **Esc** o la cruz descartan la edición. **Túnel original** recupera la escena anterior. Para destacar las cabezas en los fondos claros, bajá el brillo. Si el movimiento pierde fluidez, probá la resolución baja.

Los programas de Kali se compilan de a uno al elegir el fondo. El render intermedio apunta a un máximo de 30 actualizaciones por segundo y usa un presupuesto de 25, 75, 180 o 350 mil píxeles antes del ajuste dinámico. La física corre en pasos de 1/120 s. El túnel original funciona también como alternativa si el controlador gráfico rechaza un programa.

## Resto del archivo

Cada entrada se cuenta una vez dentro de su catálogo. Las etiquetas describen el motivo de selección o descarte para este juego.

### Obras

- **Integradas desde Obras** — Falling Colors, Pointless Structures, Inversion Machine, Tech Twister, Heliks, Fractal Land, The Infinite Road to Fractal Madness, Neon Dance, Once and Future Cities, Urban Agony, Last Trip, Spiral Riders, Trypta, Dreams of Synthetic Elves, Light and Matter.
- **Otra entrada del paisaje de Fractal Land** — Sin nombre.
- **Figura, retrato, objeto o escena focal** — Octo, Puffy, Dwarf, Xio's Flowers, Rubik, Psychoid, Taiel, Shine On You Crazy Ball, Woolly, Weird Fishes, Lonely Tree, Impure Spiders, Forbidden Fruits, Embrace, Almost Habitable Planets, Absurd Heart, Shoals, Quiet Waltz, The Garden of the Four Stones.
- **Patrón, dibujo o composición sin trayecto central sostenido** — Artist Parody, Mandalic Patterns, Spaghetti Ink, Polaroid Quads Madness, Autochthon, I Know, Tidal, Peacefully Travelling, Circuits, Oblique, Bad Strokes, Alien Chip, Desorbited, Blueprints, Deffered, Sacred Designs, Christmas Plans, Melting Patterns, Interconnectedness.
- **Paisaje, volumen o cámara externa sin avance sostenido por un corredor** — Creepy Mountains, Good Enough, Deliverance, Wiremare, Beatiful Day, Night's Backbone, Electron Microscopy, Arbitrary Elevations, World of Ideas, Out of a Polaroid, Wireframed, Frames of not You, Recursive Realms, Pleroma.
- **Sin shader identificado como tal en el índice de Obras** — Branching Dreams, Feliz Cumple Fran!, Feliz cumple JPupper!, Alienpillars, Giants of the Meadow, Cosmik, Self-Portraits, The Watchers, Sin nombre, Cryptic Geometries, VUELAPELUCAS 3000 x Kali, flywigs 3000 assembly, Uprising, Unleashing the Power of Shaders for Generative Art: An Inside Look at the Creation of 'Shoals'.

### p5.js

- **Recorridos identificados, con la segunda versión tomada del editor** — nickel-camera, keep-it-rollin.
- **Estudios de figuras, formas y escenas focales** — the-watchers-copy, the-watchers, honguis, honguis-copy, honguis-copy-copy, mushroom-nights, giants-of-the-meadow, giants-of-the-meadow-copy, gata-peluda, gata-peluda-copy, gata-peluda-copy-copy, alienpillars, shaderpeludo, impure-spider, raypacker.
- **Pruebas gráficas, texturas, interacción, herramientas y variantes sin otro túnel identificable** — oil-death, complex-enigmosaurus, learned-skink, jumpy-parrot-copy-copy-copy, jumpy-parrot-copy, espejoycirculos-copy, espejoycirculos, kaliset-con-box, kaliset-con-box-copy, circulos-y-cuadrados-para-fabi, rotate-color, emerald-shell, garrulous-pump, distanciarcolor, bevel-random, helpful-tile, dazzling-germanium, woozy-tenor, peppermint-hisser, inconclusive-cantaloupe, observant-factory, test-shader-copy, sketchy, distanciar-color, mouse-interactions-copy-copy, kali-svg-copy, sdf2svg-copy, mandelsvg, sdf2svg, shadertoy-buffer-example, fierro, thevoid, atlantic-fastball.

### Editor

- **Versión integrada** — keep-it-rollin-texture.
- **Ya representados desde Obras** — neon-dance, once-and-future-cities, heliks, urban-agony, pointless-structures, light-and-matter.
- **Otros motivos y estudios sin recorrido adicional** — peppermint-hisser-basic, impure-spider, quiet-waltz, feliz-cumple-jpupper, feliz-cumple-fran, shoals, interconnectedness, woolly, melting-patterns, shaderpeludo.
