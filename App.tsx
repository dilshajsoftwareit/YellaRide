import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import RootNavigator from './src/navigation/RootNavigator';
import { ThemeProvider, useAppTheme } from './src/theme/ThemeProvider';
import { colors } from './src/theme/colors';
import { LanguageProvider, useLanguage } from './src/i18n/LanguageProvider';

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider><LanguageProvider><ThemedApp /></LanguageProvider></ThemeProvider>
    </SafeAreaProvider>
  );
}

function ThemedApp() {
  const { dark, ready } = useAppTheme();
  const { ready: languageReady } = useLanguage();
  if (!ready || !languageReady) return null;
  const base = dark ? DarkTheme : DefaultTheme;
  const navigationTheme = { ...base, colors: { ...base.colors, primary: colors.power, background: colors.background, card: colors.surface, text: colors.ink, border: colors.border, notification: colors.danger } };
  return <><NavigationContainer theme={navigationTheme}><RootNavigator /></NavigationContainer><StatusBar style={dark ? 'light' : 'dark'} /><NavigationBar style={dark ? 'light' : 'dark'} /></>;
}
