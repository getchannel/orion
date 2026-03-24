export type ForecastModel = "best" | "gfs" | "ecmwf" | "icon";
export type ForecastWindow = "next6h" | "today" | "tomorrow" | "regatta" | "7d";

export type AtmosphericHour = {
  time: string;
  windSpeedKn: number;
  windDirectionDeg: number;
  windGustKn: number;
  temperatureF?: number;
  cloudCoverPct?: number;
  precipitationProbability?: number;
  precipitationMm?: number;
  showersMm?: number;
  weatherCode?: number;
  cape?: number;
  visibilityM?: number;
  pressureMslHpa?: number;
};

export type PointForecast = {
  point: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    kind: string;
  };
  hours: AtmosphericHour[];
};

export type ForecastResponse = {
  model: ForecastModel;
  window: ForecastWindow;
  generatedAt: string;
  points: PointForecast[];
};

export type ModelOverlay = {
  model: string;
  label: string;
  color: string;
  hours: AtmosphericHour[];
};

export type NhcWindBand = {
  label: string;
  startTime: string;
  endTime: string;
  windMinKn: number;
  windMaxKn: number;
  dirStr: string;
};
