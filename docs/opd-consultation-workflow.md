# OPD consultation, laboratory and pharmacy

The clinical middle of the visit: what the clinician records, and how the patient reaches the lab and the pharmacy. Reception and triage are covered in `docs/opd-triage-workflow.md`; terminology in `docs/opd-terminology.md`.

```text
clinician                          lab tech              pharmacist
    │                                  │                      │
    ├─ Start consultation ────────────►│ (if tests ordered)   │
    │  Encounter in-progress           │                      │
    │  Condition + note                ├─ Record results      │
    │  ServiceRequest × n              │  Specimen per type   │
    │  MedicationRequest × n           │  Observation × n     │
    │  Task consultation completed     │  DiagnosticReport    │
    │                                  │  ServiceRequests done│
    ├─ (if prescribed) ────────────────┼─────────────────────►│
    │                                  │                      ├─ Dispense
    │                                  │                      │  MedicationDispense × n
    │                                  │                      │  MedicationRequests done
```

Lab and pharmacy run **in parallel**, not in sequence. The consultation creates both work items up front, so a patient waiting for results is not blocking their prescription.

## What is included

| File | Purpose |
| --- | --- |
| `resources/fhir-seeds/Questionnaire/opd-consultation.yaml` | Diagnosis, notes, lab orders, prescriptions. |
| `resources/fhir-seeds/Mapping/opd-consultation.yaml` | Clinical writes plus the hand-offs. |
| `resources/fhir-seeds/Questionnaire/opd-lab-results.yaml` | Specimen and results capture. |
| `resources/fhir-seeds/Mapping/opd-lab-results.yaml` | Specimen, Observations, DiagnosticReport, closes the orders. |
| `resources/fhir-seeds/Questionnaire/opd-dispense.yaml` | Dispensing record. |
| `resources/fhir-seeds/Mapping/opd-dispense.yaml` | MedicationDispense, closes the prescriptions. |
| `resources/fhir-seeds/CodeSystem/opd-lab-test.yaml` | Lab test menu — **not clinically reviewed**. |
| `resources/fhir-seeds/CodeSystem/opd-medication.yaml` | Formulary — **not clinically reviewed**. |
| `src/containers/LabQueue/`, `src/containers/PharmacyQueue/` | The two new stations. |

## Resulting data

