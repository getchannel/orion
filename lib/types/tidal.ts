export type TidalPhase = "high" | "low";
export type TidalTrend = "rising" | "falling";
export type CurrentPhase = "flood" | "ebb" | "slack";

export type TideExtreme = {
  time: string;
  heightM: number;
  phase: TidalPhase;
};

export type TidalHeightHour = {
  time: string;
  heightM: number;
  trend: TidalTrend;
};

export type TidalObservation = {
  time: string;
  windSpeedKn?: number;
  windDirectionDeg?: number;
  windGustKn?: number;
  pressureMslHpa?: number;
  airTempC?: number;
  waterTempC?: number;
};

export type TidalResponse = {
  stationId: string;
  stationName: string;
  generatedAt: string;
  extremes: TideExtreme[];
  hourly: TidalHeightHour[];
  observations: TidalObservation[];
  error?: string;
};

export type WindObservation = {
  stationId: string;
  stationName: string;
  time: string;
  windSpeedKn: number;
  windDirectionDeg: number;
  windGustKn?: number;
  pressureMslHpa?: number;
  tempC?: number;
  source: "ndbc" | "asos" | "coops";
};

export type ObservationsResponse = {
  generatedAt: string;
  stations: WindObservation[];
};
