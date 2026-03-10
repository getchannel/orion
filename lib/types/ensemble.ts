export type EnsembleHour = {
  time: string;
  windP10: number;
  windP25: number;
  windP50: number;
  windP75: number;
  windP90: number;
  gustP50: number;
  gustP90: number;
  /** Circular standard deviation of wind direction across members, in degrees */
  dirSpreadDeg: number;
};

export type EnsembleResponse = {
  generatedAt: string;
  window: string;
  pointId: string;
  hours: EnsembleHour[];
  /** 0–100. Start at 100, penalise for wide speed spread and directional variance */
  agreementScore: number;
};
