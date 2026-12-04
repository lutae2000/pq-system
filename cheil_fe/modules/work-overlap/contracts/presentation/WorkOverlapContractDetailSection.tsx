"use client";

import { Box, Typography } from "@mui/material";
import type { ReactNode } from "react";

export function WorkOverlapContractDetailSection({
  title,
  children,
  action,
  dense = false,
}: {
  action?: ReactNode;
  children: ReactNode;
  dense?: boolean;
  title: string;
}) {
  return (
    <Box
      sx={{
        backgroundColor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1.5,
        display: "grid",
        gap: dense ? 0.75 : 1.25,
        height: "100%",
        gridTemplateRows: "auto minmax(0, 1fr)",
        minWidth: 0,
        overflow: "hidden",
        p: dense ? 1 : 1.5,
      }}
    >
      <Box
        sx={{
          alignItems: "center",
          borderLeft: "4px solid",
          borderColor: "primary.main",
          display: "flex",
          gap: 1,
          justifyContent: "space-between",
          minHeight: dense ? 24 : 28,
          pl: 1,
        }}
      >
        <Typography
          sx={{ color: "text.primary", flexShrink: 0, fontSize: 13, fontWeight: 800 }}
          variant="subtitle2"
        >
          {title}
        </Typography>
        {action}
      </Box>
      {children}
    </Box>
  );
}
