import { act, type ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createRoot } from 'test-renderer';
import { ThemeProvider } from '@/theme';
import Svg, { Path, G } from 'react-native-svg';
import { AgencyName, Amount, Button, Icon, StatusChip, Txt } from '@/ui';
async function m(name: string, el: () => ReactElement) {
  const ts: number[] = [];
  for (let i = 0; i < 12; i++) {
    const root = createRoot();
    const t0 = performance.now();
    await act(async () => { root.render(<ThemeProvider preference="light">{Array.from({ length: 50 }, (_, k) => <View key={k}>{el()}</View>)}</ThemeProvider>); });
    ts.push(performance.now() - t0);
    act(() => root.unmount());
  }
  ts.sort((a, b) => a - b);
  console.log(name, (ts[6]! / 50).toFixed(3), 'ms each');
}
it('micro', async () => {
  await m('Svg empty', () => <Svg width={15} height={15} viewBox="0 0 24 24" />);
  await m('Svg+Path', () => <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth={2}><Path d="M20 6 9 17l-5-5" /></Svg>);
  await m('Svg+2Path', () => <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth={2}><Path d="M20 6 9 17l-5-5" /><Path d="M20 6 9 17l-5-5" /></Svg>);
  await m('View', () => <View />);
  await m('Text', () => <Text>hi</Text>);
  await m('Txt', () => <Txt>hi</Txt>);
  await m('Pressable', () => <Pressable onPress={() => {}}><View /></Pressable>);
  await m('Icon', () => <Icon name="check" color="#000" />);
  await m('StatusChip', () => <StatusChip status="needs_closing" />);
  await m('Button sm', () => <Button variant="secondary" size="sm" label="Cancelled" onPress={() => {}} />);
  await m('AgencyName', () => <AgencyName name="Lakeside" color="blue" />);
  await m('Amount', () => <Amount value="$1.00" />);
});
