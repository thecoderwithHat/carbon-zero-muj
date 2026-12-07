const EmissionFactor = require('../models/EmissionFactor');
const { MVP_FORM_FIELDS } = require('./formSchema');

const resolveFactorKey = (inputKey, metadata = {}) => {
  if (inputKey === 'refrigerant_recharge') {
    const gas = (metadata.gasType || 'R-410A').toUpperCase();
    if (gas === 'R-134A') return 'refrigerant_r134a';
    if (gas === 'R-32') return 'refrigerant_r32';
    return 'refrigerant_r410a';
  }
  if (inputKey === 'air_travel_km' && metadata.cabinClass === 'business') {
    return 'air_travel_business';
  }
  if (inputKey === 'student_staff_commute_km') {
    if (metadata.commuteMode === 'car') return 'commute_car';
    if (metadata.commuteMode === 'two_wheeler') return 'commute_two_wheeler';
    return 'commute_bus';
  }
  const fieldDef = MVP_FORM_FIELDS.find((f) => f.inputKey === inputKey);
  return fieldDef ? fieldDef.factorKey : null;
};

const calculateEmissions = async (inputKey, value, metadata = {}, fiscalYear = '2026-27') => {
  const factorKey = resolveFactorKey(inputKey, metadata);
  if (!factorKey) {
    return { calculatedCo2eKg: 0, factorUsed: { factorKey: null, value: 0, unit: "none" } };
  }
  const factor = await EmissionFactor.findOne({ factorKey });
  if (!factor) {
    return { calculatedCo2eKg: 0, factorUsed: { factorKey, value: 0, unit: "missing" } };
  }
  const fiscalStartYear = Number(String(fiscalYear).slice(0, 4)) || new Date().getFullYear();
  const candidates = [
    ...(factor.versions || []).map((version, index) => ({ ...version.toObject(), order: index })),
    { value: factor.value, source: factor.source, effectiveYear: factor.effectiveYear, order: Number.MAX_SAFE_INTEGER }
  ]
    .filter((version) => version.effectiveYear <= fiscalStartYear)
    .sort((a, b) => b.effectiveYear - a.effectiveYear || b.order - a.order);
  const selected = candidates[0] || factor;
  const calculatedCo2eKg = Number((Number(value) * selected.value).toFixed(4));
  return {
    calculatedCo2eKg,
    factorUsed: { factorKey: factor.factorKey, value: selected.value, unit: factor.unit }
  };
};

module.exports = { calculateEmissions };
