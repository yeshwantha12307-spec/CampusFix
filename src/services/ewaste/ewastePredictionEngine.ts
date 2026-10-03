import {
  EWasteAsset,
  EWasteForecastPoint,
  EWasteRecyclingBatch,
  EWasteSimulationInput,
  EWasteSimulationResult,
  EWasteCategory,
  ObsolescenceRisk,
  EWasteActionRecommendation,
} from '../../types';

// Category Characteristic Lifespan in Years (Weibull scale parameter eta)
const CATEGORY_CHARACTERISTIC_LIFE: Record<EWasteCategory, number> = {
  'Computers & Servers': 5.0,
  'Displays & Monitors': 6.0,
  'Networking Hardware': 7.5,
  'Batteries & UPS': 3.0,
  'Lab Instruments': 8.0,
  'Printers & Peripherals': 4.5,
};

// Weight approximations per unit in kg
const CATEGORY_UNIT_WEIGHT_KG: Record<EWasteCategory, number> = {
  'Computers & Servers': 9.5,
  'Displays & Monitors': 4.8,
  'Networking Hardware': 6.2,
  'Batteries & UPS': 18.0,
  'Lab Instruments': 12.5,
  'Printers & Peripherals': 7.0,
};

// Salvage value per kg in INR
const CATEGORY_SALVAGE_VALUE_PER_KG_INR: Record<EWasteCategory, number> = {
  'Computers & Servers': 180,
  'Displays & Monitors': 90,
  'Networking Hardware': 220,
  'Batteries & UPS': 140,
  'Lab Instruments': 260,
  'Printers & Peripherals': 110,
};

// Hazardous materials typical by category
const CATEGORY_HAZARDOUS_MATERIALS: Record<EWasteCategory, string[]> = {
  'Computers & Servers': ['Lead (solder)', 'Brominated Flame Retardants (BFR)', 'Beryllium (copper alloys)'],
  'Displays & Monitors': ['Mercury (cold cathode lamps)', 'Lead (CRT/PCB)', 'Phosphor powder'],
  'Networking Hardware': ['Lead (solder)', 'Polyvinyl Chloride (PVC jacket)', 'Arsenic (semiconductors)'],
  'Batteries & UPS': ['Lead-Acid Electrolyte', 'Cadmium', 'Nickel', 'Sulfuric Acid mist residue'],
  'Lab Instruments': ['Mercury switches', 'Lead shielding', 'Cadmium pigments'],
  'Printers & Peripherals': ['Ozone emissions filters', 'Carbon black toner nanoparticles', 'Lead'],
};

// Authorized TNPCB/CPCB E-Waste Recycling Partners for Tamil Nadu
export const AUTHORIZED_RECYCLERS = [
  'Trishyiraya Recycling India Pvt Ltd (TNPCB Certified)',
  'TES-AMM India E-Waste Recyclers (ISO 14001)',
  'E-Parisaraa Circular Solutions (R2 Certified)',
  'Green Era Clean Tech Recyclers, Trichy',
];

/**
 * Predicts Remaining Useful Life (RUL), Obsolescence Risk, and Recycling Yield
 * using Weibull reliability degradation modeling.
 */
