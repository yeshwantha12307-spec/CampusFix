// ==============================================================================
// CAMPUSFIX AI — GENETIC ALGORITHM (GA) DISPATCH & ROUTE OPTIMIZATION SCHEDULER
// Multi-Technician Batch Scheduling maximizing:
//   1. SLA Urgency Compliance (CRITICAL 4x, HIGH 2.5x, MEDIUM 1.5x, LOW 1x)
//   2. Specialty / Maintenance Team Alignment
//   3. Spatial / Floor Travel Minimization
//   4. Workload Balance across Technicians
// ==============================================================================

import { normalizeTicketStatus } from '@/lib/auth';
import { ProblemTicket } from '@/types';

export interface SchedulableTicket {
  id: string;
  ticketNumber: string;
  title: string;
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  floorNumber: number;
  locationName: string;
  createdAt: string;
}

export interface TechnicianSlot {
  id: string;
  name: string;
  teamName: string;
  specialtyCategories: string[];
  currentLoad: number;
}

export interface ScheduledAssignment {
  ticketId: string;
  ticketNumber: string;
  title: string;
  locationName: string;
  floorNumber: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  category: string;
  technicianId: string;
  technicianName: string;
  teamName: string;
  sequenceOrder: number;
  estimatedStartMins: number;
  estimatedCompletionMins: number;
  priorityScore: number;
}

export interface GaScheduleResult {
  assignments: ScheduledAssignment[];
  fitnessScore: number;
  generationsRun: number;
  slaRiskReductionPct: number;
  totalTravelFloors: number;
  workloadBalanceScore: number;
}

export interface GaOptimizerOptions {
  populationSize?: number;
  generations?: number;
  mutationRate?: number;
  crossoverRate?: number;
  eliteCount?: number;
  seed?: number;
}

interface Gene {
  technicianIndex: number;
  orderWeight: number;
}

type Chromosome = Gene[];

const SEVERITY_WEIGHT: Record<SchedulableTicket['severity'], number> = {
  CRITICAL: 4.0,
  HIGH: 2.5,
  MEDIUM: 1.5,
  LOW: 1.0,
};

const REPAIR_MINUTES_BY_SEVERITY: Record<SchedulableTicket['severity'], number> = {
  CRITICAL: 45,
  HIGH: 35,
  MEDIUM: 25,
  LOW: 20,
};

const SLA_TARGET_MINUTES: Record<SchedulableTicket['severity'], number> = {
  CRITICAL: 60,
  HIGH: 120,
  MEDIUM: 240,
  LOW: 480,
};

/**
 * Default MAMCET IT Block maintenance & technical support roster
 * used cleanly whenever dedicated technician accounts are not yet populated in DB.
 */
export const DEFAULT_MAMCET_TECHNICIANS: TechnicianSlot[] = [
  {
    id: 'tech-it-hardware',
    name: 'Arun Kumar S.',
    teamName: 'IT Technical Support',
    specialtyCategories: [
      'Computer & Peripherals',
      'Network & Internet',
      'Teaching Equipment',
      'computer',
      'network',
      'teaching-equipment',
    ],
    currentLoad: 0,
  },
  {
    id: 'tech-it-network',
    name: 'Karthikeyan R.',
    teamName: 'IT Technical Support',
    specialtyCategories: [
      'Network & Internet',
      'Computer & Peripherals',
      'Teaching Equipment',
      'network',
      'computer',
    ],
    currentLoad: 0,
  },
  {
    id: 'tech-electrical',
    name: 'Muruganandam V.',
    teamName: 'Electrical Maintenance Team',
    specialtyCategories: [
      'Electrical & Power',
      'Safety & Security',
      'electrical',
      'safety-security',
    ],
    currentLoad: 0,
  },
  {
    id: 'tech-plumbing',
    name: 'Selvam P.',
    teamName: 'Maintenance & Plumbing Team',
    specialtyCategories: [
      'Water & Plumbing',
      'Safety & Security',
      'water-plumbing',
    ],
    currentLoad: 0,
  },
  {
    id: 'tech-civil-sanitation',
    name: 'Lakshmi & Civil Crew',
    teamName: 'Civil & Physical Infrastructure Team',
    specialtyCategories: [
      'Furniture & Fixtures',
      'Doors, Windows & Infrastructure',
      'Cleaning & Sanitation',
      'Safety & Security',
      'furniture-fixtures',
      'infrastructure-doors',
      'cleaning-sanitation',
    ],
    currentLoad: 0,
  },
];

