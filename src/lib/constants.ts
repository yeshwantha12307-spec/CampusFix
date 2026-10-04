// ==============================================================================
// CAMPUSFIX AI — INSTITUTIONAL CONSTANTS & SEED DATA
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import {
  College,
  Department,
  Building,
  Floor,
  LocationItem,
  ProblemCategory,
  ProblemType,
  ResponsibleTeam,
  RoutingRule,
  User,
} from '@/types';

export const INSTITUTION = {
  name: 'M.A.M. College of Engineering & Technology',
  shortName: 'MAMCET',
  department: 'Department of Information Technology',
  tagline: 'Science is about knowing, Engineering is about doing',
  logoUrl: '/images/mamcet-logo.png',
  heroImageEntrance: '/images/mamcet-campus-entrance.png',
  heroImageReflection: '/images/mamcet-campus-reflection.png',
  domain: 'mamcet.com',
  colors: {
    navy: '#0B1B3D',
    navyDark: '#071228',
    navyLight: '#183060',
    crimson: '#A6192E',
    crimsonDark: '#851223',
    crimsonLight: '#C7243B',
    slate: '#64748B',
    lightBg: '#F8FAFC',
    cardBg: '#FFFFFF',
    border: '#E2E8F0',
  },
};

export const INITIAL_COLLEGE: College = {
  id: 'col-mamcet',
  name: 'M.A.M. College of Engineering & Technology',
  shortCode: 'MAMCET',
  tagline: 'Science is about knowing, Engineering is about doing',
  logoUrl: '/images/mamcet-logo.png',
};

export const INITIAL_DEPARTMENT: Department = {
  id: 'dept-it',
  collegeId: 'col-mamcet',
  name: 'Department of Information Technology',
  shortCode: 'IT',
  description: 'Undergraduate and postgraduate technology education emphasizing hands-on engineering, software innovation, and collaborative problem-solving.',
};

export const INITIAL_BUILDING: Building = {
  id: 'bldg-it',
  collegeId: 'col-mamcet',
  name: 'IT Block',
  code: 'IT-BLK',
  description: 'Primary academic and laboratory building for the Department of Information Technology.',
};

export const INITIAL_FLOORS: Floor[] = [
  { id: 'floor-g', buildingId: 'bldg-it', name: 'Ground Floor', floorNumber: 0 },
  { id: 'floor-1', buildingId: 'bldg-it', name: 'First Floor', floorNumber: 1 },
];

// Ground Floor & First Floor Locations strictly adhering to Section 11
export const INITIAL_LOCATIONS: LocationItem[] = [
  // GROUND FLOOR
  {
    id: 'loc-g-handwash',
    floorId: 'floor-g',
    floorName: 'Ground Floor',
    floorNumber: 0,
    buildingName: 'IT Block',
    name: 'Handwash Area',
    locationType: 'HANDWASH',
    isActive: true,
  },
  {
    id: 'loc-g-lab-1',
    floorId: 'floor-g',
    floorName: 'Ground Floor',
    floorNumber: 0,
    buildingName: 'IT Block',
    name: 'Lab 1',
    locationType: 'LAB',
    departmentId: 'dept-it',
    isActive: true,
  },
  {
    id: 'loc-g-lab-2',
    floorId: 'floor-g',
    floorName: 'Ground Floor',
    floorNumber: 0,
    buildingName: 'IT Block',
    name: 'Lab 2',
    locationType: 'LAB',
    departmentId: 'dept-it',
    isActive: true,
  },
  {
    id: 'loc-g-lab-3',
    floorId: 'floor-g',
    floorName: 'Ground Floor',
    floorNumber: 0,
    buildingName: 'IT Block',
    name: 'Lab 3',
    locationType: 'LAB',
    departmentId: 'dept-it',
    isActive: true,
  },
  {
    id: 'loc-g-restroom-boys',
    floorId: 'floor-g',
    floorName: 'Ground Floor',
    floorNumber: 0,
    buildingName: 'IT Block',
    name: 'Boys Restroom',
    locationType: 'RESTROOM',
    isActive: true,
  },
  {
    id: 'loc-g-staircase',
    floorId: 'floor-g',
    floorName: 'Ground Floor',
    floorNumber: 0,
    buildingName: 'IT Block',
    name: 'Staircase / Common Area',
    locationType: 'STAIRCASE_COMMON',
    isActive: true,
  },

  // FIRST FLOOR
  {
    id: 'loc-1-handwash',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'Handwash Area',
    locationType: 'HANDWASH',
    isActive: true,
  },
  {
    id: 'loc-1-water-point',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'Drinking Water Point',
    locationType: 'HANDWASH',
    isActive: true,
  },
  {
    id: 'loc-1-hod-room',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'HOD Room',
    locationType: 'OFFICE',
    departmentId: 'dept-it',
    isActive: true,
  },
  {
    id: 'loc-1-staff-room',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'Staff Room',
    locationType: 'OFFICE',
    departmentId: 'dept-it',
    isActive: true,
  },
  {
    id: 'loc-1-class-1',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'Classroom 1',
    locationType: 'CLASSROOM',
    departmentId: 'dept-it',
    isActive: true,
  },
  {
    id: 'loc-1-class-2',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'Classroom 2',
    locationType: 'CLASSROOM',
    departmentId: 'dept-it',
    isActive: true,
  },
  {
    id: 'loc-1-class-3',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'Classroom 3',
    locationType: 'CLASSROOM',
    departmentId: 'dept-it',
    isActive: true,
  },
  {
    id: 'loc-1-restroom-girls',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'Girls Restroom',
    locationType: 'RESTROOM',
    isActive: true,
  },
  {
    id: 'loc-1-staircase',
    floorId: 'floor-1',
    floorName: 'First Floor',
    floorNumber: 1,
    buildingName: 'IT Block',
    name: 'Staircase / Common Area',
    locationType: 'STAIRCASE_COMMON',
    isActive: true,
  },
];

