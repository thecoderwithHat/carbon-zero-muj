require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const EmissionFactor = require('./models/EmissionFactor');
const ActivityEntry = require('./models/ActivityEntry');
const SdgScore = require('./models/SdgScore');
const { calculateEmissions } = require('./services/calculationService');

const seed = async () => {
  await connectDB();
  await Promise.all([User.deleteMany(), EmissionFactor.deleteMany(), ActivityEntry.deleteMany(), SdgScore.deleteMany()]);

  const hash = await bcrypt.hash('Demo@1234', 10);
  const users = await User.insertMany([
    { name: 'Sustainability Admin', email: 'admin@muj.demo', passwordHash: hash, role: 'ADMIN', department: 'Sustainability Office', allowedScopes: ['scope_1', 'scope_2', 'scope_3'] },
    { name: 'Facilities Manager', email: 'facilities@muj.demo', passwordHash: hash, role: 'DATA_OWNER', department: 'Facilities Management', allowedScopes: ['scope_1', 'scope_2', 'scope_3'] },
    { name: 'Transport Head', email: 'transport@muj.demo', passwordHash: hash, role: 'DATA_OWNER', department: 'Transport', allowedScopes: ['scope_1'] },
    { name: 'Finance Officer', email: 'finance@muj.demo', passwordHash: hash, role: 'DATA_OWNER', department: 'Procurement / Finance', allowedScopes: ['scope_2', 'scope_3'] },
    { name: 'HR & Intl Office', email: 'hr@muj.demo', passwordHash: hash, role: 'DATA_OWNER', department: 'HR / International Office', allowedScopes: ['scope_3'] }
  ]);

  await EmissionFactor.insertMany([
    { factorKey: 'natural_gas_stationary', scope: 'scope_1', category: 'Stationary Combustion', unit: 'kgCO2e/therm', value: 5.3, source: 'EPA GHG Emission Factors Hub' },
    { factorKey: 'diesel_stationary', scope: 'scope_1', category: 'Stationary Combustion', unit: 'kgCO2e/L', value: 2.68, source: 'DEFRA / EPA' },
    { factorKey: 'diesel_mobile', scope: 'scope_1', category: 'Mobile Combustion', unit: 'kgCO2e/L', value: 2.68, source: 'DEFRA / EPA' },
    { factorKey: 'petrol_mobile', scope: 'scope_1', category: 'Mobile Combustion', unit: 'kgCO2e/L', value: 2.31, source: 'DEFRA / EPA' },
    { factorKey: 'refrigerant_r410a', scope: 'scope_1', category: 'Fugitive Emissions', unit: 'kgCO2e/kg', value: 2088, source: 'IPCC AR5 GWP' },
    { factorKey: 'refrigerant_r134a', scope: 'scope_1', category: 'Fugitive Emissions', unit: 'kgCO2e/kg', value: 1430, source: 'IPCC AR5 GWP' },
    { factorKey: 'refrigerant_r32', scope: 'scope_1', category: 'Fugitive Emissions', unit: 'kgCO2e/kg', value: 675, source: 'IPCC AR5 GWP' },
    { factorKey: 'grid_electricity_india', scope: 'scope_2', category: 'Purchased Electricity', unit: 'kgCO2e/kWh', value: 0.675, source: 'CEA CO2 Baseline Database v22.0 (FY 2025-26)' },
    { factorKey: 'district_heating', scope: 'scope_2', category: 'Purchased Heat/Steam', unit: 'kgCO2e/kWh', value: 0.17, source: 'DEFRA District Heat' },
    { factorKey: 'onsite_solar', scope: 'scope_2', category: 'On-site Renewables', unit: 'kgCO2e/kWh', value: 0, source: 'Zero direct operational emissions' },
    { factorKey: 'rec_offset', scope: 'scope_2', category: 'RECs & PPAs', unit: 'kgCO2e/MWh', value: 0, source: 'Market-based REC tracking' },
    { factorKey: 'spend_general_inr', scope: 'scope_3', category: 'Purchased Goods', unit: 'kgCO2e/INR Lakh', value: 320, source: 'Spend-based Proxy (MVP)' },
    { factorKey: 'waste_landfill', scope: 'scope_3', category: 'Waste', unit: 'kgCO2e/Tonne', value: 550, source: 'DEFRA Waste Factors' },
    { factorKey: 'waste_recycled', scope: 'scope_3', category: 'Waste', unit: 'kgCO2e/Tonne', value: 21, source: 'DEFRA Waste Factors' },
    { factorKey: 'air_travel_economy', scope: 'scope_3', category: 'Business Travel', unit: 'kgCO2e/p-km', value: 0.15, source: 'DEFRA Flight Factors' },
    { factorKey: 'air_travel_business', scope: 'scope_3', category: 'Business Travel', unit: 'kgCO2e/p-km', value: 0.43, source: 'DEFRA Flight Factors' },
    { factorKey: 'rail_travel', scope: 'scope_3', category: 'Business Travel', unit: 'kgCO2e/p-km', value: 0.04, source: 'DEFRA Rail Factors' },
    { factorKey: 'road_taxi_travel', scope: 'scope_3', category: 'Business Travel', unit: 'kgCO2e/km', value: 0.17, source: 'DEFRA Road Factors' },
    { factorKey: 'commute_bus', scope: 'scope_3', category: 'Commuting', unit: 'kgCO2e/p-km', value: 0.10, source: 'DEFRA Commuting' },
    { factorKey: 'commute_car', scope: 'scope_3', category: 'Commuting', unit: 'kgCO2e/km', value: 0.17, source: 'DEFRA Commuting' },
    { factorKey: 'commute_two_wheeler', scope: 'scope_3', category: 'Commuting', unit: 'kgCO2e/km', value: 0.08, source: 'DEFRA Commuting' }
  ]);

  const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
  const entriesToInsert = [];
  for (const m of months) {
    const sampleRows = [
      { scope: 'scope_1', subCategory: 'Stationary Combustion', inputKey: 'diesel_backup_generators', value: 850, unit: 'Liters', dept: 'Facilities Management' },
      { scope: 'scope_1', subCategory: 'Mobile Combustion', inputKey: 'fleet_fuel_diesel', value: 1400, unit: 'Liters', dept: 'Transport' },
      { scope: 'scope_2', subCategory: 'Purchased Electricity', inputKey: 'grid_electricity_kwh', value: 450000, unit: 'kWh', dept: 'Facilities Management' },
      { scope: 'scope_2', subCategory: 'On-site Renewables', inputKey: 'solar_self_consumed_kwh', value: 180000, unit: 'kWh', dept: 'Facilities Management' },
      { scope: 'scope_3', subCategory: 'Cat 5: Waste', inputKey: 'waste_landfill_tonnes', value: 18, unit: 'Tonnes', dept: 'Facilities Management' },
      { scope: 'scope_3', subCategory: 'Cat 6: Business Travel', inputKey: 'air_travel_km', value: 45000, unit: 'km', dept: 'Procurement / Finance' }
    ];
    for (const r of sampleRows) {
      const { calculatedCo2eKg, factorUsed } = await calculateEmissions(r.inputKey, r.value, {}, '2026-27');
      entriesToInsert.push({
        reportingPeriod: m,
        fiscalYear: '2026-27',
        scope: r.scope,
        subCategory: r.subCategory,
        inputKey: r.inputKey,
        value: r.value,
        unit: r.unit,
        factorUsed,
        calculatedCo2eKg,
        submittedBy: users[0]._id,
        department: r.dept
      });
    }
  }
  await ActivityEntry.insertMany(entriesToInsert);

  await SdgScore.insertMany([
    { sdgNumber: 7, sdgTitle: 'Affordable and Clean Energy', fiscalYear: '2026-27', score: 81.2 },
    { sdgNumber: 12, sdgTitle: 'Responsible Consumption and Production', fiscalYear: '2026-27', score: 76.5 },
    { sdgNumber: 13, sdgTitle: 'Climate Action', fiscalYear: '2026-27', score: 79.4 },
    { sdgNumber: 17, sdgTitle: 'Partnerships for the Goals', fiscalYear: '2026-27', score: 84.0 }
  ]);

  console.log('Seed complete! 5 demo users, 21 emission factors, 36 activity entries, and 4 SDG scores created.');
  await mongoose.disconnect();
};

seed().catch((err) => { console.error(err); process.exit(1); });