export function predictDeviceObsolescence(input: EWasteSimulationInput): EWasteSimulationResult {
  const charLife = CATEGORY_CHARACTERISTIC_LIFE[input.deviceType] || 5.0;
  const beta = 2.35; // Wear-out phase shape parameter for electronics

  // Usage intensity adjustment (standard = 8 hrs/day)
  const usageFactor = Math.max(0.4, input.dailyUsageHours / 8.0);
  const repairPenaltyYears = input.repairHistoryCount * 0.45;
  const effectiveAgeYears = input.ageYears * usageFactor + repairPenaltyYears;

  // Weibull Reliability R(t) = exp(-(t / eta)^beta)
  const ratio = Math.max(0.001, effectiveAgeYears / charLife);
  const weibullReliability = Math.max(0.01, Math.min(0.99, Math.exp(-Math.pow(ratio, beta))));

  // Remaining Useful Life in months
  const maxLifeMonths = charLife * 12;
  const consumedMonths = effectiveAgeYears * 12;
  const rawRulMonths = Math.max(0, maxLifeMonths - consumedMonths);
  const predictedRulMonths = Math.round(rawRulMonths * (0.8 + 0.2 * weibullReliability));

  // Determine Obsolescence Risk
  let obsolescenceRisk: ObsolescenceRisk = 'Low';
  let suggestedAction: EWasteActionRecommendation = 'Operational';

  if (predictedRulMonths <= 3 || weibullReliability < 0.25) {
    obsolescenceRisk = 'Immediate EOL';
    suggestedAction = 'Certified E-Waste Disposal';
  } else if (predictedRulMonths <= 12 || weibullReliability < 0.5) {
    obsolescenceRisk = 'High';
    suggestedAction = 'Component Harvest';
  } else if (predictedRulMonths <= 24 || weibullReliability < 0.75) {
    obsolescenceRisk = 'Moderate';
    suggestedAction = 'Schedule Refurbishment';
  } else {
    obsolescenceRisk = 'Low';
    suggestedAction = 'Operational';
  }

  // Weight and environmental impact
  const unitWeight = CATEGORY_UNIT_WEIGHT_KG[input.deviceType] || 8.0;
  const totalPredictedEwasteKg = Math.round(unitWeight * input.quantity * 10) / 10;

  // Salvage value
  const valuePerKg = CATEGORY_SALVAGE_VALUE_PER_KG_INR[input.deviceType] || 150;
  const estimatedRecoverableValueINR = Math.round(totalPredictedEwasteKg * valuePerKg);

  // Carbon footprint avoided (1 kg e-waste recycled ≈ 1.44 kg CO2 saved)
  const carbonFootprintAvoidedKg = Math.round(totalPredictedEwasteKg * 1.44);

  const hazardousMaterials = CATEGORY_HAZARDOUS_MATERIALS[input.deviceType] || ['Lead', 'Flame Retardants'];
  const hazardousMaterialsCount = hazardousMaterials.length;

  const confidenceScore = Math.min(96, Math.max(78, Math.round(85 + (weibullReliability * 10) - (input.repairHistoryCount * 2))));

  // Pick suitable partner
  const recommendedRecycler =
    input.deviceType === 'Batteries & UPS'
      ? AUTHORIZED_RECYCLERS[0]
      : AUTHORIZED_RECYCLERS[1];

  return {
    predictedRulMonths,
    obsolescenceRisk,
    totalPredictedEwasteKg,
    estimatedRecoverableValueINR,
    carbonFootprintAvoidedKg,
    hazardousMaterialsCount,
    hazardousMaterials,
    suggestedAction,
    weibullReliabilityScore: Math.round(weibullReliability * 100),
    confidenceScore,
    recommendedRecycler,
  };
}

/**
 * Mock Campus Electronic Inventory with Computed AI Lifecycle Health
 */
