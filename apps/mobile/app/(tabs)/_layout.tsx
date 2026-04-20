import React from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View } from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

function TabBarIcon(props: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  color: string;
  focused?: boolean;
}) {
  const theme = Colors.dark;
  return (
    <View style={[
      styles.iconWrapper,
      props.focused && { backgroundColor: 'rgba(173, 198, 255, 0.15)' }
    ]}>
      <MaterialIcons 
        size={24} 
        name={props.name} 
        color={props.focused ? theme.primary : 'rgba(245, 245, 245, 0.4)'} 
      />
    </View>
  );
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'dark'];

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.tint,
        tabBarInactiveTintColor: 'rgba(245, 245, 245, 0.4)',
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#0D0D0D',
          borderTopWidth: 1,
          borderTopColor: 'rgba(245, 245, 245, 0.05)',
          height: 65,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarBackground: undefined,
        tabBarLabelStyle: {
          fontFamily: 'JetBrainsMono',
          fontSize: 10,
          letterSpacing: 1,
          marginTop: 4,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'HOME',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon name="grid-view" color="" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: 'PROGRESS',
          tabBarIcon: ({ focused }) => <TabBarIcon name="show-chart" color="" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="meals"
        options={{
          title: 'MEALS',
          tabBarIcon: ({ focused }) => <TabBarIcon name="lock" color="" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: 'PLAN',
          tabBarIcon: ({ focused }) => <TabBarIcon name="calendar-today" color="" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'PROFILE',
          tabBarIcon: ({ focused }) => <TabBarIcon name="person" color="" focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    width: 64,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  }
});
