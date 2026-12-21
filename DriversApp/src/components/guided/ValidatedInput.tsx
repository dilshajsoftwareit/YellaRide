import { useUiText } from '../../i18n/useUiText';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { TextField } from '..';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';

type Props = React.ComponentProps<typeof TextField> & {
  validate?: (value: string) => string | undefined;
  mask?: (value: string) => string;
  attempted?: boolean;
};

export function ValidatedInput({
  validate,
  mask,
  attempted,
  onChangeText,
  onBlur,
  ...props
}: Props) {
  const ui = useUiText();
  const [touched, setTouched] = useState(false);
  const { colors, typography } = useTheme();
  const error = props.error ?? (touched || attempted ? validate?.(props.value ?? '') : undefined);
  return (
    <View>
      <TextField
        {...props}
        error={error}
        onChangeText={(v) => onChangeText?.(mask ? mask(v) : v)}
        onBlur={(e) => {
          setTouched(true);
          onBlur?.(e);
        }}
      />
      {props.value && validate && !validate(props.value) ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.online, marginTop: -8, marginBottom: 8 }]}
        >{ui("✓ Looks good")}</Text>
      ) : null}
    </View>
  );
}
