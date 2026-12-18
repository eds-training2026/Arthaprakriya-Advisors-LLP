import type { AdminEnquiryRecord } from "@/lib/admin-schema";

const previewEnquiries: AdminEnquiryRecord[] = [];

export function addPreviewEnquiry(record: AdminEnquiryRecord): void {
  previewEnquiries.unshift(record);
}

export function listPreviewEnquiries(): AdminEnquiryRecord[] {
  return [...previewEnquiries];
}

export function removePreviewEnquiry(id: string): void {
  const index = previewEnquiries.findIndex((item) => item.id === id);
  if (index >= 0) previewEnquiries.splice(index, 1);
}
