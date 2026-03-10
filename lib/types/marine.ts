export type MarineHour = {
  time: string;
  waveHeightM: number;
  waveDirectionDeg: number;
  wavePeriodS: number;
  windWaveHeightM: number;
  windWaveDirectionDeg: number;
  windWavePeriodS: number;
  swellHeightM: number;
  swellDirectionDeg: number;
  swellPeriodS: number;
  oceanCurrentKn?: number;
  oceanCurrentDirectionDeg?: number;
  sstC?: number;
};

export type PointMarine = {
  pointId: string;
  pointName: string;
  hours: MarineHour[];
};

export type MarineResponse = {
  generatedAt: string;
  window: string;
  points: PointMarine[];
};
