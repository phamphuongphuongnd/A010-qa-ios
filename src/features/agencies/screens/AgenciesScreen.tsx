/**
 * S-08 Agencies & employers (mockup 07): agencies with their one-line rules + "Portal" chip, W-2 employers below,
 * "+ Agency" / "+ W-2 employer", archived ones folded under "Archived (n)". Empty: "No agencies yet" + [Add agency].
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { routes } from '@/routes';
import { router } from '@/services/router';
import { formatRate } from '@/domain';
import { AgencyDot, Button, ButtonRow, EmptyState, GroupLabel, ListGroup, ListRow, NavBar, Screen, StatusChip, W2Chip } from '@/ui';

import { useAgencyList, type AgencyListRow } from '../hooks';
import type { W2Source } from '@/db/types';

export function AgenciesScreen() {
  const { t } = useTranslation('agencies');
  const list = useAgencyList();
  const [showArchived, setShowArchived] = useState(false);
  const archivedCount = list.archivedAgencies.length + list.archivedW2.length;
  const empty = list.agencies.length === 0 && list.w2.length === 0 && archivedCount === 0;

  return (
    <Screen header={<NavBar title={t('s08.title')} />}>
      {empty ? (
        <EmptyState
          icon="building"
          title={t('s08.emptyTitle')}
          body={t('s08.emptyBody')}
          actionLabel={t('s08.addAgency')}
          actionVariant="primary"
          onAction={() => router.push(routes.agencyNew())}
        />
      ) : (
        <>
          {list.agencies.length ? (
            <View style={{ gap: 8 }}>
              <GroupLabel label={t('s08.agencies')} />
              <ListGroup>
                {list.agencies.map((r) => (
                  <AgencyRow key={r.agency.id} row={r} />
                ))}
              </ListGroup>
            </View>
          ) : null}
          {list.w2.length ? (
            <View style={{ gap: 8 }}>
              <GroupLabel label={t('s08.w2')} />
              <ListGroup>
                {list.w2.map((w) => (
                  <W2Row key={w.id} w={w} />
                ))}
              </ListGroup>
            </View>
          ) : null}
          <ButtonRow>
            <Button variant="tonal" icon="plus" label={t('s08.agency')} onPress={() => router.push(routes.agencyNew())} testID="add-agency" />
            <Button variant="secondary" icon="plus" label={t('s08.w2Employer')} onPress={() => router.push(routes.w2New())} testID="add-w2" />
          </ButtonRow>
          {archivedCount ? (
            <View style={{ gap: 8 }}>
              <ListGroup>
                <ListRow
                  title={t('s08.archived', { count: archivedCount })}
                  right={null}
                  chevron={false}
                  value={showArchived ? t('s08.hide') : t('s08.show')}
                  onPress={() => setShowArchived((v) => !v)}
                  accessibilityHint={showArchived ? t('s08.hide') : t('s08.show')}
                />
              </ListGroup>
              {showArchived ? (
                <ListGroup>
                  {list.archivedAgencies.map((r) => (
                    <AgencyRow key={`a${r.agency.id}`} row={r} />
                  ))}
                  {list.archivedW2.map((w) => (
                    <W2Row key={`w${w.id}`} w={w} />
                  ))}
                </ListGroup>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function AgencyRow({ row }: { row: AgencyListRow }) {
  return (
    <ListRow
      title={row.agency.name}
      subtitle={row.summary}
      left={<AgencyDot color={row.agency.color} />}
      right={row.agency.isPortal ? <StatusChip status="portal" /> : undefined}
      chevron
      onPress={() => router.push(routes.agency(row.agency.id))}
      testID={`agency-${row.agency.id}`}
    />
  );
}

function W2Row({ w }: { w: W2Source }) {
  const { t } = useTranslation('agencies');
  return (
    <ListRow
      title={w.name}
      subtitle={t('s08.w2Summary', { wage: formatRate(w.wageCents) })}
      left={<AgencyDot color={w.color} />}
      right={<W2Chip />}
      chevron
      onPress={() => router.push(routes.w2(w.id))}
      testID={`w2-${w.id}`}
    />
  );
}