// Responsible Teams (Maintenance & Institutional departments)
export const INITIAL_RESPONSIBLE_TEAMS: ResponsibleTeam[] = [
  {
    id: 'team-it-tech',
    name: 'IT Technical Support',
    code: 'IT_TECH',
    contactEmail: 'it.support@mamcet.com',
    description: 'Hardware, operating systems, network cables, lab computers, switches, and teaching projectors.',
  },
  {
    id: 'team-plumbing',
    name: 'Maintenance & Plumbing Team',
    code: 'MAINT_PLUMB',
    contactEmail: 'plumbing.maint@mamcet.com',
    description: 'Water pipelines, taps, drainage, washbasins, flush systems, and water supply valves.',
  },
  {
    id: 'team-electrical',
    name: 'Electrical Maintenance Team',
    code: 'MAINT_ELEC',
    contactEmail: 'electrical.maint@mamcet.com',
    description: 'Lighting fixtures, switchboards, MCBs, ceiling fans, UPS connections, and wiring.',
  },
  {
    id: 'team-housekeeping',
    name: 'Housekeeping & Sanitation Team',
    code: 'HOUSEKEEPING',
    contactEmail: 'housekeeping@mamcet.com',
    description: 'Routine cleaning, floor mopping, trash disposal, hygiene maintenance, and sanitization.',
  },
  {
    id: 'team-civil',
    name: 'Civil & Physical Infrastructure Team',
    code: 'CIVIL_INFRA',
    contactEmail: 'civil.infra@mamcet.com',
    description: 'Doors, windows, desks, benches, floor tiles, stairs, handrails, and structural fixtures.',
  },
];

