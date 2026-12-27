import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

export default function SceneBackdrop({ sky }: { sky: string }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="none">
        <G opacity={0.62}>
          <Path d="M0 164c32-22 60-20 89-2 34 21 55 18 88-3 32-20 62-17 94 3 31 19 55 17 89-5v123H0Z" fill="#E3EEFF" />
          <Path d="M0 202c31-14 60-12 91 3 31 16 60 17 93 1 36-17 64-15 93 1 32 17 54 14 83 3v75H0Z" fill="#D6E6FF" />
          <G fill="#BCD5FA" opacity={0.78}>
            <Rect x="12" y="126" width="17" height="75" rx="2" />
            <Rect x="33" y="145" width="24" height="56" rx="2" />
            <Rect x="61" y="133" width="15" height="68" rx="2" />
            <Rect x="80" y="155" width="28" height="47" rx="2" />
            <Rect x="273" y="147" width="23" height="54" rx="2" />
            <Rect x="300" y="130" width="18" height="71" rx="2" />
            <Rect x="322" y="151" width="27" height="50" rx="2" />
            <Rect x="353" y="139" width="16" height="62" rx="2" />
          </G>
          <G fill="#F9FCFF">
            <Rect x="17" y="135" width="4" height="5" rx="1" />
            <Rect x="17" y="146" width="4" height="5" rx="1" />
            <Rect x="38" y="153" width="5" height="5" rx="1" />
            <Rect x="50" y="153" width="4" height="5" rx="1" />
            <Rect x="305" y="138" width="5" height="5" rx="1" />
            <Rect x="305" y="149" width="5" height="5" rx="1" />
            <Rect x="328" y="159" width="5" height="5" rx="1" />
            <Rect x="339" y="159" width="5" height="5" rx="1" />
          </G>
          <Path d="M0 252c64-13 119-6 180 5 64 12 119 11 180-4v27H0Z" fill="#C5DCFF" />
          <G fill="#FFFFFF" opacity={0.9}>
            <Ellipse cx="45" cy="56" rx="23" ry="8" />
            <Circle cx="33" cy="52" r="10" />
            <Circle cx="47" cy="47" r="13" />
            <Circle cx="60" cy="53" r="9" />
            <Ellipse cx="316" cy="75" rx="26" ry="8" />
            <Circle cx="302" cy="71" r="10" />
            <Circle cx="316" cy="65" r="13" />
            <Circle cx="331" cy="72" r="10" />
          </G>
        </G>
      </Svg>
      <LinearGradient
        colors={[sky, sky + '00', sky + '00', sky]}
        locations={[0, 0.23, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
