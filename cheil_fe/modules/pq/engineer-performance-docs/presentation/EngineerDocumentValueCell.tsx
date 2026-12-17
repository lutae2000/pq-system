"use client";

import { MenuItem, Select } from "@mui/material";

import type { EngineerDocumentValueSettingRecord } from "../api";
import { useDocumentEngineerProfile } from "../application/useEngineerPerformanceDocumentsQueries";

type Props = {
  certificateLabelByCode: Record<string, string>;
  disabled: boolean;
  engineerId: string;
  enabled: boolean;
  kind: "education" | "license";
  onChange: (value: number | null) => void;
  setting: EngineerDocumentValueSettingRecord | undefined;
};

export function EngineerDocumentValueCell({ certificateLabelByCode, disabled, engineerId, enabled, kind, onChange, setting }: Props) {
  const profileQuery = useDocumentEngineerProfile(engineerId, enabled);
  const profile = profileQuery.data;
  if (!profile) {
    return profileQuery.isError ? "조회 실패" : "불러오는 중…";
  }

  const options = kind === "education"
    ? profile.education.map((item) => ({
        id: item.id,
        label: `${item.schoolName} / ${item.major}`,
        date: item.endDate,
      }))
    : profile.certificates.map((item) => ({
        id: item.id,
        label: `${certificateLabelByCode[item.certificateName] ?? item.certificateName} / ${item.licenseNo}`,
        date: item.issueDate,
      }));
  const savedId = kind === "education" ? setting?.educationId : setting?.licenseId;
  const selected = savedId == null ? undefined : options.find((option) => String(option.id) === String(savedId));

  return (
    <Select
      fullWidth
      displayEmpty
      size="small"
      value={selected?.id ?? ""}
      disabled={disabled || options.length === 0}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onChange={(event) => {
        event.stopPropagation();
        onChange(event.target.value ? Number(event.target.value) : null);
      }}
      renderValue={() => selected?.label ?? "선택 안 함"}
      sx={{ "& .MuiSelect-select": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }}
    >
      <MenuItem value="">선택 안 함</MenuItem>
      {options.map((option) => (
        <MenuItem key={option.id} value={option.id}>
          {option.label} / {option.date}
        </MenuItem>
      ))}
    </Select>
  );
}