// Problem Categories & Location Mappings (strictly adhering to Section 12)
export const INITIAL_CATEGORIES: ProblemCategory[] = [
  {
    id: 'cat-computer',
    name: 'Computer & Peripherals',
    slug: 'computer',
    icon: 'Monitor',
    description: 'Issues with computer terminals, monitors, keyboards, mice, or workstation power.',
    locationTypes: ['LAB', 'OFFICE', 'SERVER_ROOM'],
  },
  {
    id: 'cat-network',
    name: 'Network & Internet',
    slug: 'network',
    icon: 'Wifi',
    description: 'LAN cable failure, network switch outage, Wi-Fi connectivity, or IP routing issues.',
    locationTypes: ['LAB', 'CLASSROOM', 'OFFICE', 'SERVER_ROOM'],
  },
  {
    id: 'cat-electrical',
    name: 'Electrical & Power',
    slug: 'electrical',
    icon: 'Zap',
    description: 'Lights, ceiling fans, power sockets, switchboards, or power tripping.',
    locationTypes: ['LAB', 'CLASSROOM', 'RESTROOM', 'STAIRCASE_COMMON', 'OFFICE', 'SERVER_ROOM'],
  },
  {
    id: 'cat-teaching-equip',
    name: 'Teaching Equipment',
    slug: 'teaching-equipment',
    icon: 'Presentation',
    description: 'Classroom projector, smart board, audio system, or display cables.',
    locationTypes: ['CLASSROOM'],
  },
  {
    id: 'cat-water',
    name: 'Water & Plumbing',
    slug: 'water-plumbing',
    icon: 'Droplets',
    description: 'Water leakage, pipe burst, tap failure, basin blockage, or lack of water supply.',
    locationTypes: ['RESTROOM', 'HANDWASH', 'LAB', 'STAIRCASE_COMMON'],
  },
  {
    id: 'cat-sanitation',
    name: 'Cleaning & Sanitation',
    slug: 'cleaning-sanitation',
    icon: 'Sparkles',
    description: 'Litter, uncleaned areas, wet/slippery flooring, or waste bin overflow.',
    locationTypes: ['LAB', 'CLASSROOM', 'RESTROOM', 'HANDWASH', 'STAIRCASE_COMMON', 'OFFICE'],
  },
  {
    id: 'cat-furniture',
    name: 'Furniture & Fixtures',
    slug: 'furniture-fixtures',
    icon: 'Armchair',
    description: 'Broken chairs, damaged desks, loose benches, or podium damage.',
    locationTypes: ['LAB', 'CLASSROOM', 'OFFICE'],
  },
  {
    id: 'cat-infra-doors',
    name: 'Doors, Windows & Infrastructure',
    slug: 'infrastructure-doors',
    icon: 'DoorClosed',
    description: 'Broken window panes, stuck doors, lock issues, stair railings, or loose tiles.',
    locationTypes: ['CLASSROOM', 'LAB', 'RESTROOM', 'STAIRCASE_COMMON', 'OFFICE'],
  },
  {
    id: 'cat-safety',
    name: 'Safety & Security',
    slug: 'safety-security',
    icon: 'ShieldAlert',
    description: 'Slippery stairs, exposed wiring, loose railing, or hazard risk.',
    locationTypes: ['STAIRCASE_COMMON', 'RESTROOM', 'LAB', 'CLASSROOM', 'SERVER_ROOM'],
  },
];

