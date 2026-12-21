// dotenv revienta en entornos sin TTY ("stdin is not a tty"), así que se lee
// el .env a mano si la librería no puede inicializarse.
try {
  require('dotenv').config();
} catch (e) {
  const _fs = require('fs');
  const _p = require('path').join(__dirname, '.env');
  if (_fs.existsSync(_p)) {
    _fs.readFileSync(_p, 'utf8').split(/\r?\n/).forEach((ln) => {
      ln = ln.trim();
      if (!ln || ln.startsWith('#') || ln.indexOf('=') < 0) return;
      const i = ln.indexOf('=');
      const k = ln.slice(0, i).trim();
      const v = ln.slice(i + 1).trim().replace(/^["']|["']$/g, '');
      if (k && process.env[k] == null) process.env[k] = v;
    });
  }
}
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 4000;
const NODE_ENV = process.env.NODE_ENV || 'local';
const BASE_PATH = process.env.BASE_PATH || '/vuelapelucas3000_2';
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/vuelapelucas3000';

// CORS - Configuración completa para permitir requests desde el frontend
app.use(cors({
  origin: function(origin, callback) {
    if (!origin) return callback(null, true);
    const allowed = [
      "https://fullscreencode.com",
      "https://vps-4455523-x.dattaweb.com",
      "http://localhost:" + PORT
    ];
    callback(null, true);
  },
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
  exposedHeaders: ["Content-Length", "X-Requested-With"],
  maxAge: 86400
}));

// Manejar preflight OPTIONS
app.options('*', cors());

// La ruta pública de la API de la rifa (/apivuelapelucas/...) se reescribe al
// BASE_PATH ANTES de cualquier middleware estático: si va después, el estático
// responde el index.html y nunca llega al router.
app.use(function (req, res, next) {
  if (req.url.indexOf('/apivuelapelucas/') === 0) {
    req.url = '/vuelapelucas3000_2' + req.url.slice('/apivuelapelucas'.length);
  } else if (req.url === '/apivuelapelucas') {
    req.url = '/vuelapelucas3000_2/api/rifa';
  }
  next();
});

// CSP Headers
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://unpkg.com https://cdn.jsdelivr.net https://vps-4455523-x.dattaweb.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com",
    "font-src 'self' https://fonts.gstatic.com https://unpkg.com",
    // unpkg: leaflet (css/js + iconos). tile.openstreetmap.org: el mapita de sucursales.
    "img-src 'self' data: blob: https://res.cloudinary.com https://*.cloudinary.com https://vps-4455523-x.dattaweb.com https://unpkg.com https://*.tile.openstreetmap.org https://tile.openstreetmap.org",
    "connect-src 'self' blob: https://fullscreencode.com https://vps-4455523-x.dattaweb.com https://res.cloudinary.com https://api.cloudinary.com",
    "media-src 'self' https://res.cloudinary.com https://*.cloudinary.com",
    "worker-src 'self' blob:",
    "frame-src 'self' https://fullscreencode.com",
    "frame-ancestors 'self' https://fullscreencode.com"
  ].join('; '));
  next();
});

// Asegurar compatibilidad shadres / shaders apuntando siempre a public/shaders/
app.get(['/shadres/backgroundshader.frag', `${BASE_PATH}/shadres/backgroundshader.frag`], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'shaders', 'backgroundshader.frag'));
});

// El body JSON se usa para las inscripciones y para publicar dibujos de
// PanchoDraw (llegan como data:image/png;base64) -> limite holgado pero acotado.
app.use(express.json({ limit: '20mb' }));

app.use([BASE_PATH, '/'], express.static(path.join(__dirname, 'public')));

// Paginas standalone - accesibles con y sin BASE_PATH
app.get(['/anotate', `${BASE_PATH}/anotate`, '/anotate.html', `${BASE_PATH}/anotate.html`], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'anotate.html'));
});

app.get(['/hospedajes', `${BASE_PATH}/hospedajes`, '/hospedajes.html', `${BASE_PATH}/hospedajes.html`], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'hospedajes.html'));
});

app.get(['/rifa', `${BASE_PATH}/rifa`, '/rifa.html', `${BASE_PATH}/rifa.html`], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'rifa.html'));
});

// Tienda de remeras (catalogo + formulario de compra)
app.get(['/compraremera', `${BASE_PATH}/compraremera`, '/compraremera.html', `${BASE_PATH}/compraremera.html`], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'compraremera.html'));
});

// API routes
app.use(`${BASE_PATH}/api`, require('./routes/juegos'));
app.use(`${BASE_PATH}/api`, require('./routes/api'));
// Creaciones de la comunidad (PanchoDraw) + indice FSCAUTH
app.use(`${BASE_PATH}/api`, require('./routes/artworks'));
// Curaduria del sitio (galeria / flyers) + imagenes subidas desde el admin
app.use(`${BASE_PATH}/api`, require('./routes/curation'));
// Rifa del festival (numeros + premios). Se monta de las dos formas porque nginx
// proxea /apivuelapelucas/ al BASE_PATH SIN reescribir el path.
const rifaRoutes = require('./routes/rifa');
app.use(`${BASE_PATH}/api`, rifaRoutes);
// Remeras del festival (catalogo + compras). Mismo criterio: nginx proxea
// /apivuelapelucas/ al BASE_PATH, asi que el prefijo se traduce arriba.
app.use(`${BASE_PATH}/api`, require('./routes/remeras'));
// nginx proxea /apivuelapelucas/* SIN reescribir el path, así que acá se
// convierte /apivuelapelucas/api/rifa -> /vuelapelucas3000_2/api/rifa antes de
// entrar al router (montarlo dos veces con app.use NO funcionó: Express
// restauraba la URL original y el router no encontraba las rutas).

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', app: 'vuelapelucas3000', version: '1.0.0', environment: NODE_ENV });
});

// SPA fallback (nunca para las rutas de API: si no, un GET a /rifa devolvería el HTML)
app.get('*', (req, res) => {
  if (/^\/(api|apivuelapelucas)\//.test(req.path)) {
    return res.status(404).json({ ok: false, error: 'No encontrado' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// MongoDB connection
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB conectado'))
  .catch(err => {
    console.error('❌ MongoDB error:', err.message);
    if (NODE_ENV !== 'local') process.exit(1);
  });

// Start server
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 http://localhost:${PORT}${BASE_PATH} [${NODE_ENV}]`);
});

// Graceful shutdown
process.on('SIGTERM', () => { server.close(); mongoose.connection.close(); process.exit(0); });
process.on('SIGINT', () => { server.close(); mongoose.connection.close(); process.exit(0); });