export function deriveFloorNumber(
  floorName?: string | null,
  locationName?: string | null
): number {
  const combined = `${floorName || ''} ${locationName || ''}`.toLowerCase();
  if (combined.includes('ground') || combined.includes('floor 0')) return 0;
  if (combined.includes('first') || combined.includes('1st') || combined.includes('floor 1')) {
    return 1;
  }
  if (combined.includes('second') || combined.includes('2nd') || combined.includes('floor 2')) {
    return 2;
  }
  if (combined.includes('third') || combined.includes('3rd') || combined.includes('floor 3')) {
    return 3;
  }
  const digitMatch = combined.match(/floor\s*(\d+)/);
  if (digitMatch) {
    return Number.parseInt(digitMatch[1], 10) || 0;
  }
  return 0;
}

export function toSchedulableTicket(ticket: ProblemTicket): SchedulableTicket {
  const rawSeverity = String(ticket.severity || 'MEDIUM').toUpperCase();
  const severity: SchedulableTicket['severity'] =
    rawSeverity === 'CRITICAL' ||
    rawSeverity === 'HIGH' ||
    rawSeverity === 'MEDIUM' ||
    rawSeverity === 'LOW'
      ? rawSeverity
      : 'MEDIUM';

  return {
    id: ticket.id,
    ticketNumber: ticket.ticketId,
    title: ticket.title,
    category: ticket.categoryName || 'General Infrastructure',
    severity,
    floorNumber: deriveFloorNumber(ticket.floorName, ticket.locationName),
    locationName: ticket.floorName
      ? `${ticket.floorName} • ${ticket.locationName}`
      : ticket.locationName,
    createdAt: ticket.createdAt,
  };
}

