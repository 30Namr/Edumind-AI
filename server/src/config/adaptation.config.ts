export const ADAPTATION_CONFIG = {
  masteryThresholds: {
    relearnBelow: 40,
    practiceBelow: 70,
    intermediateBelow: 85,
    masteredMin: 85,
  },
  retentionRiskThresholds: {
    highRiskBelow: 45,
    mediumRiskBelow: 75,
  },
  spacedIntervalsDays: {
    weak: 0,
    improving: 1,
    strong: 4,
    mastered: 14,
  },
  cognitiveLoad: {
    consecutiveWrongTrigger: 2,
    slowResponseMsTrigger: 90000,
    excessiveSessionMinutes: 75,
  },
};