// Problem Types mapped to categories
export const INITIAL_PROBLEM_TYPES: ProblemType[] = [
  // Computer
  { id: 'type-pc-boot', categoryId: 'cat-computer', name: 'PC Not Powering On / Boot Failure', defaultSeverity: 'MEDIUM', estimatedResolutionHours: 12 },
  { id: 'type-monitor-blank', categoryId: 'cat-computer', name: 'Monitor Display Blank / Glitching', defaultSeverity: 'LOW', estimatedResolutionHours: 24 },
  { id: 'type-peripheral-fault', categoryId: 'cat-computer', name: 'Keyboard / Mouse Not Responding', defaultSeverity: 'LOW', estimatedResolutionHours: 24 },
  { id: 'type-os-crash', categoryId: 'cat-computer', name: 'OS Error / Software Freeze', defaultSeverity: 'MEDIUM', estimatedResolutionHours: 12 },

  // Network
  { id: 'type-lan-disconnect', categoryId: 'cat-network', name: 'LAN Cable Broken / No Connection', defaultSeverity: 'MEDIUM', estimatedResolutionHours: 12 },
  { id: 'type-switch-down', categoryId: 'cat-network', name: 'Lab Network Switch Outage (Whole Row Down)', defaultSeverity: 'HIGH', estimatedResolutionHours: 6 },
  { id: 'type-wifi-weak', categoryId: 'cat-network', name: 'Wi-Fi Signal Unreachable / Constant Drops', defaultSeverity: 'LOW', estimatedResolutionHours: 24 },

  // Electrical
  { id: 'type-light-off', categoryId: 'cat-electrical', name: 'Tubelight / LED Panel Not Working', defaultSeverity: 'MEDIUM', estimatedResolutionHours: 24 },
  { id: 'type-fan-noise', categoryId: 'cat-electrical', name: 'Ceiling Fan Not Rotating / Heavy Noise', defaultSeverity: 'LOW', estimatedResolutionHours: 36 },
  { id: 'type-socket-spark', categoryId: 'cat-electrical', name: 'Power Socket Damaged / Sparking (Hazard)', defaultSeverity: 'HIGH', estimatedResolutionHours: 4 },
  { id: 'type-mcb-trip', categoryId: 'cat-electrical', name: 'Circuit Breaker Tripped / Lab Power Cut', defaultSeverity: 'HIGH', estimatedResolutionHours: 4 },

  // Teaching Equipment
  { id: 'type-proj-lamp', categoryId: 'cat-teaching-equip', name: 'Projector Not Turning On / Lamp Off', defaultSeverity: 'HIGH', estimatedResolutionHours: 6 },
  { id: 'type-hdmi-cable', categoryId: 'cat-teaching-equip', name: 'Projector HDMI / VGA Cable Broken', defaultSeverity: 'MEDIUM', estimatedResolutionHours: 12 },
  { id: 'type-audio-mic', categoryId: 'cat-teaching-equip', name: 'Podium Microphone / Speaker Feedback', defaultSeverity: 'LOW', estimatedResolutionHours: 24 },

  // Water & Plumbing
  { id: 'type-tap-leak', categoryId: 'cat-water', name: 'Continuous Tap Dripping / Gasket Loose', defaultSeverity: 'MEDIUM', estimatedResolutionHours: 12 },
  { id: 'type-pipe-burst', categoryId: 'cat-water', name: 'Major Water Pipe Leakage / Lab Flooding Risk', defaultSeverity: 'HIGH', estimatedResolutionHours: 2 },
  { id: 'type-basin-block', categoryId: 'cat-water', name: 'Washbasin Drainage Blocked / Overflow', defaultSeverity: 'HIGH', estimatedResolutionHours: 6 },
  { id: 'type-no-water', categoryId: 'cat-water', name: 'No Water Supply in Restroom / Water Point', defaultSeverity: 'HIGH', estimatedResolutionHours: 4 },

  // Sanitation
  { id: 'type-restroom-cleaning', categoryId: 'cat-sanitation', name: 'Restroom Sanitation Required / Odor', defaultSeverity: 'HIGH', estimatedResolutionHours: 4 },
  { id: 'type-floor-dust', categoryId: 'cat-sanitation', name: 'Lab / Classroom Floor Needs Mopping', defaultSeverity: 'LOW', estimatedResolutionHours: 24 },
  { id: 'type-bin-overflow', categoryId: 'cat-sanitation', name: 'Waste Bins Full / Spilling Over', defaultSeverity: 'LOW', estimatedResolutionHours: 12 },

  // Furniture
  { id: 'type-chair-broken', categoryId: 'cat-furniture', name: 'Lab Chair Backrest / Wheel Broken', defaultSeverity: 'LOW', estimatedResolutionHours: 48 },
  { id: 'type-desk-wobble', categoryId: 'cat-furniture', name: 'Student Desk Unstable / Loose Screws', defaultSeverity: 'LOW', estimatedResolutionHours: 48 },

  // Doors & Windows
  { id: 'type-door-lock', categoryId: 'cat-infra-doors', name: 'Door Handle / Lock Jammed', defaultSeverity: 'MEDIUM', estimatedResolutionHours: 12 },
  { id: 'type-window-latch', categoryId: 'cat-infra-doors', name: 'Window Latch Damaged / Rain Water Inflow', defaultSeverity: 'MEDIUM', estimatedResolutionHours: 24 },

  // Safety
  { id: 'type-stair-slip', categoryId: 'cat-safety', name: 'Slippery Stairs / Wet Flooring (Fall Risk)', defaultSeverity: 'HIGH', estimatedResolutionHours: 2 },
  { id: 'type-railing-loose', categoryId: 'cat-safety', name: 'Staircase Handrail Loose / Shaky', defaultSeverity: 'CRITICAL', estimatedResolutionHours: 4 },
  { id: 'type-wire-exposed', categoryId: 'cat-safety', name: 'Exposed High-Voltage Wire in Walkway', defaultSeverity: 'CRITICAL', estimatedResolutionHours: 1 },
];

