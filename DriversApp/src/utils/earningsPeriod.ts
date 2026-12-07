export type Period = 'today' | 'week' | 'month';
export const demoGoal = { today: 1500, week: 10500, month: 45000 };
export function earningsPeriod(
  period: Period,
  todayEarnings: number,
  todayTripsCount: number,
  todayHours: number,
) {
  return period === 'today'
    ? {
        gross: Math.round(todayEarnings * 1.15),
        net: todayEarnings,
        trips: todayTripsCount,
        hours: `${todayHours}h`,
        bars: [
          { label: '6a', value: 120 },
          { label: '9a', value: 215, highlight: true },
          { label: '12p', value: todayEarnings },
          { label: '3p', value: 0 },
          { label: '6p', value: 0 },
        ],
      }
    : period === 'week'
      ? {
          gross: 6840,
          net: 5810 + todayEarnings,
          trips: 34 + todayTripsCount,
          hours: '36.5h',
          bars: [
            { label: 'Mon', value: 920 },
            { label: 'Tue', value: 1140 },
            { label: 'Wed', value: 860 },
            { label: 'Thu', value: 1310 },
            { label: 'Fri', value: 1580 },
            { label: 'Sat', value: 1190 },
            { label: 'Sun', value: todayEarnings, highlight: true },
          ],
        }
      : {
          gross: 28400,
          net: 24140 + todayEarnings,
          trips: 148 + todayTripsCount,
          hours: '142h',
          bars: [
            { label: 'W1', value: 5400 },
            { label: 'W2', value: 6250 },
            { label: 'W3', value: 6890, highlight: true },
            { label: 'W4', value: 5600 + todayEarnings },
          ],
        };
}
