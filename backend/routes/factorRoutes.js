const express = require('express');
const EmissionFactor = require('../models/EmissionFactor');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  const factors = await EmissionFactor.find().sort({ scope: 1, factorKey: 1 });
  res.json({ count: factors.length, factors });
});

router.patch('/:id', protect, requireAdmin, async (req, res) => {
  try {
    const { value, source, effectiveYear, isPlaceholder } = req.body;
    const nextValue = Number(value);
    const nextYear = Number(effectiveYear);
    if (!Number.isFinite(nextValue) || nextValue < 0) {
      return res.status(400).json({ message: 'Value must be a number >= 0' });
    }
    if (!source || !String(source).trim()) {
      return res.status(400).json({ message: 'Source is required' });
    }
    if (!Number.isInteger(nextYear) || nextYear < 2000 || nextYear > 2100) {
      return res.status(400).json({ message: 'Effective year must be between 2000 and 2100' });
    }
    const factor = await EmissionFactor.findById(req.params.id);
    if (!factor) return res.status(404).json({ message: 'Emission factor not found' });
    factor.versions.push({
      value: factor.value,
      source: factor.source,
      effectiveYear: factor.effectiveYear,
      isPlaceholder: factor.isPlaceholder
    });
    factor.value = nextValue;
    factor.source = String(source).trim();
    factor.effectiveYear = nextYear;
    factor.isPlaceholder = Boolean(isPlaceholder);
    const updated = await factor.save();
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
