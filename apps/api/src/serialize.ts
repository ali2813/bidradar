import {
  formatAgency,
  naicsLabel,
  scoreOpportunity,
  schema,
  type ScoringProfile,
} from '@bidradar/core';

export function serializeOpportunity(
  opp: schema.Opportunity,
  profile: ScoringProfile,
  opts: { saved: boolean; now?: Date },
) {
  return {
    id: opp.id,
    noticeId: opp.noticeId,
    title: opp.title,
    solicitationNumber: opp.solicitationNumber,
    agency: formatAgency(opp.agency),
    agencyPath: opp.agency,
    noticeType: opp.noticeType,
    naicsCode: opp.naicsCode,
    naicsLabel: naicsLabel(opp.naicsCode),
    setAsideCode: opp.setAsideCode,
    setAsideDescription: opp.setAsideDescription,
    placeCity: opp.placeCity,
    placeState: opp.placeState,
    postedDate: opp.postedDate?.toISOString() ?? null,
    responseDeadline: opp.responseDeadline?.toISOString() ?? null,
    uiLink: opp.uiLink,
    active: opp.active,
    saved: opts.saved,
    fit: scoreOpportunity(opp, profile, opts.now),
  };
}

export type OpportunityDto = ReturnType<typeof serializeOpportunity>;
