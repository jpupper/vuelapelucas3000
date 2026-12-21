const express = require('express');
const mongoose = require('mongoose');

const { decode, encode } = require('../games/vuela3d/settings.cjs');
const router = express.Router();
const Settings = mongoose.model('AjusteVuela', new mongoose.Schema({
  _id: String, settings: mongoose.Schema.Types.Mixed
}, {timestamps:true,versionKey:false}));
const uuid = value => typeof value==='string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
const Podio = mongoose.model('PodioVuela', new mongoose.Schema({
  _id: String,
  rankings: [{ _id: false, name: String, score: Number, date: Date, submission:String }]
}, { versionKey: false }));

// Un documento por edición. El push ordenado y acotado es atómico incluso
// si varias máquinas del festival terminan una partida al mismo tiempo.
const path = '/juegos/:edition(2|3d|3d-practica)/ranking';
const attempts = new Map();
const minute = 60000;
setInterval(() => {
  for (const [ip, value] of attempts) if (value.until < Date.now()) attempts.delete(ip);
}, minute).unref();

function limit(req,res,next) {
  const ip = req.socket.remoteAddress === '127.0.0.1' || req.socket.remoteAddress === '::ffff:127.0.0.1'
    ? req.get('X-Real-IP') || req.ip : req.ip;
  let counter = attempts.get(ip);
  if (!counter || counter.until <= Date.now()) {
    counter = { count: 0, until: Date.now() + minute };
    attempts.set(ip, counter);
  }
  if (++counter.count > 30) return res.status(429).json({ error: 'Esperá un minuto.' });
  next();
}

// Configuración global compartida: al guardar desde la página se aplica a todos los visitantes.
const GLOBAL_SETTINGS_ID = 'global';
async function readGlobalSettings() {
  const globalDoc = await Settings.findById(GLOBAL_SETTINGS_ID).lean();
  if (globalDoc) return globalDoc;
  return Settings.findOne().sort({ updatedAt: -1 }).lean();
}

router.get('/juegos/3d/config', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const record = await readGlobalSettings();
    res.json({ settings: record ? encode(record.settings) : null });
  } catch { res.sendStatus(503); }
});
router.post('/juegos/3d/config/cargar', limit, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const record = await readGlobalSettings();
    res.json({ settings: record ? encode(record.settings) : null });
  } catch { res.sendStatus(503); }
});
router.post('/juegos/3d/config', limit, async (req, res) => {
  const { settings } = req.body || {};
  if (!settings || JSON.stringify(settings).length > 8192) return res.sendStatus(400);
  const clean = decode(settings);
  if (!clean || Object.values(encode(clean)).includes(undefined)) return res.sendStatus(400);
  try {
    await Settings.updateOne({ _id: GLOBAL_SETTINGS_ID }, { $set: { settings: clean } }, { upsert: true });
    res.json({ saved: true, scope: 'global' });
  } catch { res.sendStatus(503); }
});

const readBoard = edition=>Podio.findById(edition).select('-rankings.submission').lean();
router.get(path, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await readBoard(req.params.edition);
    res.json({ rankings: data?.rankings || [] });
  } catch {
    res.status(503).json({ error: 'El podio no está disponible.' });
  }
});

router.post(path, limit, async (req, res) => {
  const { name, score, submission } = req.body || {};
  if ((submission!==undefined && !uuid(submission)) || typeof name !== 'string' || !/^[A-Z]{3}$/.test(name) ||
      !Number.isSafeInteger(score) || score < 0 || score > 9999900 || score % 100 !== 0) {
    return res.status(400).json({ error: 'Iniciales o puntaje inválidos.' });
  }
  try {
    const filter={_id:req.params.edition};
    if (submission) filter['rankings.submission']={$ne:submission};
    const data = await Podio.findOneAndUpdate(filter, {
      $push: { rankings: {
        $each: [{ name, score, submission, date: new Date() }],
        $sort: { score: -1, date: 1 },
        $slice: 10
      } }
    }, { upsert: true, new: true, setDefaultsOnInsert: false }).select('-rankings.submission').lean();
    res.status(201).json({ rankings: data.rankings });
  } catch (err) {
    // Un reintento de un envío ya aplicado no debe duplicar la posición.
    if (submission && err.code===11000) {
      const existing=await Podio.findOne({_id:req.params.edition,'rankings.submission':submission})
        .select('-rankings.submission').lean().catch(()=>null);
      if (existing) return res.json({rankings:existing.rankings});
    }
    res.status(503).json({ error: 'No se pudo guardar el puntaje.' });
  }
});

module.exports = router;
