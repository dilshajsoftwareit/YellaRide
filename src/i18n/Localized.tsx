import { Children, forwardRef, isValidElement, cloneElement, type ReactNode, type ElementRef } from 'react';
import { Alert, Pressable, Text as NativeText, TextInput as NativeTextInput, type PressableProps, type TextInputProps, type TextProps, type AlertButton, type AlertOptions } from 'react-native';
import { translate, type LanguageCode } from './catalog';
import { getCurrentLanguage, useLanguage } from './LanguageProvider';

function translateNode(node: ReactNode, language: LanguageCode): ReactNode {
  if (typeof node === 'string') return preserveWhitespace(node, translate(language, node));
  if (Array.isArray(node)) return Children.map(node, (child) => translateNode(child, language));
  if (isValidElement<{ children?: ReactNode }>(node) && node.props.children !== undefined) {
    return cloneElement(node, undefined, translateNode(node.props.children, language));
  }
  return node;
}

function preserveWhitespace(source: string, translated: string) {
  const leading = source.match(/^\s*/)?.[0] ?? '';
  const trailing = source.match(/\s*$/)?.[0] ?? '';
  return leading + translated.trim() + trailing;
}

type LocalizedTextProps = TextProps & { translate?: boolean };
export const LocalizedText = forwardRef<ElementRef<typeof NativeText>, LocalizedTextProps>(({ children, translate: shouldTranslate = true, ...props }, ref) => {
  const { language } = useLanguage();
  return <NativeText ref={ref} {...props}>{shouldTranslate ? translateNode(children, language) : children}</NativeText>;
});
LocalizedText.displayName = 'LocalizedText';

export const LocalizedTextInput = forwardRef<ElementRef<typeof NativeTextInput>, TextInputProps>((props, ref) => {
  const { t } = useLanguage();
  return <NativeTextInput {...props} ref={ref} placeholder={props.placeholder ? t(props.placeholder) : props.placeholder} accessibilityLabel={props.accessibilityLabel ? t(props.accessibilityLabel) : props.accessibilityLabel} accessibilityHint={props.accessibilityHint ? t(props.accessibilityHint) : props.accessibilityHint} />;
});
LocalizedTextInput.displayName = 'LocalizedTextInput';

export const LocalizedPressable = forwardRef<ElementRef<typeof Pressable>, PressableProps>((props, ref) => {
  const { t } = useLanguage();
  return <Pressable {...props} ref={ref} accessibilityLabel={props.accessibilityLabel ? t(props.accessibilityLabel) : props.accessibilityLabel} accessibilityHint={props.accessibilityHint ? t(props.accessibilityHint) : props.accessibilityHint} />;
});
LocalizedPressable.displayName = 'LocalizedPressable';

export function localizedAlert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions) {
  const language = getCurrentLanguage();
  Alert.alert(translate(language, title), message ? translate(language, message) : undefined, buttons?.map((button) => ({ ...button, text: button.text ? translate(language, button.text) : button.text })), options);
}
