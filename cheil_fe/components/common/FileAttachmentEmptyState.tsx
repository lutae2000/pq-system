import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import { Box } from "@mui/material";

type FileAttachmentEmptyStateProps = {
  description: string;
  disabled?: boolean;
  dropActive?: boolean;
};

export function FileAttachmentEmptyState({ description, disabled = false, dropActive = false }: FileAttachmentEmptyStateProps) {
  return (
    <Box sx={{ display: "grid", minHeight: 56, placeItems: "center" }}>
      <CloudUploadOutlinedIcon
        sx={{ color: dropActive ? "primary.main" : disabled ? "text.disabled" : "text.secondary" }}
        titleAccess={description}
      />
    </Box>
  );
}
