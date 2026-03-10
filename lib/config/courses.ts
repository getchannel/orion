export type MarkRole =
  | "start"
  | "weather"
  | "reach1"
  | "reach2"
  | "leeward"
  | "finish"
  | "rounding";

export type LegType = "upwind" | "downwind" | "reach";

export type CourseMark = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  role: MarkRole;
  forecastPointId?: string;
};

export type CourseLeg = {
  id: string;
  fromId: string;
  toId: string;
  name: string;
  type: LegType;
};

export type CourseTemplate = {
  id: string;
  name: string;
  type: "4buoy" | "around-island" | "windward-leeward";
  marks: CourseMark[];
  legs: CourseLeg[];
};

export type IslandPassage = {
  id: string;
  name: string;
  description: string;
  waypoints: Array<{ latitude: number; longitude: number }>;
  forecastPointId: string;
};

/**
 * Standard St. Barths 4-buoy windward/leeward course.
 * Mark positions are approximate — adjust to match the actual set course.
 */
export const STBARTHS_4BUOY: CourseTemplate = {
  id: "stbarths_4buoy",
  name: "St. Barths 4-Buoy",
  type: "4buoy",
  marks: [
    {
      id: "start",
      name: "Start / Finish",
      latitude: 17.896,
      longitude: -62.852,
      role: "start",
      forecastPointId: "gustavia",
    },
    {
      id: "weather",
      name: "Weather Mark",
      latitude: 17.97,
      longitude: -62.85,
      role: "weather",
      forecastPointId: "north",
    },
    {
      id: "reach1",
      name: "Reach Mark 1 (NE)",
      latitude: 17.95,
      longitude: -62.77,
      role: "reach1",
      forecastPointId: "ne",
    },
    {
      id: "reach2",
      name: "Reach Mark 2 (SE)",
      latitude: 17.84,
      longitude: -62.77,
      role: "reach2",
      forecastPointId: "se",
    },
    {
      id: "leeward",
      name: "Leeward Mark",
      latitude: 17.84,
      longitude: -62.85,
      role: "leeward",
      forecastPointId: "south",
    },
  ],
  legs: [
    {
      id: "leg1",
      fromId: "start",
      toId: "weather",
      name: "Beat to Weather",
      type: "upwind",
    },
    {
      id: "leg2",
      fromId: "weather",
      toId: "reach1",
      name: "Starboard Reach",
      type: "reach",
    },
    {
      id: "leg3",
      fromId: "reach1",
      toId: "reach2",
      name: "Port Reach",
      type: "reach",
    },
    {
      id: "leg4",
      fromId: "reach2",
      toId: "leeward",
      name: "Run to Leeward",
      type: "downwind",
    },
    {
      id: "leg5",
      fromId: "leeward",
      toId: "start",
      name: "Final Beat",
      type: "upwind",
    },
  ],
};

/**
 * Around-island course: clockwise circumnavigation of St. Barths.
 * Uses the 8 existing forecast points as rounding marks.
 */
export const STBARTHS_AROUND_ISLAND: CourseTemplate = {
  id: "stbarths_around_island",
  name: "Around St. Barths",
  type: "around-island",
  marks: [
    {
      id: "start",
      name: "Start / Finish",
      latitude: 17.896,
      longitude: -62.852,
      role: "start",
      forecastPointId: "gustavia",
    },
    {
      id: "nw_mark",
      name: "NW Mark",
      latitude: 17.98,
      longitude: -62.92,
      role: "rounding",
      forecastPointId: "nw",
    },
    {
      id: "north_mark",
      name: "North Mark",
      latitude: 17.98,
      longitude: -62.84,
      role: "rounding",
      forecastPointId: "north",
    },
    {
      id: "ne_mark",
      name: "NE Mark",
      latitude: 17.97,
      longitude: -62.76,
      role: "rounding",
      forecastPointId: "ne",
    },
    {
      id: "east_mark",
      name: "East Mark",
      latitude: 17.91,
      longitude: -62.74,
      role: "rounding",
      forecastPointId: "east",
    },
    {
      id: "se_mark",
      name: "SE Mark",
      latitude: 17.83,
      longitude: -62.76,
      role: "rounding",
      forecastPointId: "se",
    },
    {
      id: "south_mark",
      name: "South Mark",
      latitude: 17.82,
      longitude: -62.84,
      role: "rounding",
      forecastPointId: "south",
    },
  ],
  legs: [
    {
      id: "leg_start_nw",
      fromId: "start",
      toId: "nw_mark",
      name: "NW Passage",
      type: "reach",
    },
    {
      id: "leg_nw_north",
      fromId: "nw_mark",
      toId: "north_mark",
      name: "North Shore",
      type: "reach",
    },
    {
      id: "leg_north_ne",
      fromId: "north_mark",
      toId: "ne_mark",
      name: "NE Corner",
      type: "reach",
    },
    {
      id: "leg_ne_east",
      fromId: "ne_mark",
      toId: "east_mark",
      name: "East Passage",
      type: "reach",
    },
    {
      id: "leg_east_se",
      fromId: "east_mark",
      toId: "se_mark",
      name: "SE Turn",
      type: "reach",
    },
    {
      id: "leg_se_south",
      fromId: "se_mark",
      toId: "south_mark",
      name: "South Shore",
      type: "reach",
    },
    {
      id: "leg_south_start",
      fromId: "south_mark",
      toId: "start",
      name: "Finish Run",
      type: "reach",
    },
  ],
};

/**
 * Island passage options for around-island route optimizer.
 * North vs south routing around key features.
 */
export const ISLAND_PASSAGES: IslandPassage[] = [
  {
    id: "north_shore",
    name: "North Shore Route",
    description: "Exposed north side — more pressure, potential NE acceleration",
    waypoints: [
      { latitude: 17.98, longitude: -62.92 },
      { latitude: 17.98, longitude: -62.84 },
      { latitude: 17.97, longitude: -62.76 },
    ],
    forecastPointId: "north",
  },
  {
    id: "south_shore",
    name: "South Shore Route",
    description: "Sheltered south side — more current influence, potentially smoother water",
    waypoints: [
      { latitude: 17.84, longitude: -62.77 },
      { latitude: 17.82, longitude: -62.84 },
    ],
    forecastPointId: "south",
  },
];

export const ALL_COURSES = [STBARTHS_4BUOY, STBARTHS_AROUND_ISLAND];
