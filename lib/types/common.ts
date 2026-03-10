export type ForecastPointKind =
  | "start"
  | "north"
  | "south"
  | "east"
  | "west"
  | "offshore"
  | "custom";

export type ForecastPoint = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  kind: ForecastPointKind;
};