export const MOCK_EWASTE_ASSETS: EWasteAsset[] = [
  {
    id: 'EW-MAM-IT-001',
    name: 'Dell OptiPlex 7050 Desktop PCs (Lab Batch)',
    department: 'Information Technology',
    labLocation: 'IT Block • 2nd Floor (Lab 2)',
    category: 'Computers & Servers',
    purchaseDate: '2021-08-15',
    quantity: 45,
    initialCost: 2025000,
    lifespanExpectedYears: 5,
    dailyUsageHours: 9.5,
    repairCount: 8,
    currentHealthScore: 38,
    predictedRulMonths: 4,
    predictedEolDate: '2026-12-15',
    recommendedAction: 'Component Harvest',
    weightKgPerUnit: 9.2,
    hazardousMaterials: ['Lead solder', 'Brominated Flame Retardants'],
    recoverableMaterials: {
      goldGrams: 9.0,
      copperKg: 67.5,
      aluminumKg: 112.5,
      plasticsKg: 180.0,
    },
  },
  {
    id: 'EW-MAM-IT-002',
    name: 'HP ProLiant DL380 Rack Servers',
    department: 'Information Technology',
    labLocation: 'Information Technology Block • Server Room',
    category: 'Computers & Servers',
    purchaseDate: '2019-11-10',
    quantity: 6,
    initialCost: 1500000,
    lifespanExpectedYears: 6,
    dailyUsageHours: 24.0,
    repairCount: 14,
    currentHealthScore: 18,
    predictedRulMonths: 2,
    predictedEolDate: '2026-11-01',
    recommendedAction: 'Certified E-Waste Disposal',
    weightKgPerUnit: 24.0,
    hazardousMaterials: ['Lead', 'Cadmium', 'Beryllium copper', 'BFR plastics'],
    recoverableMaterials: {
      goldGrams: 4.8,
      copperKg: 28.0,
      aluminumKg: 42.0,
      plasticsKg: 30.0,
    },
  },
  {
    id: 'EW-MAM-IT-003',
    name: 'Tektronix Mixed-Signal Digital Oscilloscopes',
    department: 'Information Technology',
    labLocation: 'Information Technology Block • Hardware Lab',
    category: 'Lab Instruments',
    purchaseDate: '2022-04-10',
    quantity: 20,
    initialCost: 1200000,
    lifespanExpectedYears: 8,
    dailyUsageHours: 6.0,
    repairCount: 2,
    currentHealthScore: 82,
    predictedRulMonths: 42,
    predictedEolDate: '2030-04-10',
    recommendedAction: 'Operational',
    weightKgPerUnit: 6.5,
    hazardousMaterials: ['Mercury switches', 'Lead'],
    recoverableMaterials: {
      goldGrams: 3.2,
      copperKg: 22.0,
      aluminumKg: 35.0,
      plasticsKg: 26.0,
    },
  },
  {
    id: 'EW-MAM-IT-004',
    name: 'Amaron Quanta 12V 100Ah Sealed Lead-Acid UPS Battery Bank',
    department: 'Information Technology',
    labLocation: 'Information Technology Block • UPS Room',
    category: 'Batteries & UPS',
    purchaseDate: '2023-01-20',
    quantity: 32,
    initialCost: 352000,
    lifespanExpectedYears: 3.5,
    dailyUsageHours: 24.0,
    repairCount: 6,
    currentHealthScore: 24,
    predictedRulMonths: 3,
    predictedEolDate: '2026-12-01',
    recommendedAction: 'Certified E-Waste Disposal',
    weightKgPerUnit: 31.0,
    hazardousMaterials: ['Lead Plates (Pb)', 'Sulfuric Acid (H2SO4)', 'Antimony'],
    recoverableMaterials: {
      goldGrams: 0.0,
      copperKg: 48.0,
      aluminumKg: 12.0,
      plasticsKg: 128.0,
    },
  },
  {
    id: 'EW-MAM-IT-005',
    name: 'Siemens Sinumerik CNC Industrial Display Consoles',
    department: 'Information Technology',
    labLocation: 'Information Technology Block • Systems Lab',
    category: 'Displays & Monitors',
    purchaseDate: '2020-09-05',
    quantity: 8,
    initialCost: 640000,
    lifespanExpectedYears: 6.5,
    dailyUsageHours: 7.0,
    repairCount: 5,
    currentHealthScore: 45,
    predictedRulMonths: 11,
    predictedEolDate: '2027-08-15',
    recommendedAction: 'Schedule Refurbishment',
    weightKgPerUnit: 8.5,
    hazardousMaterials: ['Mercury CCFL', 'Lead solder'],
    recoverableMaterials: {
      goldGrams: 1.2,
      copperKg: 9.6,
      aluminumKg: 18.0,
      plasticsKg: 22.0,
    },
  },
  {
    id: 'EW-MAM-IT-006',
    name: 'Cisco Catalyst 2960-X 48-Port Core Campus Switches',
    department: 'Information Technology',
    labLocation: 'Information Technology Block • Server Room',
    category: 'Networking Hardware',
    purchaseDate: '2019-06-18',
    quantity: 16,
    initialCost: 960000,
    lifespanExpectedYears: 7.5,
    dailyUsageHours: 24.0,
    repairCount: 3,
    currentHealthScore: 32,
    predictedRulMonths: 5,
    predictedEolDate: '2027-02-15',
    recommendedAction: 'Component Harvest',
    weightKgPerUnit: 5.8,
    hazardousMaterials: ['Lead solder', 'BFR plastics'],
    recoverableMaterials: {
      goldGrams: 4.8,
      copperKg: 18.5,
      aluminumKg: 28.0,
      plasticsKg: 16.0,
    },
  },
];

