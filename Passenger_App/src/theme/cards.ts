import { StyleSheet } from 'react-native';

export const cards = StyleSheet.create({
  surface: { backgroundColor: '#FFFFFF', borderRadius: 20 },
  list: { paddingHorizontal: 16 },
  row: {
    flexDirection: 'row', alignItems: 'center', minHeight: 72,
    paddingVertical: 16, columnGap: 12,
  },
  icon: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
  },
  separator: { borderTopWidth: 1, borderTopColor: '#E8ECF2' },
  title: { marginBottom: 12 },
  nextSection: { marginTop: 24 },
});
