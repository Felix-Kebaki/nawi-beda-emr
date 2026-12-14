import { Resource } from "fhir/r4b";
import { useParams } from 'react-router-dom';

import { ResourceListPageContent } from '@beda.software/emr/dist/uberComponents/ResourceListPageContent/index';

import { AvailableResourceTypesStr } from '../types';
import { getResourceConfigData } from '../utils';


export function ResourceList() {
    const params = useParams();
    const tab = params?.resourceType as AvailableResourceTypesStr;
    const patientId = params?.id || '';
    const { columns } = getResourceConfigData(tab, 'uberList');

    // "LabResults" is a view of Observations, not a FHIR resource type of its own.
    const resourceType = tab === 'LabResults' ? 'Observation' : tab;
    const searchParams =
        tab === 'LabResults' ? { patient: patientId, category: 'laboratory' } : { patient: patientId };

    return (
        <ResourceListPageContent<Resource>
            resourceType={resourceType}
            searchParams={searchParams}
            getTableColumns={() => columns}
        />
    );
}