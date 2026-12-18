import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  adminUserInputSchema,
  collegeImageInputSchema,
  collegeInputSchema,
  imageUploadInputSchema,
  previewPasswordInputSchema,
  quizQuestionInputSchema,
  scoringConfigSchema,
} from "@/lib/admin-schema";

export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const { loadPublicCatalogData } = await import("@/lib/admin-store.server");
  return loadPublicCatalogData();
});

export const getAdminAuthStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { getCurrentActor, getPreviewClaimState } = await import("@/lib/admin-store.server");
  const [actor, previewState] = await Promise.all([
    getCurrentActor(),
    Promise.resolve(getPreviewClaimState()),
  ]);
  return {
    ...previewState,
    actor,
  };
});

export const samplePreviewAdmin = createServerFn({ method: "POST" }).handler(async () => {
  const { enterSamplePreviewAdminAccount } = await import("@/lib/admin-store.server");
  return enterSamplePreviewAdminAccount();
});

export const claimPreviewAdmin = createServerFn({ method: "POST" })
  .inputValidator((input) => previewPasswordInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { claimPreviewAdminAccount } = await import("@/lib/admin-store.server");
    return claimPreviewAdminAccount(data);
  });

export const loginPreviewAdmin = createServerFn({ method: "POST" })
  .inputValidator((input) => previewPasswordInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { loginPreviewAdminAccount } = await import("@/lib/admin-store.server");
    return loginPreviewAdminAccount(data);
  });

export const getAdminDashboardData = createServerFn({ method: "GET" }).handler(async () => {
  const { loadAdminDashboardData } = await import("@/lib/admin-store.server");
  return loadAdminDashboardData();
});

export const seedSupabaseCatalog = createServerFn({ method: "POST" }).handler(async () => {
  const { seedDefaultCatalogToSupabase } = await import("@/lib/admin-store.server");
  return seedDefaultCatalogToSupabase();
});

export const upsertCollege = createServerFn({ method: "POST" })
  .inputValidator((input) => collegeInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { upsertAdminCollege } = await import("@/lib/admin-store.server");
    return upsertAdminCollege(data);
  });

export const deleteCollege = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().min(1) }).parse(input))
  .handler(async ({ data }) => {
    const { deleteAdminCollege } = await import("@/lib/admin-store.server");
    return deleteAdminCollege(data.id);
  });

export const uploadCollegeImage = createServerFn({ method: "POST" })
  .inputValidator((input) => imageUploadInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { uploadCollegeMediaAsset } = await import("@/lib/admin-store.server");
    return uploadCollegeMediaAsset(data);
  });

export const saveCollegeImage = createServerFn({ method: "POST" })
  .inputValidator((input) => collegeImageInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { saveAdminCollegeImage } = await import("@/lib/admin-store.server");
    return saveAdminCollegeImage(data);
  });

export const deleteCollegeImage = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        id: z.string().min(1),
        collegeId: z.string().min(1),
        storagePath: z.string().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { deleteAdminCollegeImage } = await import("@/lib/admin-store.server");
    return deleteAdminCollegeImage(data);
  });

export const reorderCollegeImages = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        collegeId: z.string().min(1),
        orderedIds: z.array(z.string().min(1)).min(1),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { reorderAdminCollegeImages } = await import("@/lib/admin-store.server");
    return reorderAdminCollegeImages(data);
  });

export const upsertQuizQuestion = createServerFn({ method: "POST" })
  .inputValidator((input) => quizQuestionInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { upsertAdminQuizQuestion } = await import("@/lib/admin-store.server");
    return upsertAdminQuizQuestion(data);
  });

export const deleteQuizQuestion = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().min(1) }).parse(input))
  .handler(async ({ data }) => {
    const { deleteAdminQuizQuestion } = await import("@/lib/admin-store.server");
    return deleteAdminQuizQuestion(data.id);
  });

export const reorderQuizQuestions = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ orderedIds: z.array(z.string().min(1)).min(1) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { reorderAdminQuizQuestions } = await import("@/lib/admin-store.server");
    return reorderAdminQuizQuestions(data.orderedIds);
  });

export const saveScoringConfig = createServerFn({ method: "POST" })
  .inputValidator((input) => scoringConfigSchema.parse(input))
  .handler(async ({ data }) => {
    const { saveAdminScoringConfig } = await import("@/lib/admin-store.server");
    return saveAdminScoringConfig(data);
  });

export const addAdminUser = createServerFn({ method: "POST" })
  .inputValidator((input) => adminUserInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { addAdminAllowlistUser } = await import("@/lib/admin-store.server");
    return addAdminAllowlistUser(data);
  });

export const removeAdminUser = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ email: z.string().email() }).parse(input))
  .handler(async ({ data }) => {
    const { removeAdminAllowlistUser } = await import("@/lib/admin-store.server");
    return removeAdminAllowlistUser(data.email);
  });

export const deleteEnquiry = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().min(1) }).parse(input))
  .handler(async ({ data }) => {
    const { deleteAdminEnquiry } = await import("@/lib/admin-store.server");
    return deleteAdminEnquiry(data.id);
  });
