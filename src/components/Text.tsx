import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';

// Outfit for every text. Each weight is its own font file.
export function fontFor(style: TextProps['style']): TextStyle {
  const weight = String((StyleSheet.flatten(style) as TextStyle | undefined)?.fontWeight ?? '400');
  const family =
    weight === 'bold' || Number(weight) >= 700
      ? 'Outfit_700Bold'
      : weight === '600'
        ? 'Outfit_600SemiBold'
        : weight === '500'
          ? 'Outfit_500Medium'
          : 'Outfit_400Regular';
  return { fontFamily: family, fontWeight: 'normal' };
}

export function Text(props: TextProps) {
  return <RNText {...props} style={[props.style, fontFor(props.style)]} />;
}

export function TextInput(props: TextInputProps) {
  return <RNTextInput {...props} style={[props.style, fontFor(props.style)]} />;
}
