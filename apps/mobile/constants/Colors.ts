const tintColorLight = '#2f95dc';
const tintColorDark = '#ADC6FF';

export default {
  light: {
    text: '#000',
    background: '#fff',
    tint: tintColorLight,
    tabIconDefault: '#ccc',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#e5e2e1',
    background: '#0D0D0D', // Sticking to monolith black
    surface: '#131313',
    surfaceContainerLow: '#1C1B1B',
    surfaceContainerHigh: '#2A2A2A',
    surfaceContainerHighest: '#353534',
    primary: '#ADC6FF',
    primaryContainer: '#4d8eff',
    secondary: '#4AE176',
    tertiary: '#FFB690',
    outline: '#8c909f',
    outlineVariant: '#424754',
    tint: tintColorDark,
    tabIconDefault: '#ccc',
    tabIconSelected: tintColorDark,
    error: '#ffb4ab',
    onPrimary: '#002e6a',
    onSurface: '#e5e2e1',
  },
};
