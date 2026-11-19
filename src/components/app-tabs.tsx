import { Tabs } from 'expo-router';

export default function AppTabs() {
  return (
    <Tabs
      initialRouteName="index"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#7655E9',
        tabBarInactiveTintColor: '#858096',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#EEE9FA',
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'முகப்பு', tabBarLabel: 'முகப்பு' }}
      />
      <Tabs.Screen
        name="explore"
        options={{ title: 'வசதிகள்', tabBarLabel: 'வசதிகள்' }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'அமைப்புகள்', tabBarLabel: 'அமைப்புகள்' }}
      />
    </Tabs>
  );
}
