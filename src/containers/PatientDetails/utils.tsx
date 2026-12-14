import {
    AlertOutlined,
    CheckOutlined,
    ExceptionOutlined,
    ExperimentOutlined,
    HeartOutlined,
    MedicineBoxOutlined,
    SnippetsOutlined,
    SubnodeOutlined,
    FileSearchOutlined,
    UsergroupAddOutlined,
} from '@ant-design/icons';
import { t } from '@lingui/macro';
import { Button, notification } from 'antd';
import {
    AllergyIntolerance,
    Bundle,
    Composition,
    Condition,
    DocumentReference,
    Immunization,
    MedicationRequest,
    MedicationStatement,
    Observation,
    Patient,
    Practitioner,
    Procedure,
    RelatedPerson,
    Resource,
} from 'fhir/r4b';
import { v4 as uuid4 } from 'uuid';

import type { OverviewCard } from '@beda.software/emr/dist/containers/PatientDetails/PatientOverviewDynamic/components/StandardCard/types';
import { generateUploadUrl, uploadFileWithXHR } from '@beda.software/emr/dist/services/file-upload';
import { createFHIRResource } from '@beda.software/emr/services';
import { formatHumanDateTime } from '@beda.software/emr/utils';
import { extractBundleResources } from '@beda.software/fhir-react';
import { isSuccess } from '@beda.software/remote-data';

import {
    allergyDate,
    allergyName,
    conditionDate,
    conditionName,
    immunizationDate,
    immunizationVaccine,
    makeRenderer,
    mrDosage,
    mrName,
    mrReason,
    mrStatus,
    msDate,
    msDosage,
    msMedication,
    observationDate,
    observationName,
    observationValue,
    observationInterpretation,
    procedureDate,
    procedureTitle,
    rpName,
    rpRelationShip,
} from './resourceDataGetters';
import { AvailableResourceTypesStr, DashboardRT, MapResourceConfigType, UberListRT } from './types';

