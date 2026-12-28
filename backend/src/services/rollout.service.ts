export interface RolloutIdentity {
  project_id: string;
  environment_id: string;
  flag_key: string;
  user_id: string;
}

export function isRolloutPercentage(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100;
}

export function userBucket(input: RolloutIdentity): number {
  const identity = JSON.stringify([
    input.project_id.toLowerCase(), input.environment_id.toLowerCase(),
    input.flag_key, input.user_id,
  ]);
  let hash = 2166136261;
  for (const character of identity) {
    hash = Math.imul(hash ^ character.codePointAt(0)!, 16777619) >>> 0;
  }
  return hash % 100;
}

export function includedInRollout(input: RolloutIdentity, percentage: number): boolean {
  if (!isRolloutPercentage(percentage)) {
    throw new RangeError("Rollout percentage must be an integer between 0 and 100.");
  }
  return userBucket(input) < percentage;
}
