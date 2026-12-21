import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { EarningsScreen } from '../screens/earnings/EarningsScreen';
import { AddExpenseScreen } from '../screens/earnings/AddExpenseScreen';
import { ExpenseDetailScreen } from '../screens/earnings/ExpenseDetailScreen';
import { ExpenseHistoryScreen } from '../screens/earnings/ExpenseHistoryScreen';
import { ExpensesHomeScreen } from '../screens/earnings/ExpensesHomeScreen';
import { PayoutHistoryScreen } from '../screens/earnings/PayoutHistoryScreen';
import { W10WithdrawalTrackerScreen } from '../screens/wallet/W10WithdrawalTrackerScreen';
import { W11PayoutMethodsScreen } from '../screens/wallet/W11PayoutMethodsScreen';
import { W12AddPayoutMethodScreen } from '../screens/wallet/W12AddPayoutMethodScreen';
import { W13VerificationResultScreen } from '../screens/wallet/W13VerificationResultScreen';
import { W14StatementsTaxScreen } from '../screens/wallet/W14StatementsTaxScreen';
import { W15DisputesScreen } from '../screens/wallet/W15DisputesScreen';
import { W1WalletHomeScreen, WalletActivityOverview } from '../screens/wallet/W1WalletHomeScreen';
import { W6DuesLimitsScreen } from '../screens/wallet/W6DuesLimitsScreen';
import { W7AddMoneyPayDuesScreen } from '../screens/wallet/W7AddMoneyPayDuesScreen';
import { W8PaymentResultScreen } from '../screens/wallet/W8PaymentResultScreen';
import { W9WithdrawScreen } from '../screens/wallet/W9WithdrawScreen';
import { WalletHistoryScreen } from '../screens/wallet/WalletHistoryScreen';
import { WalletNotificationsScreen } from '../screens/wallet/WalletNotificationsScreen';
import { WalletPinManageScreen } from '../screens/wallet/WalletPinManageScreen';
import { EarningsStackParamList } from './types';

function WalletWithdrawRoute() { return <W9WithdrawScreen />; }

const Stack = createNativeStackNavigator<EarningsStackParamList>();

export function EarningsStack() {
  return (
    <Stack.Navigator initialRouteName="Earnings" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Earnings" component={EarningsScreen} />
      <Stack.Screen name="PayoutHistory" component={PayoutHistoryScreen} />
      <Stack.Screen name="WalletHome" component={W1WalletHomeScreen} />
      <Stack.Screen name="WalletOverview" component={WalletActivityOverview} />
      <Stack.Screen name="WalletHistory" component={WalletHistoryScreen} />
      <Stack.Screen name="WalletDuesLimits" component={W6DuesLimitsScreen} />
      <Stack.Screen name="WalletAddMoney" component={W7AddMoneyPayDuesScreen} />
      <Stack.Screen name="WalletPaymentResult" component={W8PaymentResultScreen} />
      <Stack.Screen name="WalletWithdraw" component={WalletWithdrawRoute} />
      <Stack.Screen name="WalletWithdrawalTracker" component={W10WithdrawalTrackerScreen} />
      <Stack.Screen name="WalletPayoutMethods" component={W11PayoutMethodsScreen} />
      <Stack.Screen name="WalletAddPayoutMethod" component={W12AddPayoutMethodScreen} />
      <Stack.Screen name="WalletVerificationResult" component={W13VerificationResultScreen} />
      <Stack.Screen name="WalletPinManage" component={WalletPinManageScreen} />
      <Stack.Screen name="WalletStatements" component={W14StatementsTaxScreen} />
      <Stack.Screen name="WalletDisputes" component={W15DisputesScreen} />
      <Stack.Screen name="WalletNotifications" component={WalletNotificationsScreen} />
      <Stack.Screen name="ExpensesHome" component={ExpensesHomeScreen} />
      <Stack.Screen name="AddExpense" component={AddExpenseScreen} />
      <Stack.Screen name="ExpenseDetail" component={ExpenseDetailScreen} />
      <Stack.Screen name="ExpenseHistory" component={ExpenseHistoryScreen} />
    </Stack.Navigator>
  );
}
