const express = require('express');
const ActivityEntry = require('../models/ActivityEntry');
const SdgScore = require('../models/SdgScore');

const router = express.Router();

router.get('/summary', async (req, res) => {
  try {
    const fy = req.query.fy || '2026-27';
    const byScope = await ActivityEntry.aggregate([
      { $match: { fiscalYear: fy } },
      { $group: { _id: "$scope", totalKg: { $sum: "$calculatedCo2eKg" } } }
    ]);

    const scopeTotals = { scope_1: 0, scope_2: 0, scope_3: 0 };
    byScope.forEach((s) => {
      scopeTotals[s._id] = Number((s.totalKg / 1000).toFixed(4)); // tCO2e
    });

    const energyStats = await ActivityEntry.aggregate([
      { $match: { fiscalYear: fy, inputKey: { $in: ['grid_electricity_kwh', 'solar_self_consumed_kwh', 'recs_purchased_mwh'] } } },
      { $group: { _id: "$inputKey", total: { $sum: "$value" } } }
    ]);
    const energyMap = {};
    energyStats.forEach((e) => { energyMap[e._id] = e.total; });

    const gridKwh = energyMap.grid_electricity_kwh || 0;
    const solarKwh = energyMap.solar_self_consumed_kwh || 0;
    const recsKwh = (energyMap.recs_purchased_mwh || 0) * 1000;
    const totalEnergy = gridKwh + solarKwh;
    const renewableSharePct = totalEnergy > 0 ? Number((((solarKwh + recsKwh) / totalEnergy) * 100).toFixed(1)) : 0;

    const totalEmissionsTonnes = Number((scopeTotals.scope_1 + scopeTotals.scope_2 + scopeTotals.scope_3).toFixed(4));
    const baseline2019Tonnes = 42000;
    const reductionVsBaselinePct = Number((((baseline2019Tonnes - totalEmissionsTonnes) / baseline2019Tonnes) * 100).toFixed(1));

    res.json({
      fiscalYear: fy,
      totalEmissionsTonnes,
      scopeBreakdownTonnes: scopeTotals,
      renewableSharePct: Math.min(renewableSharePct, 100),
      netZeroTargetYear: 2040,
      baseline2019Tonnes,
      reductionVsBaselinePct
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/trends', async (req, res) => {
  try {
    const fy = req.query.fy || '2026-27';
    const trends = await ActivityEntry.aggregate([
      { $match: { fiscalYear: fy } },
      { $group: { _id: { period: "$reportingPeriod", scope: "$scope" }, totalKg: { $sum: "$calculatedCo2eKg" } } },
      { $sort: { "_id.period": 1 } }
    ]);
    const formatted = trends.map((t) => ({
      reportingPeriod: t._id.period,
      scope: t._id.scope,
      tonnesCo2e: Number((t.totalKg / 1000).toFixed(4))
    }));
    res.json({ fiscalYear: fy, trends: formatted });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/sdg', async (req, res) => {
  try {
    const fy = req.query.fy || '2026-27';
    const scores = await SdgScore.find({ fiscalYear: fy }).sort({ sdgNumber: 1 });
    res.json({ fiscalYear: fy, sdgScores: scores });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
