import { z } from 'zod';

/**
 * Shape of the SAM.gov Get Opportunities v2 search response — only the fields
 * BidRadar uses. Objects are `.loose()` so new upstream fields don't break us,
 * but a missing/renamed field we rely on fails loudly (contract check).
 * Docs: https://open.gsa.gov/api/get-opportunities-public-api/
 */
const NamedCode = z
  .object({ code: z.string().nullish(), name: z.string().nullish() })
  .loose()
  .nullish();

export const SamOpportunitySchema = z
  .object({
    noticeId: z.string().min(1),
    title: z.string(),
    solicitationNumber: z.string().nullish(),
    fullParentPathName: z.string().nullish(),
    postedDate: z.string().nullish(),
    type: z.string().nullish(),
    typeOfSetAsideDescription: z.string().nullish(),
    typeOfSetAside: z.string().nullish(),
    responseDeadLine: z.string().nullish(),
    naicsCode: z.string().nullish(),
    active: z.string().nullish(),
    placeOfPerformance: z
      .object({ city: NamedCode, state: NamedCode, zip: z.string().nullish() })
      .loose()
      .nullish(),
    uiLink: z.string().nullish(),
  })
  .loose();

export const SamSearchResponseSchema = z
  .object({
    totalRecords: z.number().int().nonnegative(),
    limit: z.number().int(),
    offset: z.number().int(),
    opportunitiesData: z.array(SamOpportunitySchema),
  })
  .loose();

export type SamOpportunity = z.infer<typeof SamOpportunitySchema>;
export type SamSearchResponse = z.infer<typeof SamSearchResponseSchema>;
