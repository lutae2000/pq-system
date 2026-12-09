import { getCompanyAttachmentFile } from "./api";
import type { CompanyAttachment } from "./companyProfile.types";

export async function downloadCompanyAttachment(attachment: CompanyAttachment) {
  const file = await getCompanyAttachmentFile(attachment.fileId);
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = attachment.originalFilename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