export function isActivePendingStatus(status?: string | null): boolean {
  const norm = normalizeTicketStatus(status);
  return norm === 'SUBMITTED' || norm === 'IN_PROGRESS' || norm === 'REOPENED';
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function doesTechnicianMatchTicket(
  tech: TechnicianSlot,
  ticket: SchedulableTicket
): boolean {
  const ticketCat = ticket.category.toLowerCase();
  const ticketTitle = ticket.title.toLowerCase();

  for (const spec of tech.specialtyCategories) {
    const cleanSpec = spec.toLowerCase();
    if (
      ticketCat.includes(cleanSpec) ||
      cleanSpec.includes(ticketCat) ||
      ticketTitle.includes(cleanSpec)
    ) {
      return true;
    }
    const tokens = cleanSpec.split(/[\s&/,-]+/).filter((w) => w.length >= 4);
    if (tokens.some((tok) => ticketCat.includes(tok))) {
      return true;
    }
  }
  return false;
}

interface EvaluationMetrics {
  fitnessScore: number;
  totalTravelFloors: number;
  workloadBalanceScore: number;
  slaPenalty: number;
  assignments: ScheduledAssignment[];
}

function evaluateChromosome(
  chromosome: Chromosome,
  tickets: SchedulableTicket[],
  technicians: TechnicianSlot[]
): EvaluationMetrics {
  const techBuckets: Array<Array<{ ticketIdx: number; orderWeight: number }>> =
    technicians.map(() => []);

  for (let i = 0; i < tickets.length; i++) {
    const gene = chromosome[i];
    const safeTechIdx =
      ((gene.technicianIndex % technicians.length) + technicians.length) %
      technicians.length;
    techBuckets[safeTechIdx].push({
      ticketIdx: i,
      orderWeight: gene.orderWeight,
    });
  }

  let totalSlaPenalty = 0;
  let totalSkillReward = 0;
  let totalTravelFloors = 0;
  const assignments: ScheduledAssignment[] = [];

  for (let techIdx = 0; techIdx < technicians.length; techIdx++) {
    const tech = technicians[techIdx];
    const queue = techBuckets[techIdx].sort((a, b) => a.orderWeight - b.orderWeight);

    let clockMins = Math.max(0, tech.currentLoad) * 20;
    let prevFloor = 0;

    for (let seqIdx = 0; seqIdx < queue.length; seqIdx++) {
      const ticket = tickets[queue[seqIdx].ticketIdx];
      const floorDelta = Math.abs(prevFloor - ticket.floorNumber);
      totalTravelFloors += floorDelta;

      const travelMins = floorDelta * 3 + (seqIdx > 0 ? 4 : 0);
      const repairMins = REPAIR_MINUTES_BY_SEVERITY[ticket.severity];
      const estimatedStartMins = clockMins + travelMins;
      const estimatedCompletionMins = estimatedStartMins + repairMins;
      clockMins = estimatedCompletionMins;
      prevFloor = ticket.floorNumber;

      const sevWeight = SEVERITY_WEIGHT[ticket.severity];
      const slaLimit = SLA_TARGET_MINUTES[ticket.severity];
      const overSlaMins = Math.max(0, estimatedCompletionMins - slaLimit);

      // Weighted completion time + steep SLA breach penalty
      totalSlaPenalty +=
        sevWeight * (estimatedCompletionMins * 0.14) +
        sevWeight * (overSlaMins * 0.45);

      const skillMatched = doesTechnicianMatchTicket(tech, ticket);
      totalSkillReward += skillMatched ? 42 : -26;

      // Priority score combines urgency, age bonus, and specialty confidence
      const ageHours = Math.max(
        0,
        (Date.now() - Date.parse(ticket.createdAt || new Date().toISOString())) /
          3600000
      );
      const safeAgeHours = Number.isFinite(ageHours) ? Math.min(72, ageHours) : 0;
      const priorityScore = Math.round(
        Math.min(
          100,
          sevWeight * 18 + safeAgeHours * 0.35 + (skillMatched ? 18 : 0)
        )
      );

      assignments.push({
        ticketId: ticket.id,
        ticketNumber: ticket.ticketNumber,
        title: ticket.title,
        locationName: ticket.locationName,
        floorNumber: ticket.floorNumber,
        severity: ticket.severity,
        category: ticket.category,
        technicianId: tech.id,
        technicianName: tech.name,
        teamName: tech.teamName,
        sequenceOrder: seqIdx + 1,
        estimatedStartMins,
        estimatedCompletionMins,
        priorityScore,
      });
    }
  }

  // Workload balance standard deviation across all technicians
  const loads = technicians.map(
    (tech, idx) => techBuckets[idx].length + tech.currentLoad
  );
  const meanLoad =
    loads.reduce((sum, val) => sum + val, 0) / Math.max(1, technicians.length);
  const variance =
    loads.reduce((sum, val) => sum + Math.pow(val - meanLoad, 2), 0) /
    Math.max(1, technicians.length);
  const stdDev = Math.sqrt(variance);

  const workloadPenalty = stdDev * 24;
  const travelPenalty = totalTravelFloors * 14;
  const workloadBalanceScore = Math.round(
    Math.max(0, Math.min(100, 100 - stdDev * 25))
  );

  // Base baseline + rewards - penalties
  const rawFitness =
    tickets.length * 60 +
    totalSkillReward -
    totalSlaPenalty -
    travelPenalty -
    workloadPenalty;

  // Deterministic ordering in returned table (critical/urgent & earliest start first)
  assignments.sort((a, b) => {
    if (a.estimatedStartMins !== b.estimatedStartMins) {
      return a.estimatedStartMins - b.estimatedStartMins;
    }
    return b.priorityScore - a.priorityScore;
  });

  return {
    fitnessScore: Number(rawFitness.toFixed(2)),
    totalTravelFloors,
    workloadBalanceScore,
    slaPenalty: totalSlaPenalty,
    assignments,
  };
}

function buildBaselineNaiveSlaPenalty(
  tickets: SchedulableTicket[],
  technicians: TechnicianSlot[]
): number {
  const naiveChromosome: Chromosome = tickets.map((_, idx) => ({
    technicianIndex: idx % technicians.length,
    orderWeight: idx / Math.max(1, tickets.length),
  }));
  return evaluateChromosome(naiveChromosome, tickets, technicians).slaPenalty;
}

export function optimizeDispatchScheduleGA(
  tickets: SchedulableTicket[],
  techniciansInput: TechnicianSlot[] = DEFAULT_MAMCET_TECHNICIANS,
  options: GaOptimizerOptions = {}
): GaScheduleResult {
  const technicians =
    techniciansInput.length > 0 ? techniciansInput : DEFAULT_MAMCET_TECHNICIANS;

  if (tickets.length === 0) {
    return {
      assignments: [],
      fitnessScore: 100,
      generationsRun: 0,
      slaRiskReductionPct: 0,
      totalTravelFloors: 0,
      workloadBalanceScore: 100,
    };
  }

  const populationSize = Math.max(10, options.populationSize ?? 40);
  const generations = Math.max(1, options.generations ?? 60);
  const mutationRate = options.mutationRate ?? 0.16;
  const crossoverRate = options.crossoverRate ?? 0.82;
  const eliteCount = Math.min(
    Math.max(1, options.eliteCount ?? 2),
    populationSize
  );
  const rng = createSeededRng(options.seed ?? 20261205);

  const randomGene = (ticket: SchedulableTicket): Gene => ({
    technicianIndex: Math.floor(rng() * technicians.length),
    orderWeight: rng() * (1 / SEVERITY_WEIGHT[ticket.severity]),
  });

  // 1. Initialize Population (including 1 domain-informed warm-start chromosome)
  let population: Chromosome[] = [];

  const warmStart: Chromosome = tickets.map((t) => {
    const matchingIdx = technicians.findIndex((tech) =>
      doesTechnicianMatchTicket(tech, t)
    );
    return {
      technicianIndex: matchingIdx >= 0 ? matchingIdx : 0,
      orderWeight: (5 - SEVERITY_WEIGHT[t.severity]) * 0.2 + t.floorNumber * 0.05,
    };
  });
  population.push(warmStart);

  while (population.length < populationSize) {
    population.push(tickets.map((t) => randomGene(t)));
  }

  const tournamentSelect = (
    scored: Array<{ chromosome: Chromosome; evalResult: EvaluationMetrics }>
  ): Chromosome => {
    const k = Math.min(3, scored.length);
    let best = scored[Math.floor(rng() * scored.length)];
    for (let i = 1; i < k; i++) {
      const candidate = scored[Math.floor(rng() * scored.length)];
      if (candidate.evalResult.fitnessScore > best.evalResult.fitnessScore) {
        best = candidate;
      }
    }
    return best.chromosome;
  };

  const crossover = (parentA: Chromosome, parentB: Chromosome): Chromosome => {
    if (rng() > crossoverRate || tickets.length < 2) {
      return parentA.map((g) => ({ ...g }));
    }
    const splitPoint = Math.floor(rng() * tickets.length);
    return parentA.map((geneA, idx) => {
      const geneB = parentB[idx];
      if (idx < splitPoint) {
        return { ...geneA };
      }
      // Uniform micro-blend on orderWeight past crossover cut
      return {
        technicianIndex: rng() < 0.8 ? geneB.technicianIndex : geneA.technicianIndex,
        orderWeight: geneB.orderWeight,
      };
    });
  };

  const mutate = (chromosome: Chromosome): Chromosome => {
    const copy = chromosome.map((g) => ({ ...g }));
    for (let i = 0; i < copy.length; i++) {
      if (rng() < mutationRate) {
        if (rng() < 0.55) {
          // Technician reassignment mutation (prefer skill-aligned 50% of the time)
          const matchingIndices = technicians
            .map((tech, idx) => (doesTechnicianMatchTicket(tech, tickets[i]) ? idx : -1))
            .filter((idx) => idx >= 0);

          if (matchingIndices.length > 0 && rng() < 0.65) {
            copy[i].technicianIndex =
              matchingIndices[Math.floor(rng() * matchingIndices.length)];
          } else {
            copy[i].technicianIndex = Math.floor(rng() * technicians.length);
          }
        } else {
          // Sequence swap or orderWeight perturbation mutation
          if (copy.length > 1 && rng() < 0.5) {
            const j = Math.floor(rng() * copy.length);
            const tmpOrder = copy[i].orderWeight;
            copy[i].orderWeight = copy[j].orderWeight;
            copy[j].orderWeight = tmpOrder;
          } else {
            copy[i].orderWeight = Math.max(
              0,
              Math.min(1, copy[i].orderWeight + (rng() - 0.5) * 0.35)
            );
          }
        }
      }
    }
    return copy;
  };

  let bestOverall: { chromosome: Chromosome; evalResult: EvaluationMetrics } | null =
    null;

  // 2. Run Evolutionary Generations
  for (let gen = 0; gen < generations; gen++) {
    const scored = population
      .map((chromosome) => ({
        chromosome,
        evalResult: evaluateChromosome(chromosome, tickets, technicians),
      }))
      .sort((a, b) => b.evalResult.fitnessScore - a.evalResult.fitnessScore);

    if (
      !bestOverall ||
      scored[0].evalResult.fitnessScore > bestOverall.evalResult.fitnessScore
    ) {
      bestOverall = scored[0];
    }

    const nextPopulation: Chromosome[] = [];

    // Elitism: preserve top eliteCount chromosomes verbatim
    for (let e = 0; e < eliteCount; e++) {
      nextPopulation.push(scored[e].chromosome.map((g) => ({ ...g })));
    }

    while (nextPopulation.length < populationSize) {
      const p1 = tournamentSelect(scored);
      const p2 = tournamentSelect(scored);
      const child = mutate(crossover(p1, p2));
      nextPopulation.push(child);
    }

    population = nextPopulation;
  }

  const finalWinner =
    bestOverall || {
      chromosome: population[0],
      evalResult: evaluateChromosome(population[0], tickets, technicians),
    };

  const baselinePenalty = buildBaselineNaiveSlaPenalty(tickets, technicians);
  const optimizedPenalty = finalWinner.evalResult.slaPenalty;
  const rawReduction =
    baselinePenalty > 0
      ? ((baselinePenalty - optimizedPenalty) / baselinePenalty) * 100
      : 0;
  const slaRiskReductionPct = Number(
    Math.max(0, Math.min(95, rawReduction)).toFixed(1)
  );

  return {
    assignments: finalWinner.evalResult.assignments,
    fitnessScore: finalWinner.evalResult.fitnessScore,
    generationsRun: generations,
    slaRiskReductionPct,
    totalTravelFloors: finalWinner.evalResult.totalTravelFloors,
    workloadBalanceScore: finalWinner.evalResult.workloadBalanceScore,
  };
}