**Consultation** always writes a `Condition` (encounter-diagnosis, with the clinician's certainty as `verificationStatus`) and an `Observation` carrying the clinical note. It conditionally writes a second `Condition`, up to three `ServiceRequest`s and up to three `MedicationRequest`s.

**Laboratory** writes one `Specimen` per specimen type used in the visit (blood, urine and so on), so tests that share a sample share a Specimen. It writes one `Observation` per answered test, carrying the test's coding and display text and pointing at its specimen and its order. It also writes one `DiagnosticReport` per visit that lists every result recorded so far. The report is `partial` until every test is answered or cancelled, then `final`.

Results can be submitted in several rounds. Each submission saves the tests answered in that round, closes their orders, and rewrites the report to include earlier results. The conclusion is pre-filled from the existing report, so the technician can edit it or leave it.

**Pharmacy** writes one `MedicationDispense` per dispensed item, each linked to the prescription it satisfies.

### Clinical notes are an Observation, not a DocumentReference

The workflow guide (§4.3) specifies `DocumentReference` for clinical notes. That needs attachment storage, which this stack does not have — Beda's file upload uses the Aidbox-only `$generate-upload-url`. The note is therefore an `Observation` with LOINC `51847-2` (Evaluation + Plan note) and a `valueString`, which is queryable and needs no binary storage.

**Swap procedure** when attachment storage arrives (T3.5): add the `DocumentReference` entry to `Mapping/opd-consultation`, keep writing the Observation for one release so nothing reading it breaks, then retire the Observation entry. Existing notes stay as Observations — this is a forward change, not a migration.

## Repeating groups

Lab orders and prescriptions are **repeating groups**: the clinician adds as many rows as the patient needs. The extraction engine iterates them, so there is no limit.

```yaml
  - linkId: prescription
    type: group
    text: Prescription
    repeats: true
    item:
      - linkId: medication
        ...
```

```yaml
    - rxRows: "{[ %QuestionnaireResponse.repeat(item).where(linkId='prescription') ]}"
    ...
    - "{% for index, row in %rxRows %}":
```

Note `{[ ]}` rather than `{{ }}` — the former captures a collection, the latter collapses to the first value.

These forms originally used three fixed slots, on a mistaken belief that the engine could not iterate. That was wrong and is fixed; verified with four lab orders and five prescriptions in one consultation.

## Idempotency

Everything keys off the **visit key** — the business identifier `opd-start-visit` puts on the Encounter:

| Resource | Identifier |
| --- | --- |
| Condition | `<visit-key>-dx-primary`, `-dx-secondary` |
| ServiceRequest | `<visit-key>-lab-<test code>` |
| MedicationRequest | `<visit-key>-rx-<medication code>` |
| Specimen | `<visit-key>-<specimen type code>` (`unspecified` if no type was chosen) |
| DiagnosticReport (results) | `<visit-key>` |
| DiagnosticReport (cancelled test) | `<visit-key>-<order id>` |
| Lab result Observation | `<visit-key>-<order id>` |
| MedicationDispense | `<visit-key>-<prescription id>` |
| Task | `<visit-key>-lab`, `-pharmacy` |

Keys derive from row **content**, not row position. With a repeating group, deleting a row shifts every later index, so a position-keyed identifier would create duplicates and orphan the originals on resubmit.

Every one uses `ifNoneExist`, except the results `DiagnosticReport`, which is written with a conditional `PUT` so it can be rewritten as more results arrive. Clinical notes and result observations are the deliberate exception where a second reading is legitimate.

## Two FHIR mechanics worth knowing

**Conditional array elements work.** `DiagnosticReport.result` is built from three conditional entries, so a report with two results gets exactly two references — no dangling placeholder for the unused slot.

**Conditional references work.** HAPI resolves a reference written as a search during the transaction, so a form can link to a resource without carrying its id.

## Lab and pharmacy only offer what was actually ordered

Both downstream forms use `answerExpression` to query the server when the form opens, rather than offering a static catalogue:

| Form | Query | Effect |
| --- | --- | --- |
| Laboratory | `ServiceRequest?encounter={{ %Encounter.id }}&status=active` | Only tests ordered for this visit |
| Pharmacy | `MedicationRequest?encounter={{ %Encounter.id }}&status=active` | Only prescriptions written for this visit |

**Laboratory.** The form creates one block per active test request, so results are entered against the tests the clinician ordered. Each block carries the order's id and coding in hidden items, so `Observation.basedOn` points at the request the result answers and the mapping closes exactly that request. Earlier versions asked the technician to pick the test from a list in each result row, which allowed a result to be filed against the wrong order.

**Coding on results.** The lab `Observation` carries the test's coding (copied from the order through a hidden item) as well as its display text, so results can be searched by test code without following the link.

## Partial results, cancelling and postponing a test

The lab task stays open until every test on the form is answered or cancelled. The clinician's `review` task is only created when that happens. Results already submitted show on the patient dashboard in the meantime.

| Action | What the form does | Effect |
| --- | --- | --- |
| Result entered | Specimen, result and interpretation are optional per test | Observation saved, order `completed` |
| Cancel this test | Technician chooses *Cancel* and gives a reason | Order `revoked`, plus a `DiagnosticReport` with status `cancelled` and the reason as its conclusion |
| Postpone | Technician chooses *Postpone* and gives a reason | If only postponed tests remain, the lab Task becomes `on-hold` with the reasons as its status reason |
| Remove the test row | The row disappears from the form | On submit the order is `revoked` and a cancelled `DiagnosticReport` records that it was removed with no reason |

Removal is detected by a hidden list of the orders that were open when the form loaded, compared with the rows still present at submit. Every stop is recorded, so there is an audit trail for each change the workflow makes.

## Scope boundaries

1. ~~**Clinician review after results is not modelled.**~~ **Closed.** The lab now raises a `review` work item, and the clinician's queue lists `consultation` and `review` together. Review also prescribes, so definitive treatment can be written once results are known — see *Prescribing at review, and why billing is held* in `docs/opd-billing-workflow.md`.
2. **Billing is not wired.** No station creates a billing work item, so `Encounter.status` stays `in-progress` and never reaches `finished`. That is T2.6.
3. **No prescribing safety checks.** The formulary carries no strengths, forms, interactions or contraindications, and nothing checks against `AllergyIntolerance`. The workflow guide's "check for drug interactions" (§4.5) is unimplemented.
4. **Neither catalogue has been clinically reviewed.** Both need sign-off — the lab menu from a laboratory lead, the formulary from a pharmacist.
5. **Lab results are free text.** `valueString` rather than typed quantities with units and reference ranges, so results are not machine-comparable and cannot drive trend charts or abnormal-flagging beyond the manual interpretation field.
6. **A postponed lab task stays in the lab queue.** It is `on-hold` with a "Postponed" status and its reason. Submitting the lab form with work still open that isn't all postponed puts it back to `ready`. The clinician's review task is still only created when every test is answered or cancelled.
7. **Removing a test row has no confirmation.** The form renderer draws the remove button, so the form file cannot add a pop-up. The removal is recorded in a cancelled `DiagnosticReport`, and closing the form without submitting undoes it.
8. **Cancelling every test still raises a review task** for the clinician, with no results to review.
