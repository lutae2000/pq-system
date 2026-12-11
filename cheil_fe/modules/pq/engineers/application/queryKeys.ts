const profilesRoot = ["pq-engineers", "profiles"] as const;

export const engineerPersonalInfoQueryKeys = {
  all: ["pq-engineers"] as const,
  profileRoot: ["pq-engineers", "profile"] as const,
  profilesRoot,
  profiles: (filters: Record<string, unknown>) => [...profilesRoot, filters] as const,
  profile: (engineerId: string) => ["pq-engineers", "profile", engineerId || "none"] as const,
  certifications: ["references", "certifications"] as const,
};