/**
 * 18-Month Time Series: Historical + ML Forecast of Campus E-Waste Generation
 */
export const MOCK_EWASTE_FORECAST: EWasteForecastPoint[] = [
  // Historical Actuals
  {
    period: 'Nov 2025',
    isHistorical: true,
    actualVolumeKg: 340,
    predictedVolumeKg: 330,
    lowerBoundKg: 310,
    upperBoundKg: 350,
    topDepartment: 'Information Technology',
    primaryCategory: 'Computers & Servers',
    co2SavingsKg: 489,
  },
  {
    period: 'Dec 2025',
    isHistorical: true,
    actualVolumeKg: 680, // Semester replacement surge
    predictedVolumeKg: 650,
    lowerBoundKg: 610,
    upperBoundKg: 700,
    topDepartment: 'Information Technology',
    primaryCategory: 'Displays & Monitors',
    co2SavingsKg: 979,
  },
  {
    period: 'Jan 2026',
    isHistorical: true,
    actualVolumeKg: 210,
    predictedVolumeKg: 225,
    lowerBoundKg: 190,
    upperBoundKg: 250,
    topDepartment: 'Information Technology',
    primaryCategory: 'Lab Instruments',
    co2SavingsKg: 302,
  },
  {
    period: 'Feb 2026',
    isHistorical: true,
    actualVolumeKg: 280,
    predictedVolumeKg: 270,
    lowerBoundKg: 240,
    upperBoundKg: 300,
    topDepartment: 'Information Technology',
    primaryCategory: 'Batteries & UPS',
    co2SavingsKg: 403,
  },
  {
    period: 'Mar 2026',
    isHistorical: true,
    actualVolumeKg: 310,
    predictedVolumeKg: 305,
    lowerBoundKg: 280,
    upperBoundKg: 335,
    topDepartment: 'Information Technology',
    primaryCategory: 'Computers & Servers',
    co2SavingsKg: 446,
  },
  {
    period: 'Apr 2026',
    isHistorical: true,
    actualVolumeKg: 420,
    predictedVolumeKg: 410,
    lowerBoundKg: 380,
    upperBoundKg: 450,
    topDepartment: 'Information Technology',
    primaryCategory: 'Displays & Monitors',
    co2SavingsKg: 604,
  },
  {
    period: 'May 2026',
    isHistorical: true,
    actualVolumeKg: 890, // Major annual lab decommissioning peak
    predictedVolumeKg: 870,
    lowerBoundKg: 820,
    upperBoundKg: 930,
    topDepartment: 'Information Technology',
    primaryCategory: 'Computers & Servers',
    co2SavingsKg: 1281,
  },
  {
    period: 'Jun 2026',
    isHistorical: true,
    actualVolumeKg: 520,
    predictedVolumeKg: 535,
    lowerBoundKg: 490,
    upperBoundKg: 580,
    topDepartment: 'Information Technology',
    primaryCategory: 'Networking Hardware',
    co2SavingsKg: 748,
  },
  {
    period: 'Jul 2026',
    isHistorical: true,
    actualVolumeKg: 240,
    predictedVolumeKg: 250,
    lowerBoundKg: 220,
    upperBoundKg: 280,
    topDepartment: 'Information Technology',
    primaryCategory: 'Printers & Peripherals',
    co2SavingsKg: 345,
  },
  {
    period: 'Aug 2026',
    isHistorical: true,
    actualVolumeKg: 290,
    predictedVolumeKg: 285,
    lowerBoundKg: 260,
    upperBoundKg: 320,
    topDepartment: 'Information Technology',
    primaryCategory: 'Batteries & UPS',
    co2SavingsKg: 417,
  },
  {
    period: 'Sep 2026',
    isHistorical: true,
    actualVolumeKg: 360,
    predictedVolumeKg: 350,
    lowerBoundKg: 320,
    upperBoundKg: 385,
    topDepartment: 'Information Technology',
    primaryCategory: 'Computers & Servers',
    co2SavingsKg: 518,
  },

  // ML Predictive Forecast (Next 7 Months)
  {
    period: 'Oct 2026 (Current)',
    isHistorical: false,
    predictedVolumeKg: 440,
    lowerBoundKg: 405,
    upperBoundKg: 485,
    topDepartment: 'Information Technology',
    primaryCategory: 'Computers & Servers',
    co2SavingsKg: 633,
  },
  {
    period: 'Nov 2026',
    isHistorical: false,
    predictedVolumeKg: 580,
    lowerBoundKg: 520,
    upperBoundKg: 645,
    topDepartment: 'Information Technology',
    primaryCategory: 'Batteries & UPS',
    co2SavingsKg: 835,
  },
  {
    period: 'Dec 2026',
    isHistorical: false,
    predictedVolumeKg: 920, // Forecasted semester hardware cycle spike
    lowerBoundKg: 840,
    upperBoundKg: 1020,
    topDepartment: 'Information Technology',
    primaryCategory: 'Computers & Servers',
    co2SavingsKg: 1324,
  },
  {
    period: 'Jan 2027',
    isHistorical: false,
    predictedVolumeKg: 310,
    lowerBoundKg: 270,
    upperBoundKg: 360,
    topDepartment: 'Information Technology',
    primaryCategory: 'Lab Instruments',
    co2SavingsKg: 446,
  },
  {
    period: 'Feb 2027',
    isHistorical: false,
    predictedVolumeKg: 340,
    lowerBoundKg: 295,
    upperBoundKg: 390,
    topDepartment: 'Information Technology',
    primaryCategory: 'Displays & Monitors',
    co2SavingsKg: 489,
  },
  {
    period: 'Mar 2027',
    isHistorical: false,
    predictedVolumeKg: 410,
    lowerBoundKg: 360,
    upperBoundKg: 470,
    topDepartment: 'Information Technology',
    primaryCategory: 'Networking Hardware',
    co2SavingsKg: 590,
  },
  {
    period: 'Apr 2027',
    isHistorical: false,
    predictedVolumeKg: 530,
    lowerBoundKg: 460,
    upperBoundKg: 610,
    topDepartment: 'Information Technology',
    primaryCategory: 'Computers & Servers',
    co2SavingsKg: 763,
  },
];

