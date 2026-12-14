import { Condition, MedicationRequest, Observation, Procedure } from 'fhir/r4b';

// Each helper returns the date a record is grouped under. The card keeps the first 10
// characters (YYYY-MM-DD). If a record has no clinical date, the time it was last saved is used.
export const observationRawDate = (r: Observation) => r.effectiveDateTime ?? r.issued ?? r.meta?.lastUpdated;
export const medicationRequestRawDate = (r: MedicationRequest) => r.authoredOn ?? r.meta?.lastUpdated;
export const procedureRawDate = (r: Procedure) =>
    r.performedDateTime ?? r.performedPeriod?.start ?? r.meta?.lastUpdated;
export const conditionRawDate = (r: Condition) => r.recordedDate ?? r.onsetDateTime ?? r.meta?.lastUpdated;