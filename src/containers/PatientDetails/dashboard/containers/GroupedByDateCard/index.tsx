import { Collapse, Table, Button } from 'antd';
import { Resource } from 'fhir/r4b';
import { useNavigate } from 'react-router-dom';

import { DashboardCard, Spinner } from '@beda.software/emr/components';
import type { ContainerProps } from '@beda.software/emr/dist/components/Dashboard/types';
import { StandardCard } from '@beda.software/emr/dist/containers/PatientDetails/PatientOverviewDynamic/components/StandardCard/index';
import type {
    OverviewCard,
    PrepareFunction,
} from '@beda.software/emr/dist/containers/PatientDetails/PatientOverviewDynamic/components/StandardCard/types';
import { useStandardCard } from '@beda.software/emr/dist/containers/PatientDetails/PatientOverviewDynamic/containers/StandardCardContainerFabric/hooks';
import { formatHumanDate } from '@beda.software/emr/utils';
import { RenderRemoteData } from '@beda.software/fhir-react';

const UNKNOWN_DAY = 'unknown';
const DEFAULT_MAX_DAYS = 10;

function groupByDay<T extends Resource>(rows: T[], getDate: (r: T) => string | undefined) {
    const groups = new Map<string, T[]>();
    for (const row of rows) {
        const day = getDate(row)?.slice(0, 10) ?? 'unknown';
        groups.set(day, [...(groups.get(day) ?? []), row]);
    }

    // Newest day first; records with no date go last.
    return [...groups.entries()].sort(([a], [b]) => {
        if (a === UNKNOWN_DAY) return 1;
        if (b === UNKNOWN_DAY) return -1;
        return b.localeCompare(a);
    });
}

interface GroupedCardOptions {
    // How many days to show before "See all". Default 5.
    maxDays?: number;
    // Which tab "See all" opens. Default: the resource type the card searches.
    seeAllType?: string;
}

export function GroupedByDateCardContainerFabric<T extends Resource>(
    prepareFunction: PrepareFunction<T>,
    getDate: (resource: T) => string | undefined,
    options: GroupedCardOptions = {},
) {
    const { maxDays = DEFAULT_MAX_DAYS, seeAllType } = options;
    return function GroupedByDateCardContainer(props: ContainerProps) {
        const { patient, widgetInfo } = props;
        const navigate = useNavigate();
        const { response, manager, countNumber } = useStandardCard(patient, widgetInfo.query!, prepareFunction);

        return (
            <RenderRemoteData remoteData={response} renderLoading={Spinner}>
                {({ card }) => {
                    const c = card as OverviewCard<T>;

                    if (c.data.length === 0) {
                        return (
                            <StandardCard
                                card={c}
                                patient={patient}
                                reload={manager.reload}
                                seeAllThreshold={countNumber}
                            />
                        );
                    }

                    const columns = c.columns
                        .filter((col) => col.key !== 'date')
                        .map((col) => ({
                            title: col.title,
                            key: col.key,
                            width: col.width,
                            render: (_value: unknown, record: T) => col.render(record),
                        }));
                    const groups = groupByDay(c.data, getDate);
                    const visibleGroups = groups.slice(0, maxDays);

                    // The server may not send a total, so "got as many as we asked for" also counts as
                    // "there may be more records behind these".
                    const total = c.total ?? 0;
                    const fetchCapReached = total > 0 ? total > c.data.length : c.data.length >= countNumber;
                    const hasMore = groups.length > maxDays || fetchCapReached;

                    return (
                        <DashboardCard title={c.title} icon={c.icon}>
                            <Collapse
                                defaultActiveKey={visibleGroups[0]?.[0]}
                                items={visibleGroups.map(([day, rows]) => ({
                                    key: day,
                                    label: day === 'unknown' ? 'Unknown date' : formatHumanDate(day),
                                    children: (
                                        <Table
                                            size="small"
                                            pagination={false}
                                            rowKey={(r) => c.getKey(r)}
                                            columns={columns}
                                            dataSource={rows}
                                        />
                                    ),
                                }))}
                            />

                            {hasMore ? (
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                                    <span>{`Showing the latest ${visibleGroups.length} ${visibleGroups.length === 1 ? 'day' : 'days'}`}</span>
                                    <Button
                                        type="link"
                                        onClick={() =>
                                            navigate(
                                                `/patients/${patient.id}/resources/${seeAllType ?? widgetInfo.query!.resourceType}`,
                                            )
                                        }
                                    >
                                        See all
                                    </Button>
                                </div>
                            ) : null}
                        </DashboardCard>
                    );
                }}
            </RenderRemoteData>
        );
    };
}
