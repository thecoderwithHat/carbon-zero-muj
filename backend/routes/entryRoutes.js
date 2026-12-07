const express = require('express');
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const ActivityEntry = require('../models/ActivityEntry');
const { protect } = require('../middleware/auth');
const { calculateEmissions } = require('../services/calculationService');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post('/', protect, async (req, res) => {
  try {
    const { reportingPeriod, fiscalYear, scope, subCategory, inputKey, value, unit, metadata } = req.body;
    const { calculatedCo2eKg, factorUsed } = await calculateEmissions(inputKey, value, metadata, fiscalYear || '2026-27');
    const entry = await ActivityEntry.create({
      reportingPeriod,
      fiscalYear: fiscalYear || '2026-27',
      scope,
      subCategory,
      inputKey,
      value: Number(value),
      unit,
      metadata: metadata || {},
      factorUsed,
      calculatedCo2eKg,
      submittedBy: req.user._id,
      department: req.user.department
    });
    res.status(201).json(entry);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.get('/', protect, async (req, res) => {
  try {
    const filter = {};
    if (req.query.scope) filter.scope = req.query.scope;
    if (req.query.fy) filter.fiscalYear = req.query.fy;
    if (req.user.role !== 'ADMIN') filter.department = req.user.department;
    const entries = await ActivityEntry.find(filter).sort({ reportingPeriod: -1, createdAt: -1 }).limit(200);
    res.json({ count: entries.length, entries });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/bulk-csv', protect, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'CSV file is required' });
    const records = parse(req.file.buffer.toString(), { columns: true, skip_empty_lines: true, trim: true });
    const docs = [];
    for (const row of records) {
      const metadata = row.gasType ? { gasType: row.gasType } : {};
      const { calculatedCo2eKg, factorUsed } = await calculateEmissions(row.inputKey, Number(row.value), metadata, row.fiscalYear || '2026-27');
      docs.push({
        reportingPeriod: row.reportingPeriod,
        fiscalYear: row.fiscalYear || '2026-27',
        scope: row.scope || 'scope_1',
        subCategory: row.subCategory,
        inputKey: row.inputKey,
        value: Number(row.value),
        unit: row.unit,
        metadata,
        factorUsed,
        calculatedCo2eKg,
        submittedBy: req.user._id,
        department: req.user.department
      });
    }
    const inserted = await ActivityEntry.insertMany(docs);
    res.status(201).json({ message: "Bulk CSV imported", count: inserted.length });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