/**
 * Historical Certified Recycling Batches for Campus MAMCET
 */
export const MOCK_RECYCLING_BATCHES: EWasteRecyclingBatch[] = [
  {
    id: 'BAT-2026-001',
    batchNumber: 'MAM-EWASTE-2026-Q1',
    department: 'Information Technology Block Labs',
    scheduledDate: '2026-03-24',
    status: 'Processed & Certified',
    totalWeightKg: 1250,
    itemCount: 142,
    certifiedRecycler: 'TES-AMM India E-Waste Recyclers',
    hazardousNeutralizedKg: 185,
    materialsRecoveredSummary: '42g Gold, 210kg Copper, 340kg Aluminum, 480kg Recycled Polymers',
    co2OffsetKg: 1800,
  },
  {
    id: 'BAT-2026-002',
    batchNumber: 'MAM-EWASTE-2026-Q2',
    department: 'Information Technology Block Server Infrastructure',
    scheduledDate: '2026-06-18',
    status: 'Processed & Certified',
    totalWeightKg: 1840,
    itemCount: 88,
    certifiedRecycler: 'Trishyiraya Recycling India Pvt Ltd',
    hazardousNeutralizedKg: 420,
    materialsRecoveredSummary: '820kg Lead recovered from SLA UPS banks, 310kg Copper, 120kg Steel',
    co2OffsetKg: 2649,
  },
  {
    id: 'BAT-2026-003',
    batchNumber: 'MAM-EWASTE-2026-Q4-PLANNED',
    department: 'Information Technology Block Labs (Decommissioning Batch)',
    scheduledDate: '2026-11-28',
    status: 'Scheduled',
    totalWeightKg: 1480,
    itemCount: 160,
    certifiedRecycler: 'Green Era Clean Tech Recyclers, Trichy',
    hazardousNeutralizedKg: 210,
    materialsRecoveredSummary: 'Targeted: 52g Gold, 290kg Copper, 410kg Aluminum',
    co2OffsetKg: 2131,
  },
];
