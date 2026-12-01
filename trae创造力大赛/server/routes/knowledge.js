/**
 * routes/knowledge.js — 防骗知识库（挂载于 /api/knowledge）
 * GET /api/knowledge
 */
const express = require('express');
const { db } = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM knowledge ORDER BY id').all();
  const items = rows.map((r) => ({
    id: r.id,
    category: r.category,
    title: r.title,
    description: r.description,
    tip: r.tip
  }));
  res.json({ items });
});

module.exports = router;
