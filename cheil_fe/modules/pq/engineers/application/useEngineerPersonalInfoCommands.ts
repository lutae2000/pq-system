import { useQueryClient } from "@tanstack/react-query";

import {
  deleteEngineerCareer,
  deleteEngineerEducation,
  deleteEngineerLicense,
  deleteEngineerPrize,
  deleteEngineerSchool,
  getEngineerProfile,
  saveEngineerCareerDetails,
  saveEngineerCareers,
  saveEngineerEducations,
  saveEngineerLicenses,
  saveEngineerMaster as saveMaster,
  saveEngineerPrizes,
  saveEngineerSchools,
} from "@/modules/pq/engineers/api";
import { createCompanyPerformances } from "@/modules/pq/company-performance/api";
import { engineerPersonalInfoQueryKeys } from "@/modules/pq/engineers/application/queryKeys";

export function useEngineerPersonalInfoCommands() {
  const queryClient = useQueryClient();

  const saveEngineerMaster = async (...args: Parameters<typeof saveMaster>) => {
    const saved = await saveMaster(...args);
    const detailKey = engineerPersonalInfoQueryKeys.profile(saved.summary.id);
    const profilesKey = engineerPersonalInfoQueryKeys.profilesRoot;

    await Promise.all([
      queryClient.cancelQueries({ queryKey: detailKey, exact: true }),
      queryClient.cancelQueries({ queryKey: profilesKey }),
    ]);
    queryClient.setQueryData(detailKey, saved);
    void queryClient.invalidateQueries({ queryKey: profilesKey, refetchType: "none" });
    return saved;
  };

  return {
    createCompanyPerformances,
    deleteEngineerCareer,
    deleteEngineerEducation,
    deleteEngineerLicense,
    deleteEngineerPrize,
    deleteEngineerSchool,
    getEngineerProfile,
    saveEngineerCareerDetails,
    saveEngineerCareers,
    saveEngineerEducations,
    saveEngineerLicenses,
    saveEngineerMaster,
    saveEngineerPrizes,
    saveEngineerSchools,
  };
}
