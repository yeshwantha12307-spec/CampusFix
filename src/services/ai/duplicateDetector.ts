import { Complaint, ComplaintLocation } from '../../types';

export interface DuplicateDetectionResult {
  hasDuplicate: boolean;
  duplicateScore: number; // 0 to 100
  matchedComplaint?: Complaint;
  reason?: string;
  affectedStudentsCount: number;
}

/**
 * Intelligent Duplicate Complaint Detection Engine
 * Identifies when multiple students report the same physical issue in the same campus location.
 */
export function detectDuplicateComplaint(
  incoming: {
    title: string;
    description: string;
    category: string;
    location: ComplaintLocation;
  },
  existingComplaints: Complaint[]
): DuplicateDetectionResult {
  const activeComplaints = existingComplaints.filter(
    (c) => c.status !== 'Resolved' && c.status !== 'Rejected'
  );

  const incomingBuilding = incoming.location.building.trim().toLowerCase();
  const incomingFloor = incoming.location.floor.trim().toLowerCase();
  const incomingRoom = incoming.location.room.trim().toLowerCase();
  const incomingCategory = incoming.category.toLowerCase();
  const incomingText = `${incoming.title} ${incoming.description}`.toLowerCase();

  for (const existing of activeComplaints) {
    const exBuilding = existing.location.building.trim().toLowerCase();
    const exFloor = existing.location.floor.trim().toLowerCase();
    const exRoom = existing.location.room.trim().toLowerCase();
    const exCategory = existing.category.toLowerCase();
    const exText = `${existing.title} ${existing.description}`.toLowerCase();

    // Location Match Calculation
    const sameBuilding = incomingBuilding === exBuilding || incomingBuilding.includes(exBuilding) || exBuilding.includes(incomingBuilding);
    const sameFloor = incomingFloor === exFloor;
    const sameRoom = incomingRoom === exRoom || incomingRoom.includes(exRoom) || exRoom.includes(incomingRoom);

    if (sameBuilding && sameFloor && (sameRoom || incomingCategory === exCategory)) {
      // Check content semantic similarity via keyword overlap
      const incomingWords = new Set(
        incomingText
          .replace(/[^\w\s]/g, '')
          .split(/\s+/)
          .filter((w) => w.length > 3)
      );
      const existingWords = new Set(
        exText
          .replace(/[^\w\s]/g, '')
          .split(/\s+/)
          .filter((w) => w.length > 3)
      );

      let commonWords = 0;
      incomingWords.forEach((word) => {
        if (existingWords.has(word)) commonWords++;
      });

      const similarityRatio = commonWords / Math.max(incomingWords.size, 1);
      const isSameCategory = incomingCategory === exCategory;

      let score = 0;
      if (sameBuilding && sameFloor && sameRoom) score += 55;
      if (isSameCategory) score += 25;
      if (similarityRatio > 0.2) score += 20;

      if (score >= 65) {
        return {
          hasDuplicate: true,
          duplicateScore: Math.min(score, 98),
          matchedComplaint: existing,
          reason: `Active issue found in ${existing.location.building}, ${existing.location.room} for ${existing.category}.`,
          affectedStudentsCount: (existing.affectedStudentsCount || 1) + 1,
        };
      }
    }
  }

  return {
    hasDuplicate: false,
    duplicateScore: 0,
    affectedStudentsCount: 1,
  };
}
