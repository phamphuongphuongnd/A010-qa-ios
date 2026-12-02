/** Two form cells side by side that wrap under each other at large text (UI kit `formCellBasis`). */
import { Children, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { formCellBasis } from '@/ui';

export function TwoCol({ children, base }: { children: ReactNode; base?: number }) {
  const { fontScale } = useWindowDimensions();
  const basis = formCellBasis(fontScale, base);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {Children.map(children, (c) => (c ? <View style={{ flexGrow: 1, flexBasis: basis, minWidth: 0 }}>{c}</View> : null))}
    </View>
  );
}