// Configured Intelligent Routing Rules (Section 13: Problem Dept != Responsible Dept)
export const INITIAL_ROUTING_RULES: RoutingRule[] = [
  // 1. Water leakage in IT Lab routes to Maintenance & Plumbing
  {
    id: 'rule-lab-water',
    name: 'Lab Water/Plumbing to Maintenance Team',
    locationType: 'LAB',
    categoryId: 'cat-water',
    responsibleTeamId: 'team-plumbing',
    priority: 100,
    isActive: true,
  },
  // 2. Any tap / plumbing / water issue routes to Maintenance & Plumbing
  {
    id: 'rule-gen-water',
    name: 'General Water & Plumbing to Maintenance Team',
    categoryId: 'cat-water',
    responsibleTeamId: 'team-plumbing',
    priority: 80,
    isActive: true,
  },
  // 3. Electrical in Classroom or Lab routes to Electrical Maintenance
  {
    id: 'rule-electrical',
    name: 'Electrical Issues to Electrical Team',
    categoryId: 'cat-electrical',
    responsibleTeamId: 'team-electrical',
    priority: 90,
    isActive: true,
  },
  // 4. Computer & Peripherals in Lab or Office routes to IT Technical Support
  {
    id: 'rule-computer',
    name: 'Computer & Hardware to IT Technical Support',
    categoryId: 'cat-computer',
    responsibleTeamId: 'team-it-tech',
    priority: 90,
    isActive: true,
  },
  // 5. Network issues route to IT Technical Support
  {
    id: 'rule-network',
    name: 'Network Infrastructure to IT Technical Support',
    categoryId: 'cat-network',
    responsibleTeamId: 'team-it-tech',
    priority: 90,
    isActive: true,
  },
  // 6. Teaching Equipment in Classroom routes to IT Technical Support
  {
    id: 'rule-teaching-equip',
    name: 'Projector & AV to IT Technical Support',
    categoryId: 'cat-teaching-equip',
    responsibleTeamId: 'team-it-tech',
    priority: 90,
    isActive: true,
  },
  // 7. Sanitation & Cleaning routes to Housekeeping
  {
    id: 'rule-sanitation',
    name: 'Cleaning to Housekeeping Team',
    categoryId: 'cat-sanitation',
    responsibleTeamId: 'team-housekeeping',
    priority: 85,
    isActive: true,
  },
  // 8. Civil & Doors & Furniture routes to Civil Team
  {
    id: 'rule-furniture',
    name: 'Furniture to Civil & Infrastructure',
    categoryId: 'cat-furniture',
    responsibleTeamId: 'team-civil',
    priority: 80,
    isActive: true,
  },
  {
    id: 'rule-infra',
    name: 'Doors & Civil Structure to Civil Team',
    categoryId: 'cat-infra-doors',
    responsibleTeamId: 'team-civil',
    priority: 80,
    isActive: true,
  },
  // 9. Safety hazards route based on severity
  {
    id: 'rule-safety-critical',
    name: 'Critical Safety Escalation',
    categoryId: 'cat-safety',
    severity: 'CRITICAL',
    responsibleTeamId: 'team-civil',
    priority: 150,
    isActive: true,
  },
];

// Pre-seeded Demo Accounts for immediate role testing (All strictly @mamcet.com)
export const INITIAL_DEMO_USERS: User[] = [
  {
    id: 'user-student-demo',
    email: 'student.demo@mamcet.com',
    fullName: 'MAMCET IT Student',
    role: 'STUDENT',
    departmentId: 'dept-it',
    departmentName: 'Department of Information Technology',
    isEmailVerified: true,
    createdAt: '2026-09-01T08:00:00Z',
  },
  {
    id: 'user-faculty-demo',
    email: 'faculty.demo@mamcet.com',
    fullName: 'MAMCET IT Faculty Member',
    role: 'FACULTY',
    departmentId: 'dept-it',
    departmentName: 'Department of Information Technology',
    isEmailVerified: true,
    createdAt: '2026-08-15T09:00:00Z',
  },
  {
    id: 'user-it-admin',
    email: 'itadmin@mamcet.com',
    fullName: 'MAMCET IT Department Administrator',
    role: 'IT_ADMIN',
    departmentId: 'dept-it',
    departmentName: 'Department of Information Technology',
    isEmailVerified: true,
    createdAt: '2026-08-01T09:00:00Z',
  },
  {
    id: 'user-technician-demo',
    email: 'technician.demo@mamcet.com',
    fullName: 'MAMCET Lab Hardware Technician',
    role: 'TECHNICIAN',
    departmentId: 'dept-it',
    departmentName: 'Department of Information Technology',
    responsibleTeamId: 'team-it-tech',
    isEmailVerified: true,
    createdAt: '2026-08-01T09:00:00Z',
  },
  {
    id: 'user-maint-staff',
    email: 'maintenance.staff@mamcet.com',
    fullName: 'MAMCET Facilities Maintenance Staff',
    role: 'RESPONSIBLE_STAFF',
    responsibleTeamId: 'team-plumbing',
    isEmailVerified: true,
    createdAt: '2026-08-01T09:00:00Z',
  },
  {
    id: 'user-super-admin',
    email: 'superadmin@mamcet.com',
    fullName: 'MAMCET Institutional Super Admin',
    role: 'SUPER_ADMIN',
    departmentId: 'dept-it',
    departmentName: 'Department of Information Technology',
    isEmailVerified: true,
    createdAt: '2026-07-01T09:00:00Z',
  },
];
