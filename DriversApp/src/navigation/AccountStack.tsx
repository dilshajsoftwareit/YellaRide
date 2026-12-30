import { VehicleInformationScreen } from '../screens/kyc/VehicleInformationScreen';
import { DrivingLicenseVerificationScreen } from '../screens/kyc/DrivingLicenseVerificationScreen';
import { AadhaarVerificationScreen } from '../screens/kyc/AadhaarVerificationScreen';
import { PerformanceScreen } from '../screens/account/PerformanceScreen';
import { DriverRankingScreen } from '../screens/account/DriverRankingScreen';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { ManualRcUploadRoute, ManualRcTallyRoute, ManualVehiclePhotosRoute, ManualVehicleDetailsRoute } from '../screens/kyc/ManualLegacyVehicleRoutes';

import { AboutScreen } from '../screens/account/AboutScreen';
import { PaymentQrScreen, LegalScreen } from '../screens/account/AccountExtrasScreen';
import { AccountScreen } from '../screens/account/AccountScreen';
import { ChangeVehicleScreen } from '../screens/account/ChangeVehicleScreen';
import { DigitalIdScreen } from '../screens/account/DigitalIdScreen';
import { EditProfileScreen } from '../screens/account/EditProfileScreen';
import { MyDocumentsScreen } from '../screens/account/MyDocumentsScreen';
import { RatingsScreen } from '../screens/account/RatingsScreen';
import { SettingsScreen } from '../screens/account/SettingsScreen';
import { SubscriptionScreen } from '../screens/account/SubscriptionScreen';
import { SupportScreen } from '../screens/account/SupportScreen';
import { SystemStatesPreviewScreen } from '../screens/account/SystemStatesPreviewScreen';
import { TicketDetailScreen } from '../screens/account/TicketDetailScreen';
import { DigiLockerKycScreen, LegacyIdentityRedirect } from '../screens/kyc/DigiLockerKycScreen';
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
import { OffersScreen } from '../screens/rewards/OffersScreen';
import { ReferralScreen } from '../screens/rewards/ReferralScreen';
import { RewardsScreen } from '../screens/rewards/RewardsScreen';
import { StreaksScreen } from '../screens/rewards/StreaksScreen';
import { EmergencyContactsScreen } from '../screens/safety/EmergencyContactsScreen';
import { SafetyCentreScreen } from '../screens/safety/SafetyCentreScreen';
import { AccountStackParamList } from './types';

function WalletWithdrawRoute() { return <W9WithdrawScreen />; }

const Stack = createNativeStackNavigator<AccountStackParamList>();

export function AccountStack() {
  return (
    <Stack.Navigator initialRouteName="Account" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Account" component={AccountScreen} />
      <Stack.Screen name="PaymentQr" component={PaymentQrScreen} />
      <Stack.Screen name="Legal" component={LegalScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="Subscription" component={SubscriptionScreen} />
      <Stack.Screen name="DigitalId" component={DigitalIdScreen} />
      <Stack.Screen name="MyDocuments" component={MyDocumentsScreen} />
      <Stack.Screen name="ChangeVehicle" component={ChangeVehicleScreen} />
      <Stack.Screen name="Ratings" component={RatingsScreen} />
      <Stack.Screen name="Performance" component={PerformanceScreen} />
      <Stack.Screen name="DriverRanking" component={DriverRankingScreen} />
      <Stack.Screen name="Support" component={SupportScreen} />
      <Stack.Screen name="TicketDetail" component={TicketDetailScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' ? (
        <Stack.Screen name="SystemStatesPreview" component={SystemStatesPreviewScreen} />
      ) : null}
      <Stack.Screen name="AadhaarVerification" component={AadhaarVerificationScreen} />
      <Stack.Screen name="DrivingLicenseVerification" component={DrivingLicenseVerificationScreen} />
      <Stack.Screen name="IdentityVerification" component={DigiLockerKycScreen} />
      <Stack.Screen name="AadhaarEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="AadhaarResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="PanEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="PanResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="DrivingLicenceEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="DrivingLicenceResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="VehicleInformation" component={VehicleInformationScreen} />
      <Stack.Screen name="VehicleDetails" component={ManualVehicleDetailsRoute} />
      <Stack.Screen name="RcUpload" component={ManualRcUploadRoute} />
      <Stack.Screen name="RcTally" component={ManualRcTallyRoute} />
      <Stack.Screen name="VehiclePhotos" component={ManualVehiclePhotosRoute} />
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
      <Stack.Screen name="Rewards" component={RewardsScreen} />
      <Stack.Screen name="Streaks" component={StreaksScreen} />
      <Stack.Screen name="Offers" component={OffersScreen} />
      <Stack.Screen name="Referral" component={ReferralScreen} />
      <Stack.Screen name="EmergencyContacts" component={EmergencyContactsScreen} />
      <Stack.Screen name="SafetyCentre" component={SafetyCentreScreen} />
    </Stack.Navigator>
  );
}
