import type { ForecastPoint } from "@/lib/types/common";

export type ForecastModel = "best" | "gfs" | "ecmwf";
export type ForecastWindow = "next6h" | "today" | "tomorrow" | "regatta" | "7d";

export type AtmosphericHour = {
  time: string;
  windSpeedKn: number;
  windDirectionDeg: number;
  windGustKn: number;
  precipitationProbability?: number;
  showersMm?: number;
  weatherCode?: number;
  cape?: number;
  visibilityM?: number;
  pressureMslHpa?: number;
};

export type PointForecast = {
  point: ForecastPoint;
  hours: AtmosphericHour[];
};

export type ForecastResponse = {
  model: ForecastModel;
  window: ForecastWindow;
  generatedAt: string;
  points: PointForecast[];
};
import type { ForecastPoint } from "@/lib/types/common";

export type ForecastModel = "best" | "gfs" | "ecmwf";
export type ForecastWindow = "next6h" | "today" | "tomorrow" | "regatta" | "7d";

export type AtmosphericHour = {
  time: string;
  windSpeedKn: number;
  windDirectionDeg: number;
  windGustKn: number;
  precipitationProbability?: number;
  showersMm?: number;
  weatherCode?: number;
  cape?: number;
  visibilityM?: number;
  pressureMslHpa?: number;
};

export type PointForecast = {
  point: ForecastPoint;
  hours: AtmosphericHour[];
};

export type ForecastResponse = {
  model: ForecastModel;
  window: ForecastWindow;
  generatedAt: string;
  points: PointForecast[];
};
