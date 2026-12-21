const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();
const Podio = mongoose.model('PodioVuela', new mongoose.Schema({
  _id: String,
  rankings: [{ _id: false, name: String, score: Number, date: Date }]
}, { versionKey: false }));

// Un documento por edición. El push ordenado y acotado es atómico incluso
// si varias máquinas del festival terminan una partida al mismo tiempo.
const path = '/juegos/:edition(2|3d)/ranking';
const attempts = new Map();
const minute = 60000;
setInterval(() => {
  for (const [ip, value] of attempts) if (value.until < Date.now()) attempts.delete(ip);
}, minute).unref();

router.get(path, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await Podio.findById(req.params.edition).lean();
    res.json({ rankings: data?.rankings || [] });
  } catch {
    res.status(503).json({ error: 'El podio no está disponible.' });
  }
});

router.post(path, async (req, res) => {
  const { name, score } = req.body || {};
  if (typeof name !== 'string' || !/^[A-Z]{3}$/.test(name) ||
      !Number.isSafeInteger(score) || score < 0 || score > 9999900 || score % 100 !== 0) {
    return res.status(400).json({ error: 'Iniciales o puntaje inválidos.' });
  }
  const ip = req.socket.remoteAddress === '127.0.0.1' || req.socket.remoteAddress === '::ffff:127.0.0.1'
    ? req.get('X-Real-IP') || req.ip : req.ip;
  let counter = attempts.get(ip);
  if (!counter || counter.until <= Date.now()) {
    counter = { count: 0, until: Date.now() + minute };
    attempts.set(ip, counter);
  }
  if (++counter.count > 30) return res.status(429).json({ error: 'Esperá un minuto.' });
  try {
    const data = await Podio.findByIdAndUpdate(req.params.edition, {
      $push: { rankings: {
        $each: [{ name, score, date: new Date() }],
        $sort: { score: -1, date: 1 },
        $slice: 10
      } }
    }, { upsert: true, new: true, setDefaultsOnInsert: false }).lean();
    res.status(201).json({ rankings: data.rankings });
  } catch {
    res.status(503).json({ error: 'No se pudo guardar el puntaje.' });
  }
});

module.exports = router;