export function getResourceConfigData<T extends Resource, RCM extends 'uberList' | 'dashboard'>(
    key: AvailableResourceTypesStr,
    renderColumnMode: RCM,
): typeof renderColumnMode extends 'uberList' ? UberListRT<T> : DashboardRT<T> {
    const mapResourceConfigs: MapResourceConfigType = {
        AllergyIntolerance: {
            title: 'Allergies',
            icon: <ExperimentOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(allergyName, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(allergyDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        Condition: {
            title: 'Conditions',
            icon: <AlertOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(conditionName, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(conditionDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        Observation: {
            title: 'Observations',
            icon: <HeartOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(observationName, renderColumnMode),
                    width: 200,
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(observationDate, renderColumnMode),
                },
                {
                    title: `Value`,
                    key: 'value',
                    render: makeRenderer(observationValue, renderColumnMode),
                },
            ],
        },
        LabResults: {
            title: 'Laboratory results',
            icon: <FileSearchOutlined />,
            columns: [
                {
                    title: `Test`,
                    key: 'test',
                    render: makeRenderer(observationName, renderColumnMode),
                    width: 200,
                },
                {
                    title: `Result`,
                    key: 'result',
                    render: makeRenderer(observationValue, renderColumnMode),
                },
                {
                    title: `Interpretation`,
                    key: 'interpretation',
                    render: makeRenderer(observationInterpretation, renderColumnMode),
                    width: 150,
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(observationDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        Immunization: {
            title: 'Immunizations',
            icon: <MedicineBoxOutlined />,
            columns: [
                {
                    title: `Vaccine`,
                    key: 'vaccine',
                    render: makeRenderer(immunizationVaccine, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(immunizationDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        MedicationStatement: {
            title: 'Medications',
            icon: <CheckOutlined />,
            columns: [
                {
                    title: `Medication`,
                    key: 'medication',
                    render: makeRenderer(msMedication, renderColumnMode),
                },
                {
                    title: 'Dosage',
                    key: 'dosage',
                    render: makeRenderer(msDosage, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(msDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        Procedure: {
            title: 'Procedures',
            icon: <SubnodeOutlined />,
            columns: [
                {
                    title: `Title`,
                    key: 'title',
                    render: makeRenderer(procedureTitle, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(procedureDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        RelatedPerson: {
            title: 'Related Persons',
            icon: <UsergroupAddOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(rpName, renderColumnMode),
                },
                {
                    title: `Relationship`,
                    key: 'relationship',
                    render: makeRenderer(rpRelationShip, renderColumnMode),
                    width: 120,
                },
            ],
        },
        MedicationRequest: {
            title: 'Medication Requests',
            icon: <ExceptionOutlined />,
            columns: [
                {
                    title: 'Name',
                    key: 'name',
                    render: makeRenderer(mrName, renderColumnMode),
                },
                {
                    title: 'Reason',
                    key: 'reason',
                    render: makeRenderer(mrReason, renderColumnMode),
                },
                {
                    title: 'Dosage',
                    key: 'dosage',
                    render: makeRenderer(mrDosage, renderColumnMode),
                    width: 200,
                },
                {
                    title: 'Status',
                    key: 'status',
                    render: makeRenderer(mrStatus, renderColumnMode),
                },
            ],
        },
    };

    // Each key maps to its own config shape; the lookup cannot be narrowed generically.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return mapResourceConfigs[key] as any;
}

function prepareResource<T extends Resource>(
    resources: T[],
    bundle: Bundle<T>,
    key: AvailableResourceTypesStr,
): OverviewCard<T> {
    const { title, columns, icon } = getResourceConfigData(key, 'dashboard');

    return {
        title: title,
        key: key,
        icon: icon,
        data: resources,
        total: bundle.total ?? 0,
        getKey: (r) => r.id!,
        columns: columns,
    };
}

export const prepareAllergies = (
    r: AllergyIntolerance[],
    bundle: Bundle<AllergyIntolerance>,
): OverviewCard<AllergyIntolerance> => prepareResource<AllergyIntolerance>(r, bundle, 'AllergyIntolerance');
export const prepareConditions = (r: Condition[], bundle: Bundle<Condition>): OverviewCard<Condition> =>
    prepareResource(r, bundle, 'Condition');
export const prepareObservations = (r: Observation[], bundle: Bundle<Observation>): OverviewCard<Observation> =>
    prepareResource(r, bundle, 'Observation');
export const prepareImmunizations = (r: Immunization[], bundle: Bundle<Immunization>): OverviewCard<Immunization> =>
    prepareResource(r, bundle, 'Immunization');
export const prepareMedicationStatements = (
    r: MedicationStatement[],
    bundle: Bundle<MedicationStatement>,
): OverviewCard<MedicationStatement> => prepareResource(r, bundle, 'MedicationStatement');
export const prepareProcedures = (r: Procedure[], bundle: Bundle<Procedure>): OverviewCard<Procedure> =>
    prepareResource(r, bundle, 'Procedure');
export const prepareRelatedPersons = (r: RelatedPerson[], bundle: Bundle<RelatedPerson>): OverviewCard<RelatedPerson> =>
    prepareResource(r, bundle, 'RelatedPerson');
export const prepareMedicationRequests = (
    r: MedicationRequest[],
    bundle: Bundle<MedicationRequest>,
): OverviewCard<MedicationRequest> => prepareResource(r, bundle, 'MedicationRequest');

export const prepareLabResults = (r: Observation[], bundle: Bundle<Observation>): OverviewCard<Observation> => ({
    title: 'Laboratory results',
    key: 'labResults',
    icon: <ExperimentOutlined />,
    data: r,
    total: bundle.total ?? 0,
    getKey: (res) => res.id!,
    columns: [
        { title: 'Test', key: 'test', render: (res) => observationName(res) },
        { title: 'Result', key: 'result', render: (res) => observationValue(res) },
        {
            title: 'Interpretation',
            key: 'interpretation',
            render: (res) => res.interpretation?.[0]?.coding?.[0]?.display ?? '',
        },
        { title: 'Date', key: 'date', render: (res) => observationDate(res), width: 120 },
    ],
});

function getUuid(map: Map<string, string>, key: string) {
    if (!map.has(key)) {
        map.set(key, crypto.randomUUID());
    }
    return map.get(key);
}

export function prepareIPSBundle(
    composition: Composition,
    relatedResourcesBundle: Bundle<
        | Composition
        | Patient
        | Condition
        | AllergyIntolerance
        | MedicationStatement
        | Immunization
        | Procedure
        | Practitioner
    >,
): Bundle {
    const uuidStorage = new Map();
    const resources = extractBundleResources(relatedResourcesBundle);
    const patient = resources.Patient[0]!;
    const practitioner = resources.Practitioner[0]!;
    const initialBundle: Bundle = {
        resourceType: 'Bundle',
        type: 'document',
        meta: {
            profile: ['http://hl7.org/fhir/uv/ips/StructureDefinition/Bundle-uv-ips'],
        },
        identifier: {
            system: 'http://hl7.org/fhir/uv/ips/ImplementationGuide/hl7.fhir.uv.ips',
            value: uuid4(),
        },
        timestamp: new Date().toISOString(),
        entry: [
            {
                fullUrl: `urn:uuid:${getUuid(uuidStorage, 'Composition/' + composition.id)}`,
                resource: assign_urn_uuid_to_references(uuidStorage, composition),
            },
            {
                fullUrl: `urn:uuid:${getUuid(uuidStorage, 'Patient/' + patient.id)}`,
                resource: assign_urn_uuid_to_references(uuidStorage, patient),
            },
            {
                fullUrl: `urn:uuid:${getUuid(uuidStorage, 'Practitioner/' + practitioner.id)}`,
                resource: assign_urn_uuid_to_references(uuidStorage, practitioner),
            },
        ],
    };

    const conditions = resources.Condition ?? [];
    const allergies = resources.AllergyIntolerance ?? [];
    const medicationStatements = resources.MedicationStatement ?? [];
    const immunizations = resources.Immunization ?? [];
    const procedures = resources.Procedure ?? [];
    const resultBundle: Bundle = {
        ...initialBundle,
        entry: [
            ...(initialBundle.entry ?? []),
            ...conditions.map((condition) => ({
                fullUrl: `urn:uuid:${getUuid(uuidStorage, 'Condition/' + condition.id)}`,
                resource: assign_urn_uuid_to_references(uuidStorage, condition),
            })),
            ...allergies.map((allergy) => ({
                fullUrl: `urn:uuid:${getUuid(uuidStorage, 'AllergyIntolerance/' + allergy.id)}`,
                resource: assign_urn_uuid_to_references(uuidStorage, allergy),
            })),
            ...medicationStatements.map((medicationStatement) => ({
                fullUrl: `urn:uuid:${getUuid(uuidStorage, 'MedicationStatement/' + medicationStatement.id)}`,
                resource: assign_urn_uuid_to_references(uuidStorage, medicationStatement),
            })),
            ...immunizations.map((immunization) => ({
                fullUrl: `urn:uuid:${getUuid(uuidStorage, 'Immunization/' + immunization.id)}`,
                resource: assign_urn_uuid_to_references(uuidStorage, immunization),
            })),
            ...procedures.map((procedure) => ({
                fullUrl: `urn:uuid:${getUuid(uuidStorage, 'Procedure/' + procedure.id)}`,
                resource: assign_urn_uuid_to_references(uuidStorage, procedure),
            })),
        ],
    };

    return resultBundle;
}

export function prepareComposition(
    resources: Composition[],
    bundle: Bundle<
        | Composition
        | Patient
        | Condition
        | AllergyIntolerance
        | MedicationStatement
        | Immunization
        | Procedure
        | Practitioner
    >,
): OverviewCard<Composition> {
    return {
        title: 'Composition',
        key: 'composition',
        icon: <SnippetsOutlined />,
        data: resources,
        total: bundle.total ?? 0,
        getKey: (r) => r.id!,
        columns: [
            {
                title: 'Title',
                key: 'title',
                render: (resource) => {
                    return resource.title;
                },
            },
            {
                title: t`Date`,
                key: 'date',
                render: (resource) => formatHumanDateTime(resource.date),
            },
            {
                title: 'Action',
                key: 'share',
                render: (resource) => {
                    return (
                        <>
                            <Button
                                type="link"
                                onClick={() => {
                                    const ipsBundle = prepareIPSBundle(resource, bundle);
                                    navigator.clipboard.writeText(JSON.stringify(ipsBundle, null, 2));
                                    notification.success({
                                        message: t`Bundle is copied to clipboard`,
                                    });
                                }}
                            >
                                Copy
                            </Button>
                            <Button
                                type="link"
                                onClick={async () => {
                                    const ipsBundle = prepareIPSBundle(resource, bundle);
                                    await saveBundle(resource, ipsBundle);
                                    notification.success({
                                        message: t`Bundle saved as DocumentReference`,
                                    });
                                }}
                            >
                                Persist
                            </Button>
                        </>
                    );
                },
            },
        ],
    };
}

async function saveBundle(composition: Composition, bundle: Bundle) {
    const response = await generateUploadUrl('bundle.json');
    console.log(response);
    if (!isSuccess(response)) {
        return;
    }
    const upload = new Promise<void>((resolve, reject) => {
        uploadFileWithXHR(
            {
                file: new Blob([JSON.stringify(bundle)], { type: 'application/json' }),
                onProgress: () => undefined,
                onSuccess: () => resolve(),
                onError: (error) => reject(error),
            },
            response.data.uploadUrl,
        );
    });
    await upload;
    const drResp = createFHIRResource<DocumentReference>({
        resourceType: 'DocumentReference',
        docStatus: 'final',
        status: 'current',
        subject: composition.subject,
        content: [
            {
                attachment: {
                    url: response.data.filename,
                    title: composition.title,
                    contentType: 'application/fhir+json',
                },
            },
        ],
        type: composition.type,
        date: composition.date,
    });
    console.log(drResp);
}

// Walks arbitrary parsed FHIR JSON, so the shape genuinely is not known at this boundary.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function assign_urn_uuid_to_references(uuidStorage: Map<string, string>, obj: any): any {
    if (obj === null || obj === undefined) {
        return obj;
    }
    if (Array.isArray(obj)) {
        return obj.map((item) => assign_urn_uuid_to_references(uuidStorage, item));
    }
    if (typeof obj === 'object') {
        const result: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(obj)) {
            if (key === 'reference' && typeof value === 'string') {
                result[key] = value.startsWith('urn:uuid:') ? value : `urn:uuid:${getUuid(uuidStorage, value)}`;
            } else {
                result[key] = assign_urn_uuid_to_references(uuidStorage, value);
            }
        }
        return result;
    }
    return obj;
}
